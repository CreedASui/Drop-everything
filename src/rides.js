// What the board does besides following the road: it jumps, flies, swerves and dives, and it trembles when something hits it.
// The notes ride on the board, so they stay readable. The scenery stays where it is.
import { SPEED, visits } from './shaders.js';
import { track, soft, TIMES, TWIST } from './tracks.js';

// Never steeper than this, and never bent more than this at 42 units a second, or the board hides the notes behind its own edge.
const STEEP = .42, BOW = .0100, half = Math.PI / 2;
const reach = size => Math.max(Math.abs(size) * half / STEEP, Math.sqrt(Math.abs(size) * half * Math.PI / (BOW * 42 / SPEED)));      // the shortest way up to this height
const hill = x => x <= 0 ? 0 : x >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * x);
const near = (a, b) => Math.abs(a) > Math.abs(b) ? a : b;
// How far a move has gone, from 0 to 1 and back: up in the first part, `stay` of the time at the top, and down again.
const arc = (u, stay) => { const a = (1 - stay) / 2; return Math.min(hill(u / a), hill((1 - u) / a)); };

// Put moves on the music. `bar` counts from the arrival in a world, or back from the build-up if it's negative. See docs/WORLDS.md.
// Two moves never overlap: rolls come first, then arrivals, and the others move aside by up to a bar or are left out.
// `{ ride: 'twister', hand: -1 }` is one of the big rides in tracks.js, and `loop: 1` is short for the looping. What is left of a stay is filled
// with more of them, as many as fit, in another order for every song. `room` says what fits into the world: 'low' under a roof, 'tall' between
// walls with open sky above, 'wide' where nothing stands in the way, and 'own' for only the rides in `lines`.
const ROOM = { own: [], low: ['corkscrew'], tall: ['hill', 'loop', 'corkscrew', 'spring'], wide: ['twister', 'loop', 'slalom', 'hill', 'spring', 'corkscrew'] };
const GRAND = { hill: 3, loop: 3, slalom: 4, spring: 4, twister: 4 };      // what a ride is worth. None of these makes way for a smaller one
export function moves(song, name, lines, room = 'low') {
  const list = [], stays = visits(song, name).map(v => { const i = song.stops.findIndex(s => s.t * SPEED === v.from), gate = song.stops[i + 1]?.t, drop = song.drops.find(d => d.t === gate); return { ...v, end: drop ? drop.start : (gate ?? song.seconds) - 1 }; });
  const places = [...song.title || ''].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0, rank = m => m.loop || m.ride ? -1 : m.spin ? 0 : m.from ? 1 : m.shake ? 3 : 2, order = lines.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i);
  // Every drop is a real one: the new world catches the player high up in the air, lower only under a roof.
  const own = room === 'own', high = room === 'low' ? 11 : 19; if (!own) for (const v of stays) if (v.t > 0 && !order.some(({ m }) => m.from && (m.visit === undefined || m.visit === v.n))) order.splice(order.filter(({ m }) => rank(m) < 1).length, 0, { m: { bar: 0, from: high, visit: v.n }, i: -2 });
  for (const v of stays) {
    const bars = song.bars.filter(t => t > v.t - .1 && t < v.end), beat = k => (song.bars[song.bars.indexOf(bars[k]) + 1] - bars[k]) / 4 || 60 / song.bpm, first = (v.t + .9) * SPEED, last = v.end * SPEED, extra = i => ({ i, n: v.n, up: 0, side: 0, spin: 0, shake: 0 });
    // One way to spend the stay. The small moves in `early` get their place first, the others take what the rides leave.
    const lay = early => {
      const here = [], free = (a, b) => !here.some(h => a < h.to - .01 && b > h.from + .01);
      // A big ride takes whole bars and lands on one, before the build-up. Gives back when it ends.
      const big = (kind, t, hand, i, until = last) => { const [short, longest] = TIMES[kind], land = song.bars.filter(x => x - t >= short && x - t <= longest && x * SPEED <= until + .01).reverse().find(x => t * SPEED >= v.from && free(t * SPEED, x * SPEED)); if (land === undefined) return 0; const from = t * SPEED, to = land * SPEED; here.push({ ...extra(i), ride: kind, loop: kind === 'loop' ? hand : 0, hand, from, mid: (from + to) / 2, to, shape: [kind, to - from, SPEED, hand] }); return land; };
      // Fill the rest of the stay. Every gap gets what comes next in the order and fits, with a moment on the road in between.
      let filled = false; const fill = () => { filled = true; const kinds = ROOM[room]; if (!kinds.length) return; let turn = places + v.n * 2 + (song.stops.findIndex(s => s.t * SPEED === v.from) * 3);
        for (let guard = 0, t = bars.find(t => t >= v.t + 1.3); t !== undefined && guard < 40; guard++) { const busy = here.find(h => t * SPEED < h.to - .01 && t * SPEED > h.from - .01), next = Math.min(last, ...here.filter(h => h.from >= t * SPEED - .01).map(h => h.from)); let done = 0;
          if (!busy) for (let k = 0; k < kinds.length && !done; k++) { const kind = kinds[(turn + k) % kinds.length]; done = big(kind, t, (turn + k + guard) % 2 ? -1 : 1, -1, next); if (done) turn += k + 1; }
          const from = busy ? busy.to / SPEED : done || t; t = bars.find(x => x > from + .3); } };
      const small = o => rank(o.m) > 1, sooner = o => small(o) && early.includes(o.i);
      for (const { m, i } of [...order.filter(o => !small(o)), ...order.filter(sooner), ...order.filter(o => small(o) && !sooner(o))]) {
        if (m.visit !== undefined && m.visit !== v.n) continue; const k = m.bar < 0 ? bars.length + m.bar : m.bar, t = bars[k], base = { i, n: v.n, up: m.up || 0, side: m.side || 0, spin: m.spin || 0, shake: m.shake || 0, from: 0, mid: 0, to: 0 }, size = Math.max(Math.abs(base.up), Math.abs(base.side));
        if (m.from) { const from = own ? m.from : Math.max(m.from, room === 'low' ? 0 : high), long = Math.max((m.beats || 3) * (beat(0) || .5) * SPEED, reach(from)); if (v.from + long < last && free(v.from, v.from + long)) here.push({ ...base, dive: from, up: from, from: v.from, mid: v.from, to: v.from + long }); continue; }
        if (rank(m) > 1 && !filled && !early.includes(i)) fill(); if (m.loop || m.ride) { if (t !== undefined) big(m.ride || 'loop', t, Math.sign(m.hand || m.loop || 1), i); continue; }
        if (m.shake) { const hit = bars.map((x, j) => [Math.abs(j - k), x]).sort((a, b) => a[0] - b[0]).find(([, x]) => x * SPEED >= first && free(x * SPEED, (x + 1.6) * SPEED) && x + 1.6 <= v.end - (v.last ? 3 : 0))?.[1]; if (hit !== undefined) here.push({ ...base, from: hit * SPEED, mid: (hit + 1) * SPEED, to: (hit + 2.4) * SPEED }); continue; }      // on its own bar, or on the nearest one that is free
        if (t === undefined) continue;
        // A flight with a roll goes around an invisible pipe, in at least six seconds for every time around. Under an open sky, `fill` takes care of that.
        if (m.spin && room !== 'low' && room !== 'own') continue; if (m.spin) { const long = Math.max((m.beats || 8) * beat(k), 6 * Math.abs(m.spin)) * SPEED, step = beat(k) * SPEED / 2, aim = t * SPEED + long / 2; for (let j = 0; j <= 20; j++) { const from = aim + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * step - long / 2, to = from + long; if (from >= first && to <= last && free(from, to)) { here.push({ ...base, ride: 'corkscrew', hand: Math.sign(m.spin), from, mid: from + long / 2, to, shape: ['corkscrew', long, SPEED, Math.sign(m.spin), Math.min(14, m.up || 13), Math.abs(m.spin)] }); break; } } continue; }
        // Jumps go up and down. Flights, from eight beats on or with a roll, go up as fast as they may and stay there.
        const beats = m.beats || 4, rise = reach(size), flight = m.spin || beats >= 8, long = Math.max(beats * beat(k) * SPEED, rise * 2 + (m.spin ? 2.2 * SPEED : 0)), stay = flight ? 1 - rise * 2 / long : 0, aim = (t + beats * beat(k) / 2) * SPEED, step = beat(k) * SPEED / 2;
        for (let j = 0; j <= 16; j++) { const mid = aim + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * step, from = mid - long / 2, to = mid + long / 2; if (from >= first && to <= last && free(from, to)) { here.push({ ...base, stay, from, mid, to }); break; } }
      }
      if (!filled) fill();
      return here;
    };
    // A stay needs variety: rides get shorter to make room for jumps, swerves and slams, and a second corkscrew may make way for them. The others stay.
    const worth = h => { let pipes = 0; return h.reduce((a, m) => a + (m.shape ? m.ride === 'corkscrew' ? pipes++ ? .9 : 2 : GRAND[m.ride] : m.dive ? 0 : 1) + (m.shape ? (m.to - m.from) / SPEED * .01 : 0), 0); }, grand = h => h.reduce((a, m) => a + (GRAND[m.ride] || 0), 0), rides = h => h.filter(m => m.shape).length;
    const able = own ? [] : order.filter(({ m }) => rank(m) > 1 && !(m.spin && room !== 'low') && (m.visit === undefined || m.visit === v.n)).map(o => o.i), plain = lay([]); let best = plain;
    for (let set = 1; set < 1 << able.length; set++) { const h = lay(able.filter((_, k) => set >> k & 1)); if (grand(h) >= grand(plain) && rides(h) >= Math.min(1, rides(plain)) && worth(h) > worth(best)) best = h; }
    list.push(...best.sort((a, b) => a.from - b.from));
  }
  for (const m of list) if (m.shape) { m.track = track(...m.shape); delete m.shape; }
  // Where the board is at distance `d`, while the player is at `at`: how far right of the road, how far above it, and how high the
  // ground is thrown up there after a hit. Everything rides on that wave, the scenery too.
  const flat = (d, at = d, calm = false) => {
    let side = 0, up = 0, whip = 0;
    for (const m of list) {
      if (m.track) continue;
      if (m.shake) {      // a wave that runs both ways from where it was hit, and dies down
        const age = (at - m.from) / SPEED; if (calm || age <= 0 || at >= m.to) continue; const x = Math.abs(d - m.mid), front = age * 95 - x; if (front > 0) whip += TWIST * m.shake * Math.exp(-age * 1.9 - x * .008) * Math.sin(front * .29) * soft(front / 12) * soft((m.to - at) / SPEED / .5);
      } else if (d > m.from && d < m.to || m.dive && d <= m.from && at > m.from - 3) { const k = m.dive ? 1 - hill((d - m.from) / (m.to - m.from)) : arc((d - m.from) / (m.to - m.from), m.stay); up = near(up, m.up * k); side += m.side * k; }
    }
    return [side, up + .5 * hill(Math.abs(side) / 3.5), whip];      // beside the road it floats a little, so it never cuts into it
  };
  // Big rides. `ride` says where the board is above the road in all of it, `ride.flat` only for the small moves.
  const tracks = list.filter(m => m.track), inside = d => tracks.find(m => d > m.from && d < m.to), ride = (d, at, calm) => { const a = flat(d, at, calm), m = inside(d); if (!m) return a; const [x, y] = m.track.place(d - m.from); return [a[0] + x, a[1] + y, a[2]]; }; ride.flat = flat;
  // The ride under the player or the next one, together with those that follow right after it: where they begin and end.
  ride.ahead = d => { const i = tracks.findIndex(m => d < m.to && d > m.from - 420); if (i < 0) return null; let { from, to, n } = tracks[i]; for (let k = i + 1; k < tracks.length && tracks[k].n === n && tracks[k].from - to < 160; k++) to = tracks[k].to; return { from, to, inside: d > from && d < tracks[i].to }; };
  // How the board bends at distance `d`, as [turn, climb, roll] for `samplePath`.
  ride.bend = d => { const m = inside(d); return m ? m.track.bend(d - m.from) : null; };
  // How the board lies there, seen from the road (like `tilt` in path.js), and where: to the right, up, and ahead of the road below it.
  ride.over = d => { const m = inside(d); if (!m) return null; const [side, up, along] = m.track.place(d - m.from); return { m, lie: m.track.lie(d - m.from), side, up, along }; };
  ride.spot = d => { const m = inside(d); return m ? m.track.place(d - m.from) : null; };
  // How far the board leans in a corkscrew at distance `d`, in radians. For riders that lean with it.
  ride.roll = d => { const o = ride.over(d); return o && o.m.ride === 'corkscrew' ? Math.atan2(-o.lie[1][0], o.lie[1][1]) : 0; };
  // Where in the world the player meets something at distance `d`, as [x, y, distance]. For things to fly through or to burst.
  ride.meet = d => { const o = ride.over(d); return o ? [o.side, o.up, d + o.along] : [...flat(d).slice(0, 2), d]; };
  // Whether something that stands across the road at distance `d` would be in the way of a big ride. Corkscrews stay near the road.
  ride.taken = d => tracks.some(m => m.ride !== 'corkscrew' && d > m.from - (m.to - m.from) * .15 && d < m.to);
  ride.list = list; return ride;
}

