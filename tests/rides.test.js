import test from 'node:test';
import assert from 'node:assert/strict';
import { moves, crossed, spots } from '../src/rides.js';
import { SPEED, setSpeed } from '../src/shaders.js';
import { track, TIMES } from '../src/tracks.js';
import { samplePath, makePath, pointAt, tilt, below, COUNT, STEP, BEHIND } from '../src/path.js';
import { readFileSync, readdirSync } from 'node:fs';
import { WORLDS } from '../src/worlds/index.js';
const SONGS = readdirSync('songs').filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync('songs/' + f, 'utf8')));

// Two bars of four beats take 4 seconds. Two visits to A, with B in between.
const bars = Array.from({ length: 40 }, (_, i) => i * 2), song = { bpm: 120, seconds: 80, bars, drops: [{ start: 22, t: 24 }, { start: 46, t: 48 }], stops: [{ t: 0, world: 'A' }, { t: 24, world: 'B' }, { t: 48, world: 'A' }] };
song.stops.forEach(s => { s.palette = 0; });
const make = lines => moves(song, 'A', lines, 'own'), at = v => { setSpeed(v); return v; };

test('a jump is highest in the middle and starts and ends on the road', () => {
  at(42); const ride = make([{ bar: 2, beats: 4, up: 7, visit: 0 }]), [m] = ride.list; assert.equal(ride.list.length, 1); assert.equal(m.mid, 5 * SPEED);
  assert.ok(Math.abs(ride(m.mid)[1] - 7) < 1e-9); for (const d of [m.from, m.to, m.from - 50, m.to + 50]) assert.equal(ride(d)[1], 0); assert.ok(ride((m.from + m.mid) / 2)[1] > 3);
});

test('moves count from the arrival or back from the build-up, and only on the visits they belong to', () => {
  at(42); const ride = make([{ bar: 2, up: 5 }, { bar: -2, up: 5, visit: 0 }, { bar: 5, side: -5, visit: 1 }]); assert.deepEqual(ride.list.map(m => [m.i, m.n, Math.round(m.mid / SPEED)]), [[0, 0, 5], [1, 0, 19], [0, 1, 53], [2, 1, 59]]); assert.ok(Math.abs(ride(ride.list[3].mid)[0] + 5) < 1e-9);
});

test('nothing starts before the player has arrived or reaches into the build-up', () => {
  for (const v of [22, 28, 35, 42, 63]) { at(v); const ride = make([{ bar: 0, up: 9 }, { bar: -1, beats: 8, up: 9 }, { bar: 2, beats: 12, up: 13, spin: 1 }, { bar: 9, beats: 6, side: 9 }]); for (const m of ride.list) { const end = m.n ? 79 : 22, start = m.n ? 48 : 0; assert.ok(m.from >= (start + .9) * v - 1e-6 && m.to <= end * v + 1e-6, `${JSON.stringify(m)} at ${v}`); } }
});

test('the board is never too steep to read, not even on the slowest level', () => {
  for (const v of [13, 22, 42, 63]) { at(v); const ride = make([{ bar: 0, from: 15 }, { bar: 2, beats: 4, up: 10 }, { bar: 4, beats: 12, up: 14, spin: 1 }, { bar: 1, beats: 4, side: 8 }]); assert.ok(ride.list.length > 1); for (let d = 0; d < 80 * v; d += .5) { if (ride.list.some(m => m.dive && Math.abs(d - m.from) < 4 || m.track && d > m.from - 2 && d < m.to)) continue; const a = ride(d), b = ride(d + .5); const c = ride(d + 1); assert.ok(Math.abs(b[1] - a[1]) / .5 < .43 && Math.abs(b[0] - a[0]) / .5 < .43, `too steep at ${d / v} s, speed ${v}`); if (ride.list.filter(m => d >= m.from && d + 1 <= m.to).length === 1) assert.ok(Math.abs(a[1] + c[1] - 2 * b[1]) / .25 < .0102 * 42 / v, `bent too much at ${d / v} s, speed ${v}`); } }
});

