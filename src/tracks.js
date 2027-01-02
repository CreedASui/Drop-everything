// Rides: shapes of the road that the player really goes through, like on a roller coaster. Every one is a curve with a direction at each
// unit of it, and it ends level and straight ahead. The board leans into curves a little.
// Here x is right, y is up and z is ahead. Sizes grow with the speed of the board, so a ride takes as long on Easy as on Expert.
const { sin, cos, atan, hypot, min, max, abs, PI } = Math, TAU = PI * 2;
export const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
// A turn at an even speed, with the first and the last `r` of it to get going and to stop.
export const even = (x, r = .3) => { if (x <= 0) return 0; if (x >= 1) return 1; if (x > .5) return 1 - even(1 - x, r); const u = min(1, x / r); return (r * (u ** 3 - u ** 4 / 2) + max(0, x - r)) / (1 - r); };
// How much the board twists, compared with a real roller coaster. Creed found that too much and asked for 80% less: it sways and leans a
// little, and only loopings turn it over. Everything that tilts, sways or shakes the board uses this number.
export const TWIST = .2;
// The way out lies this far beside the way in, so the two don't run through each other.
const ASIDE = 13;

// Each ride says where it points after the part `u` of it: how far it has turned to the right, and how steep it is. `steep` is how steep the
// last way down is. It is found by trying, so that the ride ends as high as it began. Seconds: [shortest, longest].
// Going over the top has to be slow (about .4 radians a second), or the board hides its own notes.
const away = (u, a, b) => soft((u - a) / (b - a));
const KINDS = {
  // Up, over the top and down again.
  loop: { time: [7.2, 10.6], around: u => TAU * even(u), beside: 1 },
  // Two of them in a row, like a spring.
  spring: { time: [12.4, 16.5], around: u => 2 * TAU * even(u, .16), beside: 2.5 },
  // Up steeply, a moment without weight, and a dive.
  hill: { time: [6.4, 8.8], turn: () => 0, climb: (u, steep) => .70 * away(u, 0, .17) - (.70 + steep) * even((u - .15) / .63, .22) + steep * away(u, .78, 1) },
  // Up, one long bend to the side and back high above everything, and a dive back to the road.
  twister: { time: [11.8, 16.5], turn: u => TWIST * 1.3 * sin(TAU * even((u - .17) / .60, .22)), climb: (u, steep) => .66 * away(u, 0, .09) - .60 * even((u - .11) / .17, .2) - (.06 + steep) * even((u - .66) / .20, .2) + steep * away(u, .88, 1) },
  // High up from side to side, left, right and left again.
  slalom: { time: [10.2, 14.4], lean: 1.05, turn: u => TWIST * sin(TAU * 1.5 * even((u - .15) / .68, .2)), climb: (u, steep) => .58 * away(u, 0, .10) - .54 * even((u - .12) / .17, .2) - (.04 + steep) * even((u - .66) / .19, .2) + steep * away(u, .88, 1) },
  // Around an invisible pipe: up on one side, over it, and down on the other. It stays low and close to the road, so it fits everywhere.
  corkscrew: { time: [5.4, 8.8] },
};
export const TIMES = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.time]));

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };

