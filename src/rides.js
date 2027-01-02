// What the board does besides following the road: it jumps, flies, swerves, rolls and dives, and it whips when something hits it.
// The notes ride on the board, so they stay readable. The scenery stays where it is.
import { SPEED, visits } from './shaders.js';

// Never steeper than this, and never bent more than this at 42 units a second, or the board hides the notes behind its own edge.
const STEEP = .42, BOW = .0100, half = Math.PI / 2;
const reach = size => Math.max(Math.abs(size) * half / STEEP, Math.sqrt(Math.abs(size) * half * Math.PI / (BOW * 42 / SPEED)));      // the shortest way up to this height
const hill = x => x <= 0 ? 0 : x >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * x);
const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10), near = (a, b) => Math.abs(a) > Math.abs(b) ? a : b;

// How far a move has gone, from 0 to 1 and back: up in the first part, `stay` of the time at the top, and down again.
const arc = (u, stay) => { const a = (1 - stay) / 2; return Math.min(hill(u / a), hill((1 - u) / a)); };

// Put moves on the music. `bar` counts from the arrival in a world, or back from the build-up if it's negative. See docs/WORLDS.md.
// Two moves never overlap: rolls come first, then arrivals, and the others move aside by up to a bar or are left out.
export function moves(song, name, lines) {
  const list = [], stays = visits(song, name).map(v => { const i = song.stops.findIndex(s => s.t * SPEED === v.from), gate = song.stops[i + 1]?.t, drop = song.drops.find(d => d.t === gate); return { ...v, end: drop ? drop.start : (gate ?? song.seconds) - 1 }; });
  const rank = m => m.spin ? 0 : m.from ? 1 : m.shake ? 3 : 2, order = lines.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i);
  for (const v of stays) {
    const bars = song.bars.filter(t => t > v.t - .1 && t < v.end), beat = k => (song.bars[song.bars.indexOf(bars[k]) + 1] - bars[k]) / 4 || 60 / song.bpm, here = [], first = (v.t + .9) * SPEED, last = v.end * SPEED;
    for (const { m, i } of order) {
      if (m.visit !== undefined && m.visit !== v.n) continue; const k = m.bar < 0 ? bars.length + m.bar : m.bar, t = bars[k], base = { i, n: v.n, up: m.up || 0, side: m.side || 0, spin: m.spin || 0, shake: m.shake || 0, from: 0, mid: 0, to: 0 }, size = Math.max(Math.abs(base.up), Math.abs(base.side)), free = (a, b) => !here.some(h => a < h.to && b > h.from);
      if (m.from) { const long = Math.max((m.beats || 3) * (beat(0) || .5) * SPEED, reach(m.from)); if (v.from + long < last && free(v.from, v.from + long)) here.push({ ...base, dive: m.from, up: m.from, from: v.from, mid: v.from, to: v.from + long }); continue; }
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
      if (m.shake) {      // a wave that runs both ways from where it was hit, and dies down
        const age = (at - m.from) / SPEED; if (calm || age <= 0 || at >= m.to) continue; const x = Math.abs(d - m.mid), front = age * 95 - x; if (front > 0) whip += m.shake * Math.exp(-age * 1.9 - x * .008) * Math.sin(front * .29) * soft(front / 12) * soft((m.to - at) / SPEED / .5);
      } else if (d > m.from && d < m.to || m.dive && d <= m.from && at > m.from - 3) { const k = m.dive ? 1 - hill((d - m.from) / (m.to - m.from)) : arc((d - m.from) / (m.to - m.from), m.stay); up = near(up, m.up * k); side += m.side * k; }
    }
    return [side, up + .5 * hill(Math.abs(side) / 3.5), whip];      // beside the road it floats a little, so it never cuts into it
  };
  // How far the board has rolled, in radians. All of it rolls at once, so the notes ahead never twist.
  // A roll begins while the board still rises and ends while it comes down. It turns at an even speed, so that the world swings around and
  // doesn't flicker past.
  const even = (x, r = .3) => { if (x <= 0) return 0; if (x >= 1) return 1; if (x > .5) return 1 - even(1 - x, r); const u = Math.min(1, x / r); return (r * (u ** 3 - u ** 4 / 2) + Math.max(0, x - r)) / (1 - r); };
  ride.roll = at => { for (const m of list) if (m.spin && at > m.from && at < m.to) { const w = m.stay + (1 - m.stay) * .7; return Math.PI * 2 * m.spin * even(((at - m.from) / (m.to - m.from) - (1 - w) / 2) / w); } return 0; };
  ride.list = list; return ride;
}

// What the player should hear and feel on the way from distance `a` to `b`: taking off, landing, a slam, and something big going by.
export function crossed(ride, passes, a, b) {
  const got = [], in_ = d => d > a && d <= b; for (const m of ride?.list || []) if (m.shake) { if (in_(m.from)) got.push({ type: 'slam', size: m.shake }); } else if (Math.abs(m.up) > 2) { if (!m.dive && in_(m.from)) got.push({ type: 'rise', size: Math.abs(m.up) / 12 }); if (in_(m.to)) got.push({ type: 'land', size: Math.abs(m.up) / 12 }); }
  for (const d of passes || []) if (in_(d)) got.push({ type: 'pass', size: 1 }); return got;
}

// Rings and gates that belong to the board fly along with it.
export const along = (ride, items) => items.map(i => { const [side, up] = ride(i.at[2]); return { ...i, at: [i.at[0] + side, i.at[1] + up, i.at[2], i.at[3]] }; });
// Arches and bridges make room where the board is in the air.
export const clear = (ride, items, most = 1) => items.filter(i => { const [side, up] = ride(i.at[2]); return Math.abs(side) + Math.abs(up) < most; });
// Something that slams down beside the board whenever it gets hit, `x` from the middle. `slams` gives the places, and FALL is the GLSL
// for it: T is the time since the hit, and the thing comes down from `high` in the last `seconds` before it.
export const slams = (ride, x, size = 1) => ride.list.filter(m => m.shake).map((m, i) => ({ at: [(i % 2 ? -1 : 1) * x, 0, m.mid, 0], size: [size, size, size, 0], r: [m.from / SPEED, i % 2 ? -1 : 1, (i * .618) % 1, i] }));
export const FALL = (high, seconds = .7) => `float T=uCam/uSpeed-R.x,fell=clamp(1.+T/${seconds.toFixed(2)},0.,1.);A.y+=${high.toFixed(2)}*(1.-fell*fell)+(T>0.?exp(-T*7.)*abs(sin(T*17.))*.9:0.);if(T<-${seconds.toFixed(2)})s=-99.;`;
