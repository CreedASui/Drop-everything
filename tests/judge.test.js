import test from 'node:test';
import assert from 'node:assert/strict';
import { Judge } from '../src/judge.js';

const song = (notes, drops = []) => ({ seconds: 60, drops, charts: { normal: notes } });
const row = (n, from = 1, gap = .5) => Array.from({ length: n }, (_, i) => [from + i * gap, i % 5, 0]);
const play = (judge, notes, late = 0) => { for (const [t, lane] of notes) { judge.advance(t + late); judge.down(lane, t + late); judge.up(lane, t + late + .05); } };
const types = judge => judge.events.map(e => e.type);
const all = [0, 1, 2, 3, 4];
const DROP = [{ start: 10, t: 12 }];

test('a hit within 45 ms is perfect, within 110 ms is good', () => {
  const j = new Judge(song(row(3)), 'normal');
  j.down(0, 1.045); j.down(1, 1.5 - .1);
  assert.deepEqual([j.state.perfect, j.state.good], [1, 1]);
});

test('a note nobody plays is missed and ends the streak', () => {
  const j = new Judge(song(row(2)), 'normal');
  j.down(0, 1); j.advance(1.62);
  assert.equal(j.state.missed, 1); assert.equal(j.state.streak, 0); assert.equal(j.state.best, 1);
});

test('the nearest note wins when two are close', () => {
  const j = new Judge(song([[1, 0, 0], [1.15, 0, 0]]), 'normal');
  j.down(0, 1.14);
  assert.deepEqual(j.notes.map(n => n.state), [0, 1]);
});

test('mashing every key never builds a streak', () => {
  const notes = row(20), j = new Judge(song(notes), 'normal');
  for (const [t] of notes) { j.advance(t); for (const l of all) j.down(l, t); for (const l of all) j.up(l, t + .05); }
  assert.ok(j.state.best <= 2, `streak reached ${j.state.best}`);  // two hits can touch before the next stray press lands
});

test('a stray press in a quiet moment costs nothing', () => {
  const j = new Judge(song([[1, 0, 0], [4, 1, 0]]), 'normal');
  j.down(0, 1); j.down(2, 2.4);
  assert.equal(j.state.streak, 1);
});

test('a full hold pays more than one let go early', () => {
  const full = new Judge(song([[1, 0, 1]]), 'normal'), cut = new Judge(song([[1, 0, 1]]), 'normal');
  full.down(0, 1); full.up(0, 1.9); cut.down(0, 1); cut.up(0, 1.4);
  assert.ok(full.state.score > cut.state.score); assert.ok(cut.state.score > 100); assert.equal(cut.state.streak, 1);
});

test('a hold finishes by itself if the key stays down', () => {
  const j = new Judge(song([[1, 0, 1]]), 'normal');
  j.down(0, 1); j.advance(2.01);
  assert.ok(types(j).includes('held'));
});

for (const [name, at, expected] of [['on the beat', 12.05, 'perfect'], ['a little early', 11.85, 'good'], ['a little late', 12.2, 'good']])
  test(`letting go ${name} lands the drop`, () => {
    const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
    j.advance(10.2); for (const l of all) j.down(l, 10.4);
    j.advance(at); for (const l of all) j.up(l, at);
    const drop = j.events.find(e => e.type === 'drop');
    assert.equal(drop.result, expected); assert.equal(j.state.dropsHit, 1); assert.equal(j.state.color, 1);
  });

test('three fingers are enough to hold, and one slipping off is forgiven', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of all) j.down(l, 10.3);
  j.up(3, 11); j.advance(12); j.up(0, 12); j.up(1, 12.01); j.up(2, 12.02);
  assert.equal(j.events.find(e => e.type === 'drop').result, 'perfect');
});

// Found by Codex: some keyboards only report three keys at once.
test('when only three keys register, the first one up counts as letting go', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of [0, 1, 2]) j.down(l, 10.3);
  j.advance(12.02); j.up(1, 12.02); j.up(0, 12.3); j.up(2, 12.3);
  const drop = j.events.find(e => e.type === 'drop');
  assert.equal(drop.result, 'perfect'); assert.ok(Math.abs(drop.off - .02) < 1e-9);
});

test('keys already down when the build-up starts still count', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  for (const l of all) j.down(l, 9.8);
  j.advance(10.1); assert.ok(j.state.build.held);
  j.advance(12); for (const l of all) j.up(l, 12);
  assert.equal(j.state.dropsHit, 1);
});

test('letting go far too early can be fixed by grabbing on again', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of all) j.down(l, 10.2); for (const l of all) j.up(l, 10.8);
  assert.ok(!types(j).includes('drop'));
  for (const l of all) j.down(l, 11.1); j.advance(12); for (const l of all) j.up(l, 12);
  assert.equal(j.state.dropsHit, 1);
});

