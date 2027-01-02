import test from 'node:test';
import assert from 'node:assert/strict';
import { moves, crossed } from '../src/rides.js';
import { SPEED, setSpeed } from '../src/shaders.js';
import { samplePath, makePath, pointAt, tilt, below, COUNT, STEP, BEHIND } from '../src/path.js';
import { readFileSync, readdirSync } from 'node:fs';
import { WORLDS } from '../src/worlds/index.js';
const SONGS = readdirSync('songs').filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync('songs/' + f, 'utf8')));

// Two bars of four beats take 4 seconds. Two visits to A, with B in between.
const bars = Array.from({ length: 40 }, (_, i) => i * 2), song = { bpm: 120, seconds: 80, bars, drops: [{ start: 22, t: 24 }, { start: 46, t: 48 }], stops: [{ t: 0, world: 'A' }, { t: 24, world: 'B' }, { t: 48, world: 'A' }] };
song.stops.forEach(s => { s.palette = 0; });
const make = lines => moves(song, 'A', lines), at = v => { setSpeed(v); return v; };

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
  for (const v of [13, 22, 42, 63]) { at(v); const ride = make([{ bar: 0, from: 15 }, { bar: 2, beats: 4, up: 10 }, { bar: 4, beats: 12, up: 14, spin: 1 }, { bar: 1, beats: 4, side: 8 }]); assert.ok(ride.list.length > 1); for (let d = 0; d < 80 * v; d += .5) { if (ride.list.some(m => m.dive && Math.abs(d - m.from) < 4)) continue; const a = ride(d), b = ride(d + .5); const c = ride(d + 1); assert.ok(Math.abs(b[1] - a[1]) / .5 < .43 && Math.abs(b[0] - a[0]) / .5 < .43, `too steep at ${d / v} s, speed ${v}`); if (ride.list.filter(m => d >= m.from && d + 1 <= m.to).length === 1) assert.ok(Math.abs(a[1] + c[1] - 2 * b[1]) / .25 < .0102 * 42 / v, `bent too much at ${d / v} s, speed ${v}`); } }
});

test('an arrival from above starts up there and lands', () => { at(42); const ride = make([{ bar: 0, from: 14 }]), m = ride.list[1]; assert.equal(ride(48 * 42)[1], 14); assert.equal(ride(48 * 42 - 30, 48 * 42)[1], 14); assert.equal(ride(m.to)[1], 0); assert.equal(ride(47 * 42)[1], 0, 'the visit before stays on the road'); });

test('a roll never puts an edge of the board into the road, and ends where it began', () => {
  at(42); const ride = make([{ bar: 3, beats: 12, up: 13, spin: -1 }]); for (const up of [7, 9, 13]) { const ride = make([{ bar: 3, beats: 12, up, spin: -1 }]); for (const m of ride.list) for (let d = m.from; d < m.to; d += 2) { const r = Math.abs(ride.roll(d)), low = ride(d)[1] - 5.3 * (r > Math.PI / 2 && r < Math.PI * 1.5 ? 1 : Math.abs(Math.sin(r))); assert.ok(low > -.01, `rolled by ${r} only ${ride(d)[1]} up`); } } assert.equal(ride.roll(0), 0);
});

