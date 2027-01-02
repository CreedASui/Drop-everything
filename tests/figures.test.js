import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NAMES, figure, shows, parts, wind } from '../src/figures.js';
import { makePath, samplePath, COUNT, STEP, BEHIND, SIGHT } from '../src/path.js';

const at = (list, i) => [0, 1, 2].map(c => list[i * 3 + c]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), row = (p, n, i) => [0, 1, 2].map(k => p.data[(n * COUNT + i) * 4 + k]);

for (const name of NAMES) test(`${name}: begins as a flat, straight road and never breaks`, () => {
  const s = figure(name); assert.ok(s.long > 200 && s.long < (COUNT - BEHIND) * STEP - 52, `${s.long} long`); assert.ok(apart(at(s.place, 0), [0, 0, 0]) < .01); assert.ok(at(s.up, 0)[1] > .999); assert.ok(at(s.right, 0)[0] > .99); const first = at(s.place, 2); assert.ok(first[2] > 3.9 && Math.abs(first[0]) < .5 && Math.abs(first[1]) < .5, `it starts towards ${first}`);
  for (let i = 1; i < s.n; i++) { const d = apart(at(s.place, i), at(s.place, i - 1)); assert.ok(Math.abs(d - STEP) < .16, `a step of ${d} at ${i * STEP}`); assert.ok(dot(at(s.up, i), at(s.up, i - 1)) > .8, `it twists too sharply at ${i * STEP}`); assert.ok(Math.abs(dot(at(s.up, i), at(s.right, i))) < 1e-3); assert.ok(at(s.place, i)[1] > -1.5, `under the road at ${i * STEP}`); assert.ok(at(s.place, i)[2] > -4, `it comes back at the player at ${i * STEP}`); }
});

test('only the far part of the road winds up, and without a kink', () => {
  for (const name of NAMES) {
    const flat = makePath(), p = makePath(), bend = d => [.004 * Math.sin(d / 70), .002 * Math.cos(d / 50), 0], first = BEHIND + 20; samplePath(bend, 300, flat, undefined, SIGHT); samplePath(bend, 300, p, undefined, SIGHT);
    const end = wind(p, first, [{ shape: figure(name), k: 1 }], 2.3); assert.ok(Math.abs(end - 40 - figure(name).long) < 1);
    for (let i = 0; i < first; i++) for (let n = 0; n < 3; n++) assert.deepEqual(row(p, n, i), row(flat, n, i), 'the near part moved');
    let was = null; for (let i = first - 2; i < first + figure(name).n - 2; i++) { const a = row(p, 0, i), b = row(p, 0, i + 1), t = b.map((x, k) => (x - a[k]) / apart(a, b)); assert.ok(apart(a, b) > 1.2 && apart(a, b) < 2.9, `${name}: a step of ${apart(a, b)} at ${i}`); if (was) assert.ok(dot(t, was) > .74, `${name}: a kink at ${(i - BEHIND) * STEP}`); was = t; }
  }
});

test('halfway up, and while one shape turns into another, the board is still whole', () => {
  for (const [a, b] of [['loop', null], ['galaxy', null], ['twister', 'clef'], ['spring', 'drill'], ['tower', 'heart']]) for (const k of [.1, .35, .5, .65, .9]) {
    const p = makePath(); samplePath(() => [0, 0, 0], 0, p, undefined, SIGHT); wind(p, 40, b ? [{ shape: figure(a), k }, { shape: figure(b), k: 1 - k }] : [{ shape: figure(a), k }], 0);
    for (let i = 41; i < 200; i++) { const R = row(p, 1, i), U = row(p, 2, i), C = row(p, 0, i); for (const v of [...R, ...U, ...C]) assert.ok(Number.isFinite(v)); assert.ok(Math.abs(Math.hypot(...R) / Math.hypot(...U) - 1) < 1e-3, 'the frame is skewed'); assert.ok(Math.abs(dot(R, U)) < .01 * dot(R, R)); assert.ok(Math.hypot(...R) > .9); }
  }
});

test('a board that only rolls takes its shape along', () => {
  const p = makePath(); samplePath(() => [0, 0, 0], 0, p, undefined, SIGHT); const q = makePath(), c = Math.cos(1), s = Math.sin(1); samplePath(() => [0, 0, 0], 0, q, [[c, s, 0], [-s, c, 0], [0, 0, -1], [0, 0, 0]], SIGHT); wind(p, 40, [{ shape: figure('tower'), k: 1 }]); wind(q, 40, [{ shape: figure('tower'), k: 1 }]);
  for (let i = 45; i < 250; i += 9) { const [x, y, z] = row(p, 0, i), b = row(q, 0, i); assert.ok(apart([x * c - y * s, x * s + y * c, z], b) < .02); }
});

const songs = readdirSync(new URL('../songs/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL('../songs/' + f, import.meta.url))));
test('every song winds its road in most of its worlds, on the bars, and never during a hold', () => {
  for (const song of songs) {
    const list = shows(song); assert.ok(list.length >= song.stops.length - 2, `${song.title}: only ${list.length}`); for (const [i, s] of list.entries()) { assert.ok(NAMES.includes(s.name)); assert.ok(song.bars.includes(s.from) && song.bars.includes(s.to)); assert.ok(s.from >= song.stops[s.stop].t + 2); if (i) assert.ok(s.from >= list[i - 1].to); if (i && s.from === list[i - 1].to) assert.notEqual(s.name, list[i - 1].name); }
    for (const d of song.drops) for (let t = d.start + .02; t < d.t + 1.5; t += .05) assert.equal(parts(list, t).length, 0, `${song.title}: wound up at the gate at ${d.t}`);
    for (let t = 0, was = 0; t < song.seconds; t += 1 / 60) { const now = parts(list, t), k = now.reduce((a, p) => a + p.k, 0); assert.ok(k <= 1 + 1e-9 && now.length < 3); assert.ok(Math.abs(k - was) < .06, `${song.title}: a jump at ${t}`); was = k; }
  }
});
test('a world can name its own shapes, one list for every visit, or want none', () => {
  const song = songs.find(s => s.title === 'Sol de Janeiro'), one = shows(song, () => ['heart']); assert.ok(one.every(s => s.name === 'heart')); assert.equal(shows(song, () => []).length, 0); const per = shows(song, (w, n) => w === 'city' ? [['loop'], ['tower', 'star'], ['clef']][n] : null).filter(s => song.stops[s.stop].world === 'city').map(s => s.name); assert.ok(per.every(n => ['loop', 'tower', 'star', 'clef'].includes(n)));
});
