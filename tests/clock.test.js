import test from 'node:test';
import assert from 'node:assert/strict';
import { SongClock } from '../src/clock.js';

// A pretend sound card: its clock starts at 5 s and its reports wobble by up to 12 ms.
function card({ jitter = 0 } = {}) {
  let seed = 7; const wobble = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 * 2 - 1) * jitter; };
  const c = { perf: 0, context: 5, running: true, step(ms) { c.perf += ms; if (c.running) c.context += ms / 1000; }, read: () => ({ context: c.context + wobble(), performance: c.perf }) };
  return c;
}

test('song time follows the sound card', () => {
  const c = card(), clock = new SongClock(c.read);
  clock.start(7); clock.sync(c.perf);
  assert.ok(Math.abs(clock.frame(c.perf) + 2) < 1e-6, 'two seconds to go');
  for (let i = 0; i < 200; i++) { c.step(16.7); clock.sync(c.perf); }
  assert.ok(Math.abs(clock.frame(c.perf) - 1.34) < .002);
});

test('a jittery sound card does not shake the notes', () => {
  const c = card({ jitter: .012 }), clock = new SongClock(c.read);
  clock.start(5); let last = -1, worst = 0;
  for (let i = 0; i < 1500; i++) {
    c.step(16.7); clock.sync(c.perf); const t = clock.frame(c.perf);
    assert.ok(t >= last, 'time ran backwards'); last = t;
    if (i > 60) worst = Math.max(worst, Math.abs(t - (c.context - 5)));
  }
  assert.ok(worst < .005, `off by ${(worst * 1000).toFixed(1)} ms`);
});

test('a key press between frames gets its own exact time', () => {
  const c = card(), clock = new SongClock(c.read);
  clock.start(5); c.step(1000); clock.sync(c.perf); clock.frame(c.perf);
  assert.ok(Math.abs(clock.at(c.perf - 12) - .988) < 1e-6);
});

test('time stands still while paused and carries on from the same place', () => {
  const c = card(), clock = new SongClock(c.read);
  clock.start(5); c.step(2000); clock.sync(c.perf);
  clock.pause(c.perf); c.running = false; const at = clock.frame(c.perf);
  for (let i = 0; i < 50; i++) { c.step(100); clock.sync(c.perf); assert.equal(clock.frame(c.perf), at); }
  clock.resume(c.perf); c.running = true; c.step(16); clock.sync(c.perf);
  assert.ok(Math.abs(clock.frame(c.perf) - at - .016) < .002);
});

test('the timing setting shifts what counts as on the beat', () => {
  const c = card(), clock = new SongClock(c.read);
  clock.start(5); c.step(1000); clock.sync(c.perf); clock.offset = .08;
  assert.ok(Math.abs(clock.at(c.perf) - .92) < 1e-6);
});