test('tapping on the drop without holding through the build-up misses', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(11.9); for (const l of all) j.down(l, 11.9); for (const l of all) j.up(l, 12);
  j.advance(12.3);
  assert.equal(j.events.find(e => e.type === 'drop').result, 'miss');
});

test('holding on past the drop misses it and drains the color', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of all) j.down(l, 10.2); j.advance(12.3);
  assert.equal(j.events.find(e => e.type === 'drop').result, 'miss'); assert.equal(j.state.color, 0);
});

test('color stays low until the first drop, then a miss never takes it below 0.35', () => {
  const notes = [...row(16), ...row(20, 13)], j = new Judge(song(notes, DROP), 'normal');
  play(j, notes.slice(0, 16)); assert.ok(j.state.color > 0 && j.state.color <= .3);
  j.advance(10.1); for (const l of all) j.down(l, 10.2); j.advance(12); for (const l of all) j.up(l, 12);
  j.advance(20); assert.equal(j.state.color, .35);
});

test('every ten notes in a row raise the multiplier, up to four', () => {
  const notes = row(60, 1, .25), j = new Judge(song(notes), 'normal'), seen = {};
  for (const n of notes) { play(j, [n]); seen[j.state.streak] = j.state.mult; }
  assert.deepEqual([seen[9], seen[10], seen[19], seen[20], seen[29], seen[30], seen[60]], [1, 2, 2, 3, 3, 4, 4]);
});

test('the meter fills over 40 perfect hits and doubles points for eight seconds', () => {
  const notes = row(80, 1, .25), j = new Judge(song(notes), 'normal');
  play(j, notes.slice(0, 19)); assert.equal(j.fire(5.6), false);
  play(j, notes.slice(19, 40)); assert.ok(Math.abs(j.state.meter - 1) < 1e-6);
  const t = 10.9, before = j.state.score;
  assert.equal(j.fire(t), true); play(j, notes.slice(40, 41));
  assert.equal(j.state.score - before, 100 * 4 * 2);
  assert.ok(j.onFire(t + 7.9)); assert.ok(!j.onFire(t + 8.1));
});

test('a perfect run grades S and an empty one grades D', () => {
  const notes = row(16), good = new Judge(song(notes, DROP), 'normal'), none = new Judge(song(notes, DROP), 'normal');
  play(good, notes); good.advance(10.1); for (const l of all) good.down(l, 10.2); good.advance(12); for (const l of all) good.up(l, 12);
  none.advance(30);
  assert.equal(good.grade().letter, 'S'); assert.equal(none.grade().letter, 'D'); assert.equal(none.state.score, 0);
});

test('losing the keys by accident is not letting go', () => {       // a pause, another window, an unplugged controller
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of all) j.down(l, 10.2); j.advance(11.98); j.letGo(11.98);
  assert.ok(!types(j).includes('drop')); assert.equal(j.state.score, 0); assert.deepEqual(j.keys, [null, null, null, null, null]);
});

test('going back a few seconds gives time to take hold again', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal');
  j.advance(10.1); for (const l of all) j.down(l, 10.2); j.advance(11.98); j.letGo(11.98); j.rewind(8.98);
  j.advance(9); assert.equal(j.state.build, null);
  j.advance(10.1); for (const l of all) j.down(l, 10.3); j.advance(12); for (const l of all) j.up(l, 12);
  assert.equal(j.state.dropsHit, 1);
});

test('going back never pays for the same note twice', () => {
  const notes = row(8), j = new Judge(song(notes), 'normal'); play(j, notes.slice(0, 4)); const { score, perfect } = j.state;
  j.letGo(notes[3][0] + .1); j.rewind(0); play(j, notes.slice(0, 4)); assert.equal(j.state.perfect, perfect); assert.equal(j.state.score, score);
  assert.equal(j.state.streak, 4, 'playing along after going back broke the streak'); play(j, notes.slice(4)); assert.equal(j.state.streak, 8);
});

test('nobody is in chaos before the song starts', () => { const j = new Judge(song(row(4)), 'normal'); assert.equal(j.onFire(-2.8), false); });

test('a fret coming up does not land the drop when the guitar has to swing for it', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal'); j.advance(10.1); for (const l of all) j.press(l, 10.2); j.advance(12); j.up(0, 12, false); j.up(1, 12, false); j.up(2, 12, false);
  assert.ok(!types(j).includes('drop')); assert.equal(j.state.build.held, false); j.release(12.01); assert.ok(!types(j).includes('drop'), 'released with no grip');
});

test('swinging early keeps the grip, and swinging on the beat lands the drop', () => {
  const j = new Judge(song([[1, 0, 0]], DROP), 'normal'); j.advance(10.1); for (const l of all) j.press(l, 10.2); j.advance(11.2); j.release(11.2); assert.ok(j.state.build.held); assert.ok(!types(j).includes('slip'));
  j.advance(12); j.release(12.02); assert.deepEqual([j.state.dropsHit, j.state.dropsPerfect], [1, 1]);
});