test('an arrival from above starts up there and lands', () => { at(42); const ride = make([{ bar: 0, from: 14 }]), m = ride.list[1]; assert.equal(ride(48 * 42)[1], 14); assert.equal(ride(48 * 42 - 30, 48 * 42)[1], 14); assert.equal(ride(m.to)[1], 0); assert.equal(ride(47 * 42)[1], 0, 'the visit before stays on the road'); });

test('a roll never puts an edge of the board into the road, and ends where it began', () => {
  at(42); const ride = make([{ bar: 3, beats: 12, up: 13, spin: -1 }]); for (const up of [7, 9, 13]) { const ride = make([{ bar: 3, beats: 12, up, spin: -1 }]); for (const m of ride.list) for (let d = m.from; d < m.to; d += 2) { const r = Math.abs(ride.roll(d)), low = ride(d)[1] - 5.3 * (r > Math.PI / 2 && r < Math.PI * 1.5 ? 1 : Math.abs(Math.sin(r))); assert.ok(low > -.45, `rolled by ${r} only ${ride(d)[1]} up`); } } assert.equal(ride.roll(0), 0);
});

test('a hit sends a small wave along the board that dies down, and calm players never feel it', () => {
  at(42); const ride = make([{ bar: 2, shake: .8 }]), m = ride.list[0]; assert.equal(m.from, 4 * 42); assert.equal(ride(m.mid, m.from - 1)[2], 0); const size = t => Math.max(...Array.from({ length: 120 }, (_, i) => Math.abs(ride(m.from + i, m.from + t * 42)[2]))); assert.ok(size(.3) > .05 && size(.3) < .18, size(.3)); assert.ok(size(1.8) < size(.3) * .3); assert.equal(ride(m.mid, m.from + 20, true)[2], 0); assert.equal(ride(m.mid, m.from + 20)[1], 0, 'the board stays on the road');
});

test('from a board in the air, the road is below and comes back up to meet it', () => {
  const p = makePath(), B = tilt(0, 0, 0); samplePath(() => [0, 0, 0], 0, p, below(B, 3, 10)); const a = pointAt(p, 0, 0, 0), b = pointAt(p, 3, 10, 40); assert.ok(Math.hypot(a[0] + 3, a[1] + 10, a[2]) < 1e-5, a); assert.ok(Math.hypot(b[0], b[1], b[2] + 40) < 1e-4, b);
  // A board that climbs sees the road fall away ahead of it. Rolled over, the road is overhead.
  samplePath(() => [0, 0, 0], 0, p, below(tilt(0, .2, 0), 0, 5)); assert.ok(pointAt(p, 0, 0, 50)[1] < -14); samplePath(() => [0, 0, 0], 0, p, below(tilt(0, 0, Math.PI), 0, 12)); assert.ok(Math.abs(pointAt(p, 0, 0, 30)[1] - 12) < 1e-4);
  samplePath(() => [0, 0, 0], 0, p, below(tilt(.2, 0, 0), 0, 0)); assert.ok(pointAt(p, 0, 0, 50)[0] < -9, 'a board that turns right sees the road leave to the left');
});

test('taking off, landing, slams and things that go by are each felt once', () => {
  at(42); const ride = make([{ bar: 2, beats: 4, up: 7, visit: 0 }, { bar: 5, shake: .8, visit: 0 }]), got = []; for (let d = 0; d < 22 * 42; d += 1.4) got.push(...crossed(ride, [100, 300], d, d + 1.4).map(e => e.type)); assert.deepEqual(got.sort(), ['land', 'pass', 'pass', 'rise', 'slam']); assert.deepEqual(crossed(null, [], 0, 50), []);
});

test('moves never overlap, and a roll is never the one that is left out', () => {
  for (const v of [22, 28, 35, 42]) { at(v); const ride = make([{ bar: 1, up: 8 }, { bar: 2, up: 8 }, { bar: 3, beats: 12, up: 13, spin: 1 }, { bar: 4, shake: .8 }]); assert.ok(ride.list.filter(m => m.spin).length === 2, `rolls at ${v}`); ride.list.forEach((m, i) => { const next = ride.list[i + 1]; if (next && next.n === m.n && !m.shake && !next.shake) assert.ok(next.from >= m.to - 1e-6); }); }
});

