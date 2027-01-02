// What the board does besides following the road: it jumps, flies, swerves, rolls and dives, and it whips when something hits it.
// The notes ride on the board, so they stay readable. The scenery stays where it is.
import { SPEED, visits } from './shaders.js';

// Never steeper than this, and never bent more than this at 42 units a second, or the board hides the notes behind its own edge.
const STEEP = .42, BOW = .0100, half = Math.PI / 2;
const reach = size => Math.max(Math.abs(size) * half / STEEP, Math.sqrt(Math.abs(size) * half * Math.PI / (BOW * 42 / SPEED)));      // the shortest way up to this height
const hill = x => x <= 0 ? 0 : x >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * x);
const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10), near = (a, b) => Math.abs(a) > Math.abs(b) ? a : b;
// A turn at an even speed, with the first and the last `r` of it to get going and to stop. And how fast it turns.
const even = (x, r = .3) => { if (x <= 0) return 0; if (x >= 1) return 1; if (x > .5) return 1 - even(1 - x, r); const u = Math.min(1, x / r); return (r * (u ** 3 - u ** 4 / 2) + Math.max(0, x - r)) / (1 - r); };
const pace = (x, r = .3) => { if (x <= 0 || x >= 1) return 0; const u = Math.min(1, x / r, (1 - x) / r); return u * u * (3 - 2 * u) / (1 - r); };
// A loop: up, over the top and down again, all the way around. HIGH is how far up the board is in a loop that is 1 long. The road that
// leaves it lies ASIDE of the one that goes in, like on a roller coaster, so the two don't run through each other.
const ASIDE = 13, EDGE = .14, HIGH = (() => { const n = 512, t = new Float32Array(n + 2); for (let i = 0; i < n; i++) t[i + 1] = t[i] + Math.sin(Math.PI * 2 * even((i + .5) / n)) / n; t[n + 1] = t[n]; return x => { const a = Math.min(n, Math.max(0, x * n)), k = Math.floor(a); return t[k] + (t[k + 1] - t[k]) * (a - k); }; })();

// How far a move has gone, from 0 to 1 and back: up in the first part, `stay` of the time at the top, and down again.
const arc = (u, stay) => { const a = (1 - stay) / 2; return Math.min(hill(u / a), hill((1 - u) / a)); };