test('a hit sends a wave along the board that dies down, and calm players never feel it', () => {
  at(42); const ride = make([{ bar: 2, shake: .8 }]), m = ride.list[0]; assert.equal(m.from, 4 * 42); assert.equal(ride(m.mid, m.from - 1)[2], 0); const size = t => Math.max(...Array.from({ length: 120 }, (_, i) => Math.abs(ride(m.from + i, m.from + t * 42)[2]))); assert.ok(size(.3) > .3 && size(.3) < .9, size(.3)); assert.ok(size(1.8) < size(.3) * .3); assert.equal(ride(m.mid, m.from + 20, true)[2], 0); assert.equal(ride(m.mid, m.from + 20)[1], 0, 'the board stays on the road');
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

// Loops: every world that has one, at the speeds of Easy and Expert.
const looped = () => SONGS.flatMap(song => [...new Set(song.stops.map(s => s.world))].flatMap(name => { const list = WORLDS[name].make(song).ride?.list || []; return list.filter(m => m.loop).map(m => ({ song, name, m, list, ride: WORLDS[name].make(song).ride })); }));
for (const speed of [22, 42]) test(`loops go all the way around and land on a bar, at speed ${speed}`, () => {
  setSpeed(speed); const all = looped(); assert.ok(all.length >= 12, `${all.length} loops`); assert.equal(new Set(all.map(x => x.song.title)).size, SONGS.length, 'every song has one');
  for (const { song, name, m, list, ride } of all) {
    const where = `${song.title}, ${name}`, long = m.to - m.from, bar = d => Math.min(...song.bars.map(t => Math.abs(t * speed - d))), stop = song.stops.findLast(s => s.t * speed <= m.from), gate = song.drops.find(d => d.t > m.from / speed);
    assert.ok(bar(m.from) < .01 && bar(m.to) < .01, where + ' is on the bars'); assert.ok(long / speed > 6.8 && long / speed < 10.7, where + ` takes ${long / speed} s`); assert.equal(stop.world, name); assert.ok(!gate || m.to <= gate.start * speed + .01, where + ' ends before the build-up');
    assert.ok(list.every(o => o === m || o.to <= m.from || o.from >= m.to), where + ': nothing else happens in it');
    assert.ok(ride.high(m.from + .01) < .01 && ride.high(m.to - .01) < .05 && ride.high(m.mid) > long * .23 && ride.high(m.mid) < long * .26, where + ' goes up and comes down'); assert.ok(Math.abs(ride.over(m.mid).turn - Math.PI) < .01 && ride.over(m.to - .01).turn > 6.28, where + ' is upside down in the middle');
    // The board really is that loop, and the way out doesn't run into the way in.
    const p = makePath(), at = i => [0, 1, 2].map(k => p.data[(BEHIND + i) * 4 + k]), n = Math.floor(long / STEP); samplePath(d => ride.bend(d) || [0, 0, 0], m.from, p); const end = at(n), way = at(n + 20).map((x, k) => (x - at(n + 10)[k]) / 20), top = Math.max(...Array.from({ length: n }, (_, i) => at(i)[1]));
    assert.ok(Math.abs(Math.abs(end[0]) - 13) < 1.5 && Math.sign(end[0]) === Math.sign(m.loop), where + ` comes out ${end[0].toFixed(1)} beside`); assert.ok(Math.abs(end[1]) < 2, where + ` comes out ${end[1].toFixed(1)} high`); assert.ok(way[2] < -.995, where + ' comes out straight'); assert.ok(Math.abs(top - ride.high(m.mid)) < 2, where + ` is ${top.toFixed(0)} high`);
    for (let i = 0; i < n; i += 4) for (let j = i + 40; j < n + 30; j += 4) { const a = at(i), b = at(j); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 9.5, where + `: ${i * STEP} and ${j * STEP} touch`); }
  }
  setSpeed(42);
});
test('the board and its lie agree all the way through a loop', () => {
  setSpeed(28); const { m, ride } = looped()[0], p = makePath(); for (let x = .05; x < 1; x += .1) { const d = m.from + (m.to - m.from) * x, { lie } = ride.over(d); samplePath(q => ride.bend(q) || [0, 0, 0], m.from, p); const i = (d - m.from) / STEP + BEHIND, k = Math.floor(i), f = i - k, up = [0, 1, 2].map(c => p.data[(COUNT * 2 + k) * 4 + c] * (1 - f) + p.data[(COUNT * 2 + k + 1) * 4 + c] * f); assert.ok(up[0] * lie[1][0] + up[1] * lie[1][1] + up[2] * lie[1][2] > .9985, `at ${x.toFixed(2)}`); }
  setSpeed(42);
});
