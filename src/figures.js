// The road ahead winds itself into spirals, loops and springs, and the notes run along them. Only the part that is still too far away to
// be read leaves the ground: what comes at the player is always flat and straight.
// Every shape is a curve that is made once. Every STEP units it has a place (right, up, ahead of where it begins), and which way is right
// and which way is up for the board there. They all begin flat and straight ahead.
import { STEP, COUNT, BEHIND } from './path.js';
import { TWIST } from './tracks.js';

const { sin, cos, PI, hypot, min, max, abs, floor, round } = Math, TAU = PI * 2, WIDE = 15;      // the board with its rails, and a little air. Up there it is BROAD times as wide, so that it can be seen from far away
const BROAD = 1.38;
export const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);

// Turn a fine line of [x, y, z, up x, up y, up z] into points at even distances, with a clean frame at each.
function lay(fine, broad = BROAD) {
  const far = [0]; for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]));
  const n = floor(far[far.length - 1] / STEP) + 1, place = new Float32Array(n * 3), up = new Float32Array(n * 3), right = new Float32Array(n * 3);
  for (let i = 0, k = 0; i < n; i++) { const a = i * STEP; while (k < fine.length - 2 && far[k + 1] < a) k++; const f = (a - far[k]) / (far[k + 1] - far[k] || 1); for (let c = 0; c < 3; c++) { place[i * 3 + c] = fine[k][c] * (1 - f) + fine[k + 1][c] * f; up[i * 3 + c] = fine[k][c + 3] * (1 - f) + fine[k + 1][c + 3] * f; } }
  for (let i = 0; i < n; i++) {
    const a = max(0, i - 1) * 3, b = min(n - 1, i + 1) * 3, j = i * 3, t = [0, 1, 2].map(c => place[b + c] - place[a + c]), l = hypot(...t); for (let c = 0; c < 3; c++) t[c] /= l;
    const d = up[j] * t[0] + up[j + 1] * t[1] + up[j + 2] * t[2], u = [0, 1, 2].map(c => up[j + c] - d * t[c]), m = hypot(...u); for (let c = 0; c < 3; c++) up[j + c] = u[c] /= m;
    right[j] = u[1] * t[2] - u[2] * t[1]; right[j + 1] = u[2] * t[0] - u[0] * t[2]; right[j + 2] = u[0] * t[1] - u[1] * t[0];
  }
  return { n, long: (n - 1) * STEP, place, up, right, broad };
}