// What the player should hear and feel on the way from distance `a` to `b`: taking off, landing, a slam, and something big going by.
export function crossed(ride, passes, a, b) {
  const got = [], in_ = d => d > a && d <= b; for (const m of ride?.list || []) if (m.shake) { if (in_(m.from)) got.push({ type: 'slam', size: m.shake }); } else if (m.track) { if (in_(m.from)) got.push({ type: 'rise', size: 1 }); if (in_(m.mid)) got.push({ type: 'pass', size: 1 }); if (in_(m.to)) got.push({ type: 'land', size: 1 }); } else if (Math.abs(m.up) > 2) { if (!m.dive && in_(m.from)) got.push({ type: 'rise', size: Math.abs(m.up) / 12 }); if (in_(m.to)) got.push({ type: 'land', size: Math.abs(m.up) / 12 }); }
  for (const d of passes || []) if (in_(d)) got.push({ type: 'pass', size: 1 }); return got;
}

// Places on the big rides to put something the player flies through, bursts or scares off. `kinds` is a list like ['loop', 'hill'] or 'all',
// and `part` says how far through the ride, from 0 to 1 (several in a list). Each has `at` ([right, up, distance, 0]) for an item with
// `loop: 0`, the song time `t` when the player is there, which way is up for the board (`top`), and the ride `m` itself.
export const spots = (ride, kinds, part = .5) => (ride?.list || []).filter(m => m.track && (kinds === 'all' || kinds.includes(m.ride))).flatMap(m => [part].flat().map(p => { const d = m.from + (m.to - m.from) * p; return { at: [...ride.meet(d), 0], t: d / SPEED, top: m.track.lie((m.to - m.from) * p)[1], part: p, m }; }));