// Work a ride out, unit by unit: where it is, which way is ahead and up, and how the board bends there for `samplePath`.
// `hand` is 1 for the right and -1 for the left, `high` is how high a corkscrew may go, and `times` how often it turns around.
const made = new Map();
export function track(kind, long, speed, hand = 1, high = 13, times = 1) {
  const key = [kind, long.toFixed(2), speed, hand, high, times].join(); if (made.has(key)) return made.get(key); const K = KINDS[kind], n = Math.ceil(long), step = long / n, P = new Float32Array((n + 1) * 3), A = [], U = [];
  if (kind === 'corkscrew') {
    // A curve around a pipe. Its length in the air has to fit, so find how far it gets along the road.
    // It takes off a little first, so that no edge of the board cuts into the road. A short one stays lower, so that the board never hides its notes.
    const air = 3.4, r = max(3, min((high - air) / 2, .44 / speed * (long * .93 / (TAU * times * 1.43)) ** 2)), at = (u, far) => { const a = TAU * times * even(u); return [hand * r * sin(a), r * (1 - cos(a)) + air * soft(u / .22) * soft((1 - u) / .22), far * u]; }; let far = long;
    for (let k = 0; k < 6; k++) { let l = 0, was = at(0, far); for (let i = 1; i <= 400; i++) { const p = at(i / 400, far); l += hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]); was = p; } far += long - l; }
    for (let i = 0; i <= n; i++) { const u = i / n, e = 1e-3, a = at(max(0, u - e), far), b = at(min(1, u + e), far), t = TWIST * PI / 2 * sin(TAU * times * even(u)); P.set(at(u, far), i * 3); A.push(i && i < n ? unit(b.map((x, k) => x - a[k])) : [0, 0, 1]); U.push([-hand * sin(t), cos(t), 0]); }
  } else if (K.around) {
    const lean = Math.asin(min(.34, ASIDE * K.beside / long / .72)) * hand, side = u => lean * min(soft(u / .28), soft((1 - u) / .28));
    for (let i = 0; i <= n; i++) { const u = i / n, t = K.around(u), [s, c] = [sin(t), cos(t)], [p, q] = [sin(side(u)), cos(side(u))]; A.push([p, q * s, q * c]); U.push([0, c, -s]); }
  } else {
    let lo = 0, hi = 1.25; const fall = steep => { let y = 0; for (let i = 0; i < 400; i++) y += sin(K.climb((i + .5) / 400, steep)); return y; }; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (fall(m) > 0) lo = m; else hi = m; }
    // How far it leans follows from how hard it turns, like a bike.
    const aim = u => { const a = hand * K.turn(u), b = K.climb(u, lo); return [a, b]; };
    for (let i = 0; i <= n; i++) { const u = i / n, [a, b] = aim(u), e = .004, turn = (aim(min(1, u + e))[0] - aim(max(0, u - e))[0]) / (min(1, u + e) - max(0, u - e)) / long * cos(b), lean = TWIST * atan(turn * speed * (K.lean || 2.1)), top = [-sin(a) * sin(b), cos(b), -cos(a) * sin(b)], side = [cos(a), 0, -sin(a)]; A.push([sin(a) * cos(b), sin(b), cos(a) * cos(b)]); U.push(top.map((x, k) => x * cos(lean) + side[k] * sin(lean))); }
  }
  // The places follow from the directions.
  if (kind !== 'corkscrew') for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + 3 + k] = P[i * 3 + k] + (A[i][k] + A[i + 1][k]) / 2 * step;
  const top = A.map((a, i) => { const d = dot(U[i], a); return unit(U[i].map((x, k) => x - a[k] * d)); }), right = A.map((a, i) => cross(top[i], a)), rate = new Float32Array((n + 1) * 3);
  for (let i = 0; i <= n; i++) { const a = max(0, i - 1), b = min(n, i + 1), by = (b - a) * step, d = A[b].map((x, k) => (x - A[a][k]) / by), r = right[b].map((x, k) => (x - right[a][k]) / by); rate.set([dot(d, right[i]), dot(d, top[i]), dot(r, top[i])], i * 3); }
  const end = [P[n * 3], P[n * 3 + 2]], T = { kind, long, n, step, P, ahead: A, top, right, rate, end, high: P.reduce((m, y, i) => i % 3 === 1 ? max(m, y) : m, 0) };
  // Between two points of it. `place` is where the player is, seen from the road: the road itself drifts along under a ride, so that it lies
  // right below again at the end, and nothing that stands beside it is late.
  const at = (list, x) => { const i = min(n - 1, max(0, Math.floor(x))), f = min(1, max(0, x - i)); return [0, 1, 2].map(k => list[i][k] * (1 - f) + list[i + 1][k] * f); }, flat = (list, x) => { const i = min(n - 1, max(0, Math.floor(x))), f = min(1, max(0, x - i)); return [0, 1, 2].map(k => list[i * 3 + k] * (1 - f) + list[i * 3 + 3 + k] * f); };
  T.place = d => { const [x, y, z] = flat(P, d / step), e = even(d / long); return [x - end[0] * e, y, z - d + (long - end[1]) * e]; };
  T.bend = d => flat(rate, d / step);
  T.lie = d => { const a = unit(at(A, d / step)), u0 = at(top, d / step), k = dot(u0, a), u = unit(u0.map((x, i) => x - a[i] * k)), r = cross(u, a); return [r, u, a].map(v => [v[0], v[1], -v[2]]); };      // on the screen, ahead is -z
  made.set(key, T); return T;
}