// Put moves on the music. `bar` counts from the arrival in a world, or back from the build-up if it's negative. See docs/WORLDS.md.
// Two moves never overlap: rolls come first, then arrivals, and the others move aside by up to a bar or are left out.
export function moves(song, name, lines) {
  const list = [], stays = visits(song, name).map(v => { const i = song.stops.findIndex(s => s.t * SPEED === v.from), gate = song.stops[i + 1]?.t, drop = song.drops.find(d => d.t === gate); return { ...v, end: drop ? drop.start : (gate ?? song.seconds) - 1 }; });
  const rank = m => m.loop ? -1 : m.spin ? 0 : m.from ? 1 : m.shake ? 3 : 2, order = lines.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i);
  for (const v of stays) {
    const bars = song.bars.filter(t => t > v.t - .1 && t < v.end), beat = k => (song.bars[song.bars.indexOf(bars[k]) + 1] - bars[k]) / 4 || 60 / song.bpm, here = [], first = (v.t + .9) * SPEED, last = v.end * SPEED;
    for (const { m, i } of order) {
      if (m.visit !== undefined && m.visit !== v.n) continue; const k = m.bar < 0 ? bars.length + m.bar : m.bar, t = bars[k], base = { i, n: v.n, up: m.up || 0, side: m.side || 0, spin: m.spin || 0, shake: m.shake || 0, from: 0, mid: 0, to: 0 }, size = Math.max(Math.abs(base.up), Math.abs(base.side)), free = (a, b) => !here.some(h => a < h.to && b > h.from);
      if (m.from) { const long = Math.max((m.beats || 3) * (beat(0) || .5) * SPEED, reach(m.from)); if (v.from + long < last && free(v.from, v.from + long)) here.push({ ...base, dive: m.from, up: m.from, from: v.from, mid: v.from, to: v.from + long }); continue; }
      // A loop takes whole bars, about nine seconds, and lands on a bar. It has to end before the build-up, or the last bars are taken off.
      if (m.loop) { const tops = song.bars.filter(x => t !== undefined && x - t > 6.9 && x - t < 10.6 && x * SPEED <= last).reverse(), land = tops.find(x => t * SPEED >= v.from && free(t * SPEED, x * SPEED)); if (land) here.push({ ...base, loop: m.loop, from: t * SPEED, mid: (t + land) / 2 * SPEED, to: land * SPEED }); continue; }
      if (t === undefined) continue; if (m.shake) { if (free(t * SPEED, (t + 1.6) * SPEED)) here.push({ ...base, from: t * SPEED, mid: (t + 1) * SPEED, to: (t + 2.4) * SPEED }); continue; }
      // Jumps go up and down. Flights, from eight beats on or with a roll, go up as fast as they may and stay there.
      const beats = m.beats || 4, rise = reach(size), flight = m.spin || beats >= 8, long = Math.max(beats * beat(k) * SPEED, rise * 2 + (m.spin ? 2.2 * SPEED : 0)), stay = flight ? 1 - rise * 2 / long : 0, aim = (t + beats * beat(k) / 2) * SPEED, step = beat(k) * SPEED / 2;
      for (let j = 0; j <= 16; j++) { const mid = aim + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * step, from = mid - long / 2, to = mid + long / 2; if (from >= first && to <= last && free(from, to)) { here.push({ ...base, stay, from, mid, to }); break; } }
    }
    list.push(...here.sort((a, b) => a.from - b.from));
  }
  // Where the board is at distance `d`, while the player is at `at`: how far right of the road, how far above it, and how high the
  // ground is thrown up there after a hit. Everything rides on that wave, the scenery too.
  const ride = (d, at = d, calm = false) => {
    let side = 0, up = 0, whip = 0;
    for (const m of list) {
      if (m.loop) continue;
      if (m.shake) {      // a wave that runs both ways from where it was hit, and dies down
        const age = (at - m.from) / SPEED; if (calm || age <= 0 || at >= m.to) continue; const x = Math.abs(d - m.mid), front = age * 95 - x; if (front > 0) whip += m.shake * Math.exp(-age * 1.9 - x * .008) * Math.sin(front * .29) * soft(front / 12) * soft((m.to - at) / SPEED / .5);
      } else if (d > m.from && d < m.to || m.dive && d <= m.from && at > m.from - 3) { const k = m.dive ? 1 - hill((d - m.from) / (m.to - m.from)) : arc((d - m.from) / (m.to - m.from), m.stay); up = near(up, m.up * k); side += m.side * k; }
    }
    return [side, up + .5 * hill(Math.abs(side) / 3.5), whip];      // beside the road it floats a little, so it never cuts into it
  };
  // How far the board has rolled, in radians. All of it rolls at once, so the notes ahead never twist.
  // A roll begins while the board still rises and ends while it comes down. It turns at an even speed, so that the world swings around and
  // doesn't flicker past.
  ride.roll = at => { for (const m of list) if (m.spin && at > m.from && at < m.to) { const w = m.stay + (1 - m.stay) * .7; return Math.PI * 2 * m.spin * even(((at - m.from) / (m.to - m.from) - (1 - w) / 2) / w); } return 0; };
  // Loops. `loop(d)` is the one that is under the player or comes next, if it can be seen, and how far through it the player is.
  const loops = list.filter(m => m.loop), inside = d => loops.find(m => d > m.from && d < m.to), lean = (m, x) => Math.asin(Math.min(.3, ASIDE / (m.to - m.from) / (1 - 2 * EDGE))) * Math.min(soft(x / EDGE / 2), soft((1 - x) / EDGE / 2)) * Math.sign(m.loop);
  ride.loop = d => { const m = loops.find(m => d < m.to && d > m.from - 420); return m ? { m, x: (d - m.from) / (m.to - m.from) } : null; };
  // How high the loop is at distance `d`, and how the board bends there, as [turn, climb, roll] for `samplePath`.
  ride.high = d => { const m = inside(d); return m ? (m.to - m.from) * HIGH((d - m.from) / (m.to - m.from)) : 0; };
  ride.bend = d => { const m = inside(d); if (!m) return null; const long = m.to - m.from, x = (d - m.from) / long, k = Math.PI * 2 * pace(x) / long, a = lean(m, x); return [(lean(m, x + .002) - lean(m, x - .002)) / .004 / long, k * Math.cos(a), -k * Math.sin(a)]; };
  // How the board lies at distance `d` in a loop, seen from the road: which way is right, up and ahead. Like `tilt` in path.js.
  ride.over = d => { const m = inside(d); if (!m) return null; const x = (d - m.from) / (m.to - m.from), t = Math.PI * 2 * even(x), a = lean(m, x), [s, c] = [Math.sin(t), Math.cos(t)], [p, q] = [Math.sin(a), Math.cos(a)]; return { turn: t, lie: [[q, -p * s, p * c], [0, c, s], [p, q * s, -q * c]] }; };
  // Whether something that stands across the road at distance `d` would be in the way of a loop.
  ride.taken = d => loops.some(m => d > m.from - (m.to - m.from) * .2 && d < m.to);
  ride.list = list; return ride;
}

