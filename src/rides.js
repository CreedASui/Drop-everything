// What the board does besides following the road: it jumps, flies, swerves, rolls and dives, and it whips when something hits it.
// The notes ride on the board, so they stay readable. The scenery stays where it is.
import { SPEED, visits } from './shaders.js';

// Never steeper than this, and never bent more than this at 42 units a second, or the board hides the notes behind its own edge.
const STEEP = .42, BOW = .0085, half = Math.PI / 2;
const reach = size => Math.max(Math.abs(size) * half / STEEP, Math.sqrt(Math.abs(size) * half * Math.PI / (BOW * 42 / SPEED)));      // the shortest way up to this height
const hill = x => x <= 0 ? 0 : x >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * x);
const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10), near = (a, b) => Math.abs(a) > Math.abs(b) ? a : b;

// How far a move has gone, from 0 to 1 and back: up in the first part, `stay` of the time at the top, and down again.
const arc = (u, stay) => { const a = (1 - stay) / 2; return Math.min(hill(u / a), hill((1 - u) / a)); };

// Put moves on the music. `bar` counts from the arrival in a world, or back from the build-up if it's negative. See docs/WORLDS.md.
export function moves(song, name, lines) {
  const list = [], stays = visits(song, name).map(v => { const i = song.stops.findIndex(s => s.t * SPEED === v.from), gate = song.stops[i + 1]?.t, drop = song.drops.find(d => d.t === gate); return { ...v, end: drop ? drop.start : (gate ?? song.seconds) - 1 }; });
  for (const v of stays) {
    const bars = song.bars.filter(t => t > v.t - .1 && t < v.end), beat = k => (song.bars[song.bars.indexOf(bars[k]) + 1] - bars[k]) / 4 || 60 / song.bpm;
    lines.forEach((m, i) => {
      if (m.visit !== undefined && m.visit !== v.n) return; const k = m.bar < 0 ? bars.length + m.bar : m.bar, t = bars[k], base = { i, n: v.n, up: m.up || 0, side: m.side || 0, spin: m.spin || 0, shake: m.shake || 0, from: 0, mid: 0, to: 0 };
      if (m.from) { const long = Math.max((m.beats || 3) * (beat(0) || .5) * SPEED, reach(m.from)); if (v.t * SPEED + long < v.end * SPEED) list.push({ ...base, dive: m.from, up: m.from, from: v.from, mid: v.from, to: v.from + long }); return; }
      if (t === undefined) return; if (m.shake) { list.push({ ...base, from: t * SPEED, mid: (t + 1) * SPEED, to: (t + 2.4) * SPEED }); return; }
      const beats = m.beats || 4, stay = m.stay ?? (m.spin ? .5 : beats >= 8 ? .45 : 0), size = Math.max(Math.abs(base.up), Math.abs(base.side)), long = Math.max(beats * beat(k) * SPEED, reach(size) * 2 / (1 - stay)), mid = (t + beats * beat(k) / 2) * SPEED;
      if (mid - long / 2 < (v.t + .9) * SPEED || mid + long / 2 > v.end * SPEED) return;      // no room for it
      list.push({ ...base, stay, from: mid - long / 2, mid, to: mid + long / 2 });
    });
  }
  // Where the board is at distance `d`, while the player is at `at`: how far right of the road, and how far above it.
  const ride = (d, at = d, calm = false) => {
    let side = 0, up = 0, whip = 0;
    for (const m of list) {
      if (m.shake) {      // a wave that runs both ways from where it was hit, and dies down
        const age = (at - m.from) / SPEED; if (calm || age <= 0 || at >= m.to) continue; const x = Math.abs(d - m.mid), front = age * 95 - x; if (front > 0) whip += m.shake * Math.exp(-age * 1.9 - x * .008) * Math.sin(front * .29) * soft(front / 12) * soft((m.to - at) / SPEED / .5);
      } else if (d > m.from && d < m.to || m.dive && d <= m.from && at > m.from - 3) { const k = m.dive ? 1 - hill((d - m.from) / (m.to - m.from)) : arc((d - m.from) / (m.to - m.from), m.stay); up = near(up, m.up * k); side += m.side * k; }
    }
    return [side, up + whip];
  };
  // How far the board has rolled, in radians. All of it rolls at once, so the notes ahead never twist.
  ride.roll = at => { for (const m of list) if (m.spin && at > m.from && at < m.to) return Math.PI * 2 * m.spin * soft(((at - m.from) / (m.to - m.from) - (1 - m.stay) / 2) / m.stay); return 0; };
  ride.list = list; return ride;
}