// Rings and gates that belong to the board fly along with it.
export const along = (ride, items) => items.filter(i => !ride.taken(i.at[2])).map(i => { const [side, up] = ride(i.at[2]); return { ...i, at: [i.at[0] + side, i.at[1] + up, i.at[2], i.at[3]] }; });
// Arches and bridges make room where the board is in the air.
export const clear = (ride, items, most = 1) => items.filter(i => { const [side, up] = ride(i.at[2]); return Math.abs(side) + Math.abs(up) < most && !ride.taken(i.at[2]); });
// Something that slams down beside the board whenever it gets hit, `x` from the middle. `slams` gives the places, and FALL is the GLSL
// for it: T is the time since the hit, and the thing comes down from `high` in the last `seconds` before it.
export const slams = (ride, x, size = 1) => ride.list.filter(m => m.shake).map((m, i) => ({ at: [(i % 2 ? -1 : 1) * x, 0, m.mid, 0], size: [size, size, size, 0], r: [m.from / SPEED, i % 2 ? -1 : 1, (i * .618) % 1, i] }));
export const FALL = (high, seconds = .7) => `float T=uCam/uSpeed-R.x,fell=clamp(1.+T/${seconds.toFixed(2)},0.,1.);A.y+=${high.toFixed(2)}*(1.-fell*fell)+(T>0.?exp(-T*7.)*abs(sin(T*17.))*.9:0.);if(T<-${seconds.toFixed(2)})s=-99.;`;
