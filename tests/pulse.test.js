import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tapped } from '../src/pulse.js';

const made = (bpm, gates) => ({ bpm, seconds: 60, beats: Array.from({ length: Math.floor(bpm) }, (_, i) => i * 60 / bpm), drops: gates.map(i => ({ t: i * 60 / bpm })) });
test('a song at a normal tempo stays as it is', () => { const s = made(144, [20, 60]); assert.equal(tapped(s), s); });
test('a fast song keeps every second beat, and all of its gates', () => {
  const s = made(180, [20, 64, 120]), t = tapped(s); assert.equal(t.bpm, 90); assert.equal(s.bpm, 180, 'the original changed'); for (const d of s.drops) assert.ok(t.beats.includes(d.t)); for (let i = 1; i < t.beats.length; i++) assert.ok(Math.abs(t.beats[i] - t.beats[i - 1] - 2 / 3) < .001);
});
test('a gate between two beats costs one longer step, never a shorter one', () => {
  const s = made(168, [21, 64, 101]), t = tapped(s), gaps = t.beats.slice(1).map((x, i) => (x - t.beats[i]) * 168 / 60); for (const d of s.drops) assert.ok(t.beats.includes(d.t)); assert.ok(gaps.every(g => Math.abs(g - 2) < .01 || Math.abs(g - 3) < .01), gaps.map(g => g.toFixed(1)).join(' ')); assert.equal(gaps.filter(g => g > 2.5).length, 2);
  for (const d of s.drops) { const i = t.beats.indexOf(d.t); for (const k of [-3, -2, -1, 0, 1]) assert.ok(Math.abs(t.beats[i + k + 1] - t.beats[i + k] - 120 / 168) < .001, 'the beats around a gate are even'); }
});
