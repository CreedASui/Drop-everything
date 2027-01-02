import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cue, countIn } from '../src/cue.js';
import { DROP_GOOD } from '../src/judge.js';

const song = JSON.parse(readFileSync(new URL('../songs/sol-de-janeiro.json', import.meta.url)));
const build = (d, held = true) => ({ start: d.start, t: d.t, held });

test('LET GO never shows before letting go would count', () => {
  for (const d of song.drops) { const count = countIn(song, d);
    for (let t = d.start; t < d.t - DROP_GOOD - .001; t += .005) for (const held of [true, false]) assert.notEqual(cue(build(d, held), t, count), 'LET GO', `${(d.t - t).toFixed(3)}s before the drop`);
    assert.equal(cue(build(d), d.t - DROP_GOOD + .001, count), 'LET GO'); assert.equal(cue(build(d), d.t + .1, count), 'LET GO'); }
});

test('a count of three lands on the beats before the drop', () => {
  for (const d of song.drops) { const count = countIn(song, d); assert.equal(count.length, 3);
    const gaps = [...count.slice(1), d.t].map((t, i) => t - count[i]); for (const g of gaps) assert.ok(g > .4 && g < .65, `gaps ${gaps}`);
    assert.deepEqual(count.map(t => cue(build(d), t + .01, count)), ['3', '2', '1']); assert.equal(cue(build(d), d.t - .1, count, 'SWING'), 'SWING'); assert.equal(cue(build(d), d.t - .1, count, 'SWING'), 'SWING'); assert.equal(cue(build(d), d.start + .05, count), 'HOLD'); }
});

test('someone who is not holding is told to hold, not counted in', () => {
  const d = song.drops[0], count = countIn(song, d); for (const t of count) assert.equal(cue(build(d, false), t + .01, count), 'HOLD');
});
test('a drop that landed early says so until the beat', () => { assert.equal(cue({ t: 10, held: true, landed: true }, 9.7, [8.5, 9, 9.5]), 'YES'); });
test('the last 1 can be read before SWING, even though a swing counts earlier', () => { const say = now => cue({ t: 10, held: true }, now, [8.6, 9.07, 9.54], 'SWING'); assert.equal(say(9.55), '1'); assert.equal(say(9.77), '1'); assert.equal(say(9.79), 'SWING'); });
test('the count follows a beginning with its own tempo, but not a beat that is missing', () => {
  const beats = Array.from({ length: 30 }, (_, i) => i * .39), slow = { bpm: 130, beats }, gate = { t: beats[20] }; countIn(slow, gate).forEach((t, i) => assert.ok(Math.abs(t - beats[17 + i]) < .002, `${t} is not on the beat at ${beats[17 + i]}`));
  const torn = { bpm: 130, beats: Array.from({ length: 30 }, (_, i) => i * 60 / 130).filter((_, i) => i !== 18) }, late = { t: 20 * 60 / 130 }; countIn(torn, late).forEach((t, i) => assert.ok(Math.abs(t - (17 + i) * 60 / 130) < .002, `${t}`));
});