// Lay a track like a model railway: pieces of [length, turn to the right, climb, roll] in degrees. A turn or a climb can also be a function of
// how far into the piece it is, in radians per unit. Where two pieces meet, the bend comes on gradually. `aside` moves it all sideways.
const H = .5;
function track(pieces, aside = 0, over = 46, broad) {
  const rates = []; for (const [long, turn = 0, climb = 0, roll = 0] of pieces) for (let i = 0, n = round(long / H); i < n; i++) rates.push([turn, climb, roll].map(x => typeof x === 'function' ? x(i * H) : x * PI / 180 / long));
  const even = list => { const w = 9, c = [[0, 0, 0]]; for (const r of list) c.push(r.map((x, k) => c[c.length - 1][k] + x)); return list.map((_, i) => { const a = max(0, i - w), b = min(list.length, i + w + 1); return c[b].map((x, k) => (x - c[a][k]) / (2 * w + 1)); }); };
  const out = [], p = [0, 0, 0]; let f = [0, 0, 1], u = [0, 1, 0], r = [1, 0, 0]; const unit = v => { const l = hypot(...v); return v.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  even(even(rates)).forEach(([turn, climb, roll], i) => {
    out.push([p[0] + aside * soft(i * H / over), p[1], p[2], ...u]); const a = turn * H, b = climb * H, c = roll * H, F = f; for (let k = 0; k < 3; k++) p[k] += f[k] * H;
    f = unit(F.map((x, k) => x + r[k] * a + u[k] * b)); u = u.map((x, k) => x - F[k] * b - r[k] * c); const d = dot(u, f); u = unit(u.map((x, k) => x - d * f[k])); r = cross(u, f);
  });
  return lay(out, broad);
}
// Or follow a formula: `at` gives the place and the up direction for a number from 0 to `to`.
function trace(at, to, steps = 1600) { return lay(Array.from({ length: steps + 1 }, (_, i) => at(to * i / steps))); }

// One turn of a loop that ends `beside` the place where it began.
const loop = (R, beside, turns = 1) => { const k = 1 / R, w = beside * k * k / TAU, long = TAU / hypot(k, w) * turns; return [long, 0, k * long * 180 / PI, w * long * 180 / PI]; };
// The road goes up a wall that leans towards the player. There it can turn like a record, from the outside to the middle,
const wall = (far, bend = 36) => [[far], [bend, 0, 104]], curl = (from, to, way, wide = WIDE) => { const g = wide / TAU, long = (from * from - to * to) / 2 / g; return [long, a => -way / Math.sqrt(max(to * to, from * from - 2 * g * a))]; };
// or draw a picture: a smooth line through points, `size` units for every one in the list, starting at the bottom. Later parts of the line
// lie a little further back, so they pass behind the ones before.
function picture(far, size, points, { back = 0, soften = 1, broad, straight = false } = {}) {
  const base = track(wall(far)), n = base.n - 1, get = (list, i) => [0, 1, 2].map(c => list[i * 3 + c]), from = get(base.place, n), face = get(base.up, n), high = get(base.place, n).map((x, c) => (x - base.place[n * 3 - 3 + c]) / STEP), fine = [];
  for (let i = 0; i < n * 8; i++) { const k = i >> 3, f = i % 8 / 8, mix = list => [0, 1, 2].map(c => list[k * 3 + c] * (1 - f) + list[k * 3 + 3 + c] * f); fine.push([...mix(base.place), ...mix(base.up)]); }
  const line = straight ? points.map(p => p.map(x => x * size)) : [], at = i => points[max(0, min(points.length - 1, i))]; for (let i = 0; !straight && i < points.length - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], steps = max(4, floor(hypot(c[0] - b[0], c[1] - b[1]) * size * 4)); for (let k = 0; k < steps; k++) { const t = k / steps; line.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) * size)); } }
  line.forEach(([x, y], i) => { const z = back * i / line.length; fine.push([from[0] + x - face[0] * z, from[1] + high[1] * y - face[1] * z, from[2] + high[2] * y - face[2] * z, ...face]); });
  return lay(even(fine, round(10 * soften)), broad);
}
// Take the edge off corners: an average over the neighbors, twice. The first and last points stay.
function even(list, w) { for (let n = 0; n < 2; n++) { const sum = [[0, 0, 0, 0, 0, 0]]; for (const p of list) { const s = sum[sum.length - 1]; sum.push(p.map((x, c) => s[c] + x)); } list = list.map((_, i) => { const r = min(w, i, list.length - 1 - i), a = sum[i - r], b = sum[i + r + 1]; return b.map((x, c) => (x - a[c]) / (2 * r + 1)); }); } return list; }
// Straight lines between points [x, y, r], with a round corner of radius r at each.
function corners(points) {
  const out = [], put = (x, y) => out.push([x, y]), unit = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, go = (a, b) => { const n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) * 4)); for (let i = 0; i < n; i++) put(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); }; let at = points[0];
  for (let i = 1; i < points.length - 1; i++) { const p = points[i], d = unit(points[i - 1], p), e = unit(p, points[i + 1]), way = Math.sign(d[0] * e[1] - d[1] * e[0]), bow = Math.acos(max(-1, min(1, d[0] * e[0] + d[1] * e[1]))), cut = p[2] * Math.tan(bow / 2), from = [p[0] - d[0] * cut, p[1] - d[1] * cut], mid = [from[0] - way * d[1] * p[2], from[1] + way * d[0] * p[2]]; go(at, from);
    const n = max(2, round(bow * p[2] * 4)), a0 = Math.atan2(from[1] - mid[1], from[0] - mid[0]); for (let k = 0; k < n; k++) { const a = a0 + way * bow * k / n; put(mid[0] + cos(a) * p[2], mid[1] + sin(a) * p[2]); } at = [p[0] + e[0] * cut, p[1] + e[1] * cut]; }
  go(at, points[points.length - 1]); put(...points[points.length - 1]); return out;
}
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const MAKE = {
  // A giant spiral that stands in the sky like a galaxy.
  galaxy: () => track([...wall(84, 28), [11, 88], curl(33, 5, 1, 12)], -7, 80, 1.14),
  // Loop the loop.
  loop: () => track([[24], [30, -52], loop(22, 19), [34, 70, 12], [90, -26, 22], [40, 20, -20]], 20, 34),
  // A spring that lies across the road.
  spring: () => track([[34], loop(17, 18, 4), [14]], 36, 38),
  // The road screws itself into the distance, and the board always faces the middle.
  drill: () => trace(a => { const k = soft(a / 50), r = k * (17 + a * .05), turn = TAU * a / 66 * soft(a / 40), h = k * (18 + a * .12); return [r * sin(turn), max(0, h - r * cos(turn)), a, -sin(turn) * k, cos(turn) * k + 1 - k, 0]; }, 250),
  // A whirlwind: the road climbs around nothing, wider at the top.
  twister: () => trace(q => { const near = 54; if (q < near) return [13 * soft(q / near), 0, q, 0, 1, 0]; const t = (q - near) / 17, R = 13 + t * 1.25, k = soft(t / 2.2); return [R * cos(t), t * 2.25, near + R * sin(t), -cos(t) * k * .85, 1 - .35 * k, -sin(t) * k * .85]; }, 54 + 17 * TAU * 3),
  // A tower: the road winds up around it on the outside, narrower at the top.
  tower: () => trace(q => { const near = 62; if (q < near) return [32 * soft(q / near), 0, q, 0, 1, 0]; const t = (q - near) / 20, R = 32 - t * 1.05, k = soft(t / 2.4); return [R * cos(t), t * 2.6, near + R * sin(t), cos(t) * k * .75, 1 - .3 * k, sin(t) * k * .75]; }, 62 + 20 * TAU * 3.3),
  // Pictures in the sky: a heart, a star and a treble clef.
  heart: () => picture(68, .9, [[0, 0], [14, 13], [28, 28], [37, 45], [33, 60], [20, 65], [9, 57], [7.6, 47], [0, 39.5], [-7.6, 47], [-9, 57], [-20, 65], [-33, 60], [-37, 45], [-28, 28], [-14, 13], [-4, 4]], { soften: 1.4 }),
  star: () => { const R = 37, tip = (i, r, round) => { const a = TAU * (.5 - i / 10); return [sin(a) * r, 31.5 + cos(a) * r, round]; }; return picture(70, 1, corners([[0, 0], ...Array.from({ length: 9 }, (_, i) => i % 2 ? tip(i + 1, R * .47, 8) : tip(i + 1, R, 4.5)), [-2, 15]]), { straight: true, soften: .8, broad: 1.08 }); },
  clef: () => picture(92, 1.5, [[2, 0], [3, 11], [1.5, 24], [-1, 36], [-3, 45], [-1.5, 53], [4, 56], [8, 50], [6, 43], [-3, 36], [-15, 30], [-20, 20], [-17, 7], [-5, -1], [9, 2], [17, 12], [14, 24], [3, 28], [-6, 23], [-7, 14], [-1, 10], [5, 13]], { back: 9, broad: 1.2 }),
  // Hairpins up a mountain that isn't there.
  hairpins: () => picture(60, 1, [[0, 0], [16, 4], [38, 6], [47, 14], [38, 22], [0, 22], [-38, 22], [-47, 30], [-38, 38], [0, 38], [38, 38], [47, 46], [38, 54], [0, 54], [-34, 54], [-50, 58]], { back: 26 }),
};

