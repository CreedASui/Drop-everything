// Codex's guitar rules played against the game's real scoring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Judge } from '../src/judge.js';
import { Guitar } from '../guitar/guitar.js';

const DROP = [{ start: 10, t: 12 }], setup = (notes, drops = []) => { const judge = new Judge({ seconds: 60, drops, charts: { hard: notes } }, 'hard'), g = new Guitar(judge); return { judge, g, play: (t, frets, strum = 0, tilt = 0) => { judge.advance(g.advance(t)); g.report({ frets, strum, tilt, whammy: 0, connected: true }, t); }, wait: t => judge.advance(g.advance(t)) }; };

test('holding a fret lights the target and never plays a note', () => {
  const { judge, g, play, wait } = setup([[1, 2, 0]]); play(.95, 4); assert.deepEqual(g.held, [false, false, true, false, false]); wait(1.3);
  assert.equal(judge.state.score, 0); assert.equal(judge.state.missed, 1);
});

test('the right fret and a strum plays the note', () => { const { judge, play } = setup([[1, 2, 0]]); play(.9, 4); play(1, 4, 1); assert.equal(judge.state.perfect, 1); });

test('strumming the wrong fret breaks the streak', () => {
  const { judge, play, wait } = setup([[1, 0, 0], [1.5, 2, 0]]); play(.9, 1); play(1, 1, 1); play(1.1, 0); assert.equal(judge.state.streak, 1); play(1.45, 1); play(1.5, 1, 1); wait(1.6); assert.equal(judge.state.streak, 0);
});

test('a fast white note plays from the fret alone, and a plain one does not', () => {
  const { judge, play } = setup([[1, 0, 0], [1.14, 1, 0, 1], [1.28, 2, 0]]); assert.deepEqual(judge.notes.map(n => n.white), [false, true, false]);
  play(.9, 1); play(1, 1, 1); play(1.05, 1); play(1.14, 2); assert.equal(judge.state.perfect, 2); play(1.28, 4); assert.equal(judge.state.perfect, 2);
});

test('a long note lasts as long as its fret is held, and then pays', () => {
  const { judge, play, wait } = setup([[1, 3, 1]]); play(.9, 8); play(1, 8, 1); play(1.05, 8); wait(1.9); const before = judge.state.score; wait(2.1); assert.equal(judge.state.score - before, 120);
});

test('hold the frets and lift the neck on the beat to land the drop', () => {
  const { judge, g, play } = setup([[1, 0, 0]], DROP); play(10.2, 31); play(11, 31); assert.ok(judge.state.build.held); play(12.01, 31, 0, 1); assert.deepEqual([judge.state.dropsHit, judge.state.dropsPerfect], [1, 1]); play(12.3, 31, 0, 1); assert.equal(judge.onFire(12.4), false, 'the swing also started chaos');
});

test('letting go of the frets does not land the drop, unless the guitar cannot feel its tilt', () => {
  const a = setup([[1, 0, 0]], DROP); a.play(10.2, 31); a.play(12, 0); a.wait(12.3); assert.equal(a.judge.state.dropsHit, 0);
  const b = setup([[1, 0, 0]], DROP); b.g.canTilt = false; b.play(10.2, 31); b.play(12, 0); assert.equal(b.judge.state.dropsHit, 1);
});

test('swinging too early is forgiven', () => { const { judge, play } = setup([[1, 0, 0]], DROP); play(10.2, 31); play(11, 31, 0, 1); play(11.3, 31, 0, 0); assert.equal(judge.state.dropsHit, 0); play(12, 31, 0, 1); assert.equal(judge.state.dropsHit, 1); });

test('unplugging the guitar on the drop never lands it', () => {
  const { judge, g, play, wait } = setup([[1, 0, 0]], DROP); play(10.2, 31); wait(11.99); g.report({ connected: false }, 11.99); wait(12.3); assert.equal(judge.state.dropsHit, 0); assert.deepEqual(judge.keys, [null, null, null, null, null]);
});

test('tilting starts chaos once the meter is half full', () => {
  const { judge, play } = setup([[1, 0, 0]]); play(1, 0, 0, 1); assert.equal(judge.onFire(1.1), false); play(1.2, 0, 0, 0); judge.state.meter = .6; play(1.3, 0, 0, 1); assert.equal(judge.onFire(1.4), true);
});

test('strumming where there is nothing to play costs nothing', () => { const { judge, play, wait } = setup([[1, 0, 0], [5, 1, 0]]); play(.9, 1); play(1, 1, 1); play(1.1, 1); play(3, 1, 1); wait(3.2); assert.equal(judge.state.streak, 1); });

test('a swing just after the gate never starts chaos', () => { const { judge, g, play } = setup([[1, 0, 0]], DROP); judge.state.meter = 1; play(10.2, 31); g.report({ frets: 31, strum: 0, tilt: 1, whammy: 0, connected: true }, 12.3); assert.equal(judge.onFire(12.4), false); });
