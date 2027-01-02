// The shape of the road. Everything in a world is placed by how far along the
// road it is, then bent to fit, so one curve moves the road and the scenery.

export const COUNT = 472, STEP = 2, BEHIND = 136, SIGHT = 296;   // 272 behind to 670 ahead. The ground only needs the points up to SIGHT, 318 ahead. Far behind is only seen from the top of a loop

// Three rows of COUNT points: where the road is, which way is right, which way is up.
// A new path is straight, so that every point of it is a real place, also those that `samplePath` leaves out.
export function makePath() { const data = new Float32Array(COUNT * 4 * 3); for (let i = 0; i < COUNT; i++) { data[i * 4 + 2] = (BEHIND - i) * STEP; data[(COUNT + i) * 4] = data[(COUNT * 2 + i) * 4 + 1] = 1; } return { data }; }

const R = [1, 0, 0], U = [0, 1, 0], F = [0, 0, -1], C = [0, 0, 0], FLAT = [[1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 0]];

function put(data, i) {
  for (let k = 0; k < 3; k++) {
    data[i * 4 + k] = C[k];
    data[(COUNT + i) * 4 + k] = R[k];
    data[(COUNT * 2 + i) * 4 + k] = U[k];
  }
}

function walk(rate, distance, data, from, to, dir, start) {
  [R, U, F, C].forEach((v, n) => { for (let k = 0; k < 3; k++) v[k] = start[n][k]; });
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

// rate(d) gives [turn right, climb, roll] per unit of road at distance d. `start` is where the road is at the player, and how it lies.
// Points from `to` on go straight ahead. Only `back` points behind the player are worked out.
export function samplePath(rate, distance, out, start = FLAT, to = COUNT, back = BEHIND) {
  const { data } = out; walk(rate, distance, data, BEHIND, BEHIND - back - 1, -1, start); walk(rate, distance, data, BEHIND, to, 1, start); if (to === COUNT) return;
  const a = (to - 2) * 4, b = a + 4; for (let i = to; i < COUNT; i++) for (let k = 0; k < 3; k++) { data[i * 4 + k] = data[b + k] + (data[b + k] - data[a + k]) * (i - to + 1); for (let row = 1; row < 3; row++) data[(row * COUNT + i) * 4 + k] = data[(row * COUNT + to - 1) * 4 + k]; }
}

// How a board lies that has left its road: which way is right, up and ahead for it, seen from the road.
export function tilt(yaw, pitch, roll) {
  const [a, b] = [Math.cos(yaw), Math.sin(yaw)], [c, d] = [Math.cos(pitch), Math.sin(pitch)], [e, f] = [Math.cos(roll), Math.sin(roll)];
  const ahead = [b * c, d, -a * c], side = [a, 0, b], top = [-b * d, c, a * d], out = (p, q, x, y) => p.map((v, k) => v * x + q[k] * y);
  return [out(side, top, e, f), out(top, side, e, -f), ahead];
}

// Where the road is for somebody on that board, `side` to the right of it, `up` above it and `along` further ahead. A start for `samplePath`.
export function below([r, u, f], side, up, along = 0) {
  const axis = k => [r[k], u[k], -f[k]], right = axis(0), top = axis(1), back = axis(2); return [right, top, back.map(x => -x), right.map((x, k) => -x * side - top[k] * up + back[k] * along)];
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
