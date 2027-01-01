// The shape of the road. Everything in a world is placed by how far along the
// road it is, then bent to fit, so one curve moves the road and the scenery.

export const COUNT = 176, STEP = 2, BEHIND = 16;   // covers 32 behind to 318 ahead

// Three rows of COUNT points: where the road is, which way is right, which way is up.
export const makePath = () => ({ data: new Float32Array(COUNT * 4 * 3) });

const R = [1, 0, 0], U = [0, 1, 0], F = [0, 0, -1], C = [0, 0, 0];

function put(data, i) {
  for (let k = 0; k < 3; k++) {
    data[i * 4 + k] = C[k];
    data[(COUNT + i) * 4 + k] = R[k];
    data[(COUNT * 2 + i) * 4 + k] = U[k];
  }
}

function walk(rate, distance, data, from, to, dir) {
  R[0] = 1; R[1] = R[2] = 0; U[1] = 1; U[0] = U[2] = 0; F[2] = -1; F[0] = F[1] = 0; C[0] = C[1] = C[2] = 0;
  const h = STEP / 2 * dir;
  for (let i = from; i !== to; i += dir) {
    put(data, i);
    for (let half = 0; half < 2; half++) {
      const [turn, climb, roll] = rate(distance + ((i - BEHIND) + half * .5 * dir) * STEP);
      const a = turn * h, b = climb * h, c = roll * h;
      for (let k = 0; k < 3; k++) {
        const r = R[k], u = U[k], f = F[k];
        C[k] += f * h;
        F[k] = f + r * a + u * b;
        R[k] = r - f * a + u * c;
      }
      let n = 1 / Math.hypot(F[0], F[1], F[2]); for (let k = 0; k < 3; k++) F[k] *= n;
      const d = R[0] * F[0] + R[1] * F[1] + R[2] * F[2]; for (let k = 0; k < 3; k++) R[k] -= d * F[k];
      n = 1 / Math.hypot(R[0], R[1], R[2]); for (let k = 0; k < 3; k++) R[k] *= n;
      U[0] = R[1] * F[2] - R[2] * F[1]; U[1] = R[2] * F[0] - R[0] * F[2]; U[2] = R[0] * F[1] - R[1] * F[0];
    }
  }
}

// rate(d) gives [turn right, climb, roll] per unit of road at distance d.
export function samplePath(rate, distance, out) {
  walk(rate, distance, out.data, BEHIND, -1, -1);
  walk(rate, distance, out.data, BEHIND, COUNT, 1);
}

// The same bend the shaders do, for anything positioned in JavaScript.
export function pointAt({ data }, x, y, ahead) {
  const at = Math.min(COUNT - 1.001, Math.max(0, ahead / STEP + BEHIND)), i = Math.floor(at), f = at - i;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const g = row => data[(row * COUNT + i) * 4 + k] * (1 - f) + data[(row * COUNT + i + 1) * 4 + k] * f;
    out[k] = g(0) + g(1) * x + g(2) * y;
  }
  return out;
}