export const NAMES = Object.keys(MAKE), made = {};
export const figure = name => made[name] ||= MAKE[name]();

// When the road winds itself up, and into what: [{ from, to, rise, fall, name }]. Every stay in a world gets one or two shapes, on the bars.
// First the player gets to see the world, and the road is straight again before the next gate. `wants(world, visit)` can name the shapes. `after(world,
// visit)` is the time when a loop ends that the player really goes through, because the road ahead belongs to that first.
const ORDER = ['twister', 'clef', 'loop', 'galaxy', 'tower', 'heart', 'spring', 'star', 'drill', 'hairpins'];
export function shows(song, wants = () => null, after = () => 0) {
  const out = [], seen = {}; let next = [...song.title || ''].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0;
  song.stops.forEach((stop, i) => {
    const gate = song.drops[i], n = seen[stop.world] = (seen[stop.world] ?? -1) + 1, own = wants(stop.world, n), begin = Math.max(stop.t + 2.2, after(stop.world, n) + .2), bars = song.bars.filter(t => t >= begin && t <= (gate ? gate.start + .01 : song.seconds - 1.5)), from = bars[0], to = bars[bars.length - 1]; if (own && !own.length || !(to - from > 4.4)) return;
    const middle = bars.reduce((a, t) => Math.abs(t - (from + to) / 2) < Math.abs(a - (from + to) / 2) ? t : a, from), cuts = to - from > 13 ? [from, middle, to] : [from, to];
    for (let j = 0; j + 1 < cuts.length; j++) { const name = own ? own[j % own.length] : ORDER[next++ % ORDER.length], turn = Math.min(1.9, Math.max(1.1, song.bars[song.bars.indexOf(cuts[j]) + 1] - cuts[j] || 1.5)); out.push({ name, from: cuts[j], to: cuts[j + 1], rise: turn, fall: j + 2 < cuts.length ? 0 : turn, stop: i }); }
  }); return out;
}
// How much of which shape there is at a moment. Where one follows another, the first becomes the second.
export function parts(list, now) {
  const out = []; for (let i = 0; i < list.length; i++) { const s = list[i], next = list[i + 1], after = next && next.from === s.to ? next : null, end = after ? s.to + after.rise : s.to; if (now <= s.from || now >= end) continue;
    const up = soft((now - s.from) / s.rise), k = after && now > s.to ? 1 - soft((now - s.to) / after.rise) : after || !s.fall ? up : Math.min(up, soft((s.to - now) / s.fall)); if (k > 0) out.push({ shape: figure(s.name), name: s.name, k: after && now > s.to ? k : up === k ? up : k, age: now - s.from }); }
  // While one turns into the next, both together always make a whole.
  if (out.length === 2) out[1].k = 1 - out[0].k; return out;
}