// What the player should hear and feel on the way from distance `a` to `b`: taking off, landing, a slam, and something big going by.
export function crossed(ride, passes, a, b) {
  const got = [], in_ = d => d > a && d <= b; for (const m of ride?.list || []) if (m.shake) { if (in_(m.from)) got.push({ type: 'slam', size: m.shake }); } else if (m.loop) { if (in_(m.from)) got.push({ type: 'rise', size: 1 }); if (in_(m.mid)) got.push({ type: 'pass', size: 1 }); if (in_(m.to)) got.push({ type: 'land', size: 1 }); } else if (Math.abs(m.up) > 2) { if (!m.dive && in_(m.from)) got.push({ type: 'rise', size: Math.abs(m.up) / 12 }); if (in_(m.to)) got.push({ type: 'land', size: Math.abs(m.up) / 12 }); }
  for (const d of passes || []) if (in_(d)) got.push({ type: 'pass', size: 1 }); return got;
}

// Rings and gates that belong to the board fly along with it.
export const along = (ride, items) => items.filter(i => !ride.taken(i.at[2])).map(i => { const [side, up] = ride(i.at[2]); return { ...i, at: [i.at[0] + side, i.at[1] + up, i.at[2], i.at[3]] }; });
// Arches and bridges make room where the board is in the air.
export const clear = (ride, items, most = 1) => items.filter(i => { const [side, up] = ride(i.at[2]); return Math.abs(side) + Math.abs(up) < most && !ride.taken(i.at[2]); });
// Something that slams down beside the board whenever it gets hit, `x` from the middle. `slams` gives the places, and FALL is the GLSL
// for it: T is the time since the hit, and the thing comes down from `high` in the last `seconds` before it.
export const slams = (ride, x, size = 1) => ride.list.filter(m => m.shake).map((m, i) => ({ at: [(i % 2 ? -1 : 1) * x, 0, m.mid, 0], size: [size, size, size, 0], r: [m.from / SPEED, i % 2 ? -1 : 1, (i * .618) % 1, i] }));
export const FALL = (high, seconds = .7) => `float T=uCam/uSpeed-R.x,fell=clamp(1.+T/${seconds.toFixed(2)},0.,1.);A.y+=${high.toFixed(2)}*(1.-fell*fell)+(T>0.?exp(-T*7.)*abs(sin(T*17.))*.9:0.);if(T<-${seconds.toFixed(2)})s=-99.;`;