// The big rides: every world of every song, at the speeds of Easy and Expert.
const rides = () => SONGS.flatMap(song => [...new Set(song.stops.map(s => s.world))].flatMap(name => { const { ride } = WORLDS[name].make(song); return ride ? [{ song, name, ride }] : []; }));
for (const speed of [22, 42]) test(`big rides fill every song, on the bars, and end level, at speed ${speed}`, () => {
  setSpeed(speed); const kinds = {}; for (const { song, name, ride } of rides()) {
    const tracks = ride.list.filter(m => m.track), where = `${song.title}, ${name}`; (kinds[song.title] ||= []).push(...tracks.map(m => m.ride));
    for (const m of tracks) {
      const long = m.to - m.from, T = m.track, bar = d => Math.min(...song.bars.map(t => Math.abs(t * speed - d))), stop = song.stops.findLast(s => s.t * speed <= m.from + .01), gate = song.drops.find(d => d.t > m.from / speed), [short, longest] = TIMES[m.ride], n = Math.ceil(long / STEP), p = makePath(), what = `${where}, ${m.ride} at ${(m.from / speed).toFixed(1)}`;
      if (m.i < 0) assert.ok(bar(m.from) < .01 && bar(m.to) < .01, what + ' is on the bars'); assert.ok(m.i >= 0 || long / speed >= short && long / speed <= longest, what + ` takes ${long / speed} s`); assert.equal(stop.world, name); assert.ok(!gate || m.to <= gate.start * speed + .01, what + ' ends before the build-up'); assert.ok(ride.list.every(o => o === m || o.shake || o.to <= m.from + .02 || o.from >= m.to - .02), what + ': nothing else happens in it');
      const [x, y, z] = T.place(long - .01), lie = T.lie(long - .01), down = -Math.min(...Array.from({ length: T.n }, (_, i) => T.rate[i * 3 + 1])) * speed, roll = Math.max(...Array.from({ length: T.n }, (_, i) => Math.abs(T.rate[i * 3 + 2]))) * speed * 57.3, low = Math.min(...Array.from({ length: 200 }, (_, i) => T.place(long * i / 200)[1]));
      assert.ok(Math.hypot(x, y, z) < .1, what + ` ends at ${x}, ${y}, ${z}`); assert.ok(lie[0][0] > .9999 && lie[1][1] > .9999 && lie[2][2] < -.9999, what + ' ends level'); assert.ok(down < .46, what + ` hides its notes: ${down}`); assert.ok(roll < 112, what + ` rolls ${roll.toFixed(0)} degrees a second`); assert.ok(low > -.5, what + ` goes ${low} deep`);
      // The path that is drawn is the same curve.
      if (long < 600) { samplePath(d => ride.bend(d) || [0, 0, 0], m.from, p); const i = BEHIND + Math.floor(long / STEP), end = [0, 1, 2].map(k => p.data[i * 4 + k]); assert.ok(Math.hypot(end[0] - T.end[0], end[1], -end[2] - T.end[1]) < 5, what + ` is drawn to ${end.map(x => x.toFixed(1))}, not ${T.end.map(x => x.toFixed(1))}`); }
    }
  }
  for (const [title, list] of Object.entries(kinds)) { assert.ok(list.length >= 7, `${title} has ${list.length}`); assert.ok(new Set(list).size >= 2, title + ' has more than one kind'); } assert.ok(new Set(Object.values(kinds).flat()).size === Object.keys(TIMES).length, 'every kind is used'); setSpeed(42);
});
test('only loopings turn the board over. Everywhere else it leans a little, and the way ahead stays in sight', () => {
  const up = (T, x) => T.lie(T.long * x)[1]; assert.ok(up(track('loop', 252, 28), .5)[1] < -.999, 'upside down at the top of a looping');
  for (const speed of [22, 28, 42]) for (const [kind, [short, longest]] of Object.entries(TIMES)) for (const seconds of [short, longest]) for (const hand of [1, -1]) {
    const T = track(kind, seconds * speed, speed, hand), what = `${kind} of ${seconds} s at ${speed}`, points = Array.from({ length: T.n }, (_, i) => i), lean = Math.max(...points.map(i => Math.abs(T.right[i][1]))), bow = Math.max(...points.map(i => Math.abs(T.rate[i * 3])));
    assert.ok(Math.asin(lean) * 57.3 <= 18.5, `${what} leans by ${(Math.asin(lean) * 57.3).toFixed(0)} degrees`); if (kind !== 'loop' && kind !== 'spring') assert.ok(T.top.every(u => u[1] > .5), what + ' never turns over'); assert.ok(bow * speed < .62, `${what} turns by ${(bow * speed * 57.3).toFixed(0)} degrees a second`);
  }
});
test('the road of every world tilts only a little', () => { for (const { song, name } of rides()) { const { bank } = WORLDS[name].make(song).angles; for (const s of song.stops) if (s.world === name) for (let t = s.t; t < s.t + 30; t += .25) assert.ok(Math.abs(bank(t * SPEED)) < .2, `${name} tilts by ${(bank(t * SPEED) * 57.3).toFixed(0)} degrees`); } });
test('a ride says where the player meets something in the world', () => { at(28); const ride = make([{ bar: 2, ride: 'hill', visit: 0 }]), [m] = ride.list, [x, y, d] = ride.meet(m.mid); assert.ok(Math.abs(x) < 1e-6 && y > 15 && Math.abs(d - m.mid) < 8); assert.deepEqual(ride.meet(m.to + 5), [0, 0, m.to + 5]); assert.ok(ride.taken(m.mid) && !ride.taken(m.to + 1)); });
test('spots stand where the player comes by, at the moment they come by', () => { at(28); const ride = make([{ bar: 2, ride: 'loop', visit: 0 }, { bar: 2, ride: 'hill', visit: 1 }]), [top, ...more] = spots(ride, ['loop'], .5); assert.equal(more.length, 0); assert.ok(top.at[1] > 50, 'high up'); assert.ok(Math.abs(top.t - ride.list[0].mid / 28) < 1e-9); assert.equal(spots(ride, 'all', [.2, .8]).length, 4); });
test('between the rides there is still room for jumps and for things that slam down', () => {
  at(28); const stay = lines => moves({ ...song, title: 'A' }, 'A', lines, 'wide').list, kinds = l => l.map(m => m.ride || (m.dive ? 'dive' : m.shake ? 'slam' : 'jump'));
  const rides = l => l.filter(m => m.track).length, plain = stay([]), full = stay([{ bar: 3, beats: 4, up: 7, visit: 0 }, { bar: 4, shake: .8, visit: 0 }, { bar: 3, shake: .8, visit: 1 }]);
  assert.ok(rides(plain) >= 3); assert.equal(rides(full), rides(plain), kinds(full).join(' ')); assert.equal(kinds(full).filter(k => k === 'slam').length, 2, kinds(full).join(' ')); assert.ok(full.every(a => full.every(b => a === b || a.shake || b.shake || a.to <= b.from + .01 || b.to <= a.from + .01)), 'nothing overlaps');
});
test('a slam takes the nearest bar that is free', () => { at(28); const [dive, slam] = make([{ bar: 0, from: 14, visit: 1 }, { bar: 0, shake: 1, visit: 1 }]).list; assert.ok(slam.shake && slam.from >= dive.to - .01 && slam.from <= dive.to + 2 * 28, `at ${slam.from / 28}, landed at ${dive.to / 28}`); });
for (const speed of [22, 42]) test(`every song has jumps and slams between its rides, at speed ${speed}`, () => {
  setSpeed(speed); const count = {}; for (const { song, ride } of rides()) { const c = count[song.title] ||= { rides: 0, small: 0 }; for (const m of ride.list) if (m.track) c.rides++; else if (!m.dive) c.small++; }
  for (const [title, c] of Object.entries(count)) assert.ok(c.small >= 2, `${title} has ${c.small}`); const all = k => Object.values(count).reduce((a, c) => a + c[k], 0); assert.ok(all('small') >= 60, `${all('small')} in all songs`); assert.ok(all('rides') >= 95, `${all('rides')} rides`); setSpeed(42);
});
