import test from 'node:test';
import assert from 'node:assert/strict';
import { samplePath, makePath, pointAt, COUNT, STEP, BEHIND } from '../src/path.js';

const wild = d => [.02 * Math.sin(d * .03), .03 * Math.cos(d * .021), .04];
const v = (p, row, i) => Array.from(p.data.subarray((row * COUNT + i) * 4, (row * COUNT + i) * 4 + 3));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('the hit line always sits at the origin, facing ahead', () => {
  const p = makePath();
  for (const d of [0, 55, 812.3]) {
    samplePath(wild, d, p);
    const close = (a, b) => a.forEach((x, k) => assert.ok(Math.abs(x - b[k]) < 1e-6, `${a} is not ${b}`));
    close(v(p, 0, BEHIND), [0, 0, 0]); close(v(p, 1, BEHIND), [1, 0, 0]); close(v(p, 2, BEHIND), [0, 1, 0]);
  }
});

test('the road never stretches or tears', () => {
  const p = makePath(); samplePath(wild, 300, p);
  for (let i = 1; i < COUNT; i++) {
    const a = v(p, 0, i - 1), b = v(p, 0, i), gap = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    assert.ok(Math.abs(gap - STEP) < STEP * .01, `gap of ${gap} at ${i}`);
    const r = v(p, 1, i), u = v(p, 2, i);
    assert.ok(Math.abs(dot(r, r) - 1) < 1e-4 && Math.abs(dot(u, u) - 1) < 1e-4 && Math.abs(dot(r, u)) < 1e-4, `bent frame at ${i}`);
  }
});

test('a straight road runs straight ahead', () => {
  const p = makePath(); samplePath(() => [0, 0, 0], 0, p);
  const q = pointAt(p, 1.5, 2, 101);
  assert.ok(Math.abs(q[0] - 1.5) < 1e-4 && Math.abs(q[1] - 2) < 1e-4 && Math.abs(q[2] + 101) < 1e-3, `got ${q}`);
});

test('a climb goes up and a right turn goes right', () => {
  const p = makePath();
  samplePath(() => [0, .01, 0], 0, p); assert.ok(pointAt(p, 0, 0, 60)[1] > 5);
  samplePath(() => [.01, 0, 0], 0, p); assert.ok(pointAt(p, 0, 0, 60)[0] > 5);
});