test('exactly 220 ms early still counts, whatever the rounding', () => {
  for (const at of [12, 27.661, 64.662, 101.5]) { const d = [{ start: at - 2, t: at }], j = new Judge(song([[1, 0, 0]], d), 'normal'); j.advance(at - 1.9); for (const l of all) j.down(l, at - 1.8); j.advance(at - .22); for (const l of all) j.up(l, at - .22); assert.equal(j.state.dropsHit, 1, `drop at ${at}`); }
});

// A guitar that has to swing gets more room than a hand that lets go.
const swing = (off, { tilt = true, hold = -1.8, notes = [[1, 0, 0]] } = {}) => { const j = new Judge(song(notes, DROP), 'normal'); j.tilt = tilt; j.advance(10.1); for (const l of all) j.press(l, 12 + hold); for (let t = 10.3; t < 12 + off; t += .01) j.advance(t); j.release(12 + off); for (let t = 12 + off; t < 13.4; t += .01) j.advance(t); return j; };
test('a swing counts up to 400 ms early or late, and 410 ms is a miss', () => {
  for (const off of [-.4, -.39, -.22, 0, .22, .39, .4]) { const { state } = swing(off); assert.deepEqual([state.dropsHit, state.dropsPerfect], [1, Math.abs(off) <= .09 ? 1 : 0], `${off * 1000} ms`); }
  for (const off of [-.41, .41]) assert.equal(swing(off).state.dropsHit, 0, `${off * 1000} ms`);
});
test('letting go keeps its 220 ms', () => { for (const off of [-.22, .22]) assert.equal(swing(off, { tilt: false }).state.dropsHit, 1); for (const off of [-.23, .23]) assert.equal(swing(off, { tilt: false }).state.dropsHit, 0); });
test('a swing needs the frets down by 200 ms before the beat, letting go by 350 ms', () => {
  assert.equal(swing(.05, { hold: -.21 }).state.dropsHit, 1); assert.equal(swing(.05, { hold: -.19 }).state.dropsHit, 0); assert.equal(swing(.05, { tilt: false, hold: -.36 }).state.dropsHit, 1); assert.equal(swing(.05, { tilt: false, hold: -.34 }).state.dropsHit, 0);
});
test('notes right after a late swing can be played for full points, and skipping them costs nothing', () => {
  const notes = [[1, 0, 0], [12.574, 2, 0], [13.2, 1, 0]], run = (off, play, list = notes) => { const j = new Judge(song(list, DROP), 'normal'); j.tilt = true; j.down(0, 1); j.up(0, 1.1); j.advance(10.1); for (const l of all) j.press(l, 10.2); j.advance(12 + off - .001); j.release(12 + off); for (const l of all) j.up(l, 12 + off + .01, false); play?.(j); j.advance(13.1); j.down(1, 13.2); j.advance(14); return j; };
  const late = run(.39), played = run(.39, j => { j.down(2, 12.574); j.up(2, 12.6); }), onTime = run(0);
  assert.deepEqual([played.state.perfect, played.state.missed, played.state.streak], [3, 0, 4], 'played: it counts like any other note'); assert.deepEqual([late.state.perfect, late.state.missed, late.state.streak], [2, 0, 3], 'skipped: nothing lost'); assert.equal(late.grade().accuracy, run(.39, null, notes.filter(n => n[0] !== 12.574)).grade().accuracy, 'the grade is the same as if it had never been there');
  assert.deepEqual([onTime.state.perfect, onTime.state.missed, onTime.state.streak], [2, 1, 1], 'after a swing on the beat every note counts'); assert.ok(played.state.score > late.state.score);
  const wild = run(.39, j => { j.down(4, 12.5); j.up(4, 12.52); }); assert.equal(wild.state.streak, 3, 'a wrong press in that moment is free too'); assert.ok(!types(wild).includes('stray'));
});
test('only the notes right after a late swing are spared', () => {
  const j = new Judge(song([[12.459, 0, 0], [12.63, 1, 0], [12.66, 2, 0], [13, 3, 0]], DROP), 'normal'); j.tilt = true; j.advance(10.1); for (const l of all) j.press(l, 10.2); j.advance(12.38); j.release(12.39); for (const l of all) j.up(l, 12.4, false); j.advance(14); assert.equal(j.state.missed, 2);
});
test('a drop that lands early stays on the screen until the beat', () => {
  for (const tilt of [true, false]) { const j = new Judge(song([[1, 0, 0]], [...DROP, { start: 20, t: 22 }]), 'normal'); j.tilt = tilt; j.advance(10.1); for (const l of all) j.press(l, 10.2); j.advance(11.8); j.release(11.81); assert.ok(j.state.build.landed && j.state.build.held); assert.equal(j.showing.t, 12); for (const l of all) j.up(l, 11.85); j.advance(11.99); assert.ok(j.state.build.held, 'fingers coming off change nothing any more'); assert.equal(j.showing.t, 12); j.advance(12.001); assert.equal(j.state.build, null); assert.equal(j.showing.t, 22); }
});