// Wind a path from point number `first` on. `parts` says which shapes and how much of each, from 0 to 1. A shape stands on the board itself,
// so when the board rolls, the world turns around both. A wave runs through all of it, once in four bars: `bar` counts them. Gives back how far
// ahead the board ends.
const V = new Float32Array(COUNT * 9), A = [0, 0, 0], T = [0, 0, 0], FAR = 60, EASE = 26;
export function wind({ data }, first, parts, bar = 0) {
  const row = (n, i) => [0, 1, 2].map(k => data[(n * COUNT + i) * 4 + k]), unit = v => { const l = hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], b0 = row(0, first), o = b0;
  // Ahead is where the road leads in the long run, so a hill right there doesn't make the whole shape nod.
  const end = row(0, first + FAR), f = unit(end.map((x, k) => x - o[k])), u0 = row(2, first), d = u0[0] * f[0] + u0[1] * f[1] + u0[2] * f[2], u = unit(u0.map((x, k) => x - d * f[k])), r = cross(f, u), flat = 1 - parts.reduce((a, p) => a + p.k, 0), grow = parts.reduce((a, p) => a + p.k * (p.shape.broad - 1), 0);
  for (let i = first; i < COUNT; i++) {
    const v = i * 9, a = i - first, lift = 1 - soft(a / EASE), sway = 3.2 * TWIST * soft((a - 12) / 60) * sin(a * STEP / 46 - bar * PI), nod = 2.2 * TWIST * soft((a - 12) / 60) * sin(a * STEP / 31 - bar * PI + 1); for (let c = 0; c < 9; c++) V[v + c] = flat * data[((c / 3 | 0) * COUNT + i) * 4 + c % 3];
    for (const { shape: s, k } of parts) {
      const j = min(a, s.n - 1) * 3, more = a - min(a, s.n - 1);      // past its end a shape goes straight on
      for (let c = 0; c < 3; c++) A[c] = s.place[j + c] + (more ? (s.place[j + c] - s.place[j - 3 + c]) * more : 0);
      for (let c = 0; c < 3; c++) { V[v + c] += k * (o[c] + r[c] * (A[0] + sway) + u[c] * (A[1] + nod) + f[c] * A[2] + lift * (data[i * 4 + c] - o[c] - f[c] * a * STEP)); V[v + 3 + c] += k * (r[c] * s.right[j] + u[c] * s.right[j + 1] + f[c] * s.right[j + 2]); V[v + 6 + c] += k * (r[c] * s.up[j] + u[c] * s.up[j + 1] + f[c] * s.up[j + 2]); }
    }
  }
  for (let i = first + 1; i < COUNT; i++) {
    const v = i * 9, b = i < COUNT - 1 ? v + 9 : v; let l = 0; for (let c = 0; c < 3; c++) { T[c] = V[b + c] - (i === first + 1 ? b0[c] : V[v - 9 + c]); l += T[c] * T[c]; } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) T[c] /= l;
    // Whichever of right and up is clearer decides how the board lies.
    const clean = n => { let d = 0; for (let c = 0; c < 3; c++) d += V[v + n + c] * T[c]; let m = 0; for (let c = 0; c < 3; c++) { V[v + n + c] -= d * T[c]; m += V[v + n + c] ** 2; } return Math.sqrt(m); }, x = clean(3), y = clean(6), n = x > y ? 3 : 6, m = max(x, y) || 1; for (let c = 0; c < 3; c++) V[v + n + c] /= m;
    const q = V.subarray(v + n, v + n + 3), w = n === 3 ? [q[1] * T[2] - q[2] * T[1], q[2] * T[0] - q[0] * T[2], q[0] * T[1] - q[1] * T[0]] : [T[1] * q[2] - T[2] * q[1], T[2] * q[0] - T[0] * q[2], T[0] * q[1] - T[1] * q[0]]; for (let c = 0; c < 3; c++) V[v + 9 - n + c] = w[c];
    const wide = 1 + soft((i - first) / 24) * grow; for (let c = 0; c < 9; c++) data[((c / 3 | 0) * COUNT + i) * 4 + c % 3] = V[v + c] * (c < 3 ? 1 : wide);
  }
  return (first - BEHIND) * STEP + parts.reduce((a, { shape, k }) => a + k * shape.long, 0) + flat * 270;
}
