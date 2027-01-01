import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chartOf, rowsFor } from '../src/rows.js';
import { Judge } from '../src/judge.js';

const dir = new URL('../songs/', import.meta.url), songs = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir))));

test('Easy and Normal have four rows, Hard and Expert five', () => assert.deepEqual(['easy', 'normal', 'hard', 'expert'].map(rowsFor), [4, 4, 5, 5]));

for (const song of songs) {
  for (const level of ['hard', 'expert']) test(`${song.title}, ${level}: five rows, exactly as charted`, () => assert.deepEqual(chartOf(song, level), song.charts[level]));
  for (const level of ['easy', 'normal']) {
    test(`${song.title}, ${level}: the same notes fit in four rows`, () => {
      const before = song.charts[level], after = chartOf(song, level), free = [-9, -9, -9, -9], used = [0, 0, 0, 0];
      assert.deepEqual(after.map(n => [n[0], n[2]]), before.map(n => [n[0], n[2]]), 'every note keeps its time and its length');
      for (const [t, row, hold] of after) { assert.ok(Number.isInteger(row) && row >= 0 && row <= 3, `row ${row}`); assert.ok(t - free[row] >= .12 - 1e-6, `row ${row} is still busy at ${t}`); free[row] = t + hold; used[row]++; }
      for (const u of used) assert.ok(u > after.length * .08, `rows used ${used}`);
    });
    test(`${song.title}, ${level}: the tune keeps its shape`, () => {
      const before = song.charts[level], after = chartOf(song, level); let same = 0, all = 0;
      for (let i = 1; i < before.length; i++) { const gap = before[i][0] - before[i - 1][0]; if (gap < .01 || gap > 1) continue; all++; if (Math.sign(before[i][1] - before[i - 1][1]) === Math.sign(after[i][1] - after[i - 1][1])) same++; }
      assert.ok(same / all > .9, `${Math.round(same / all * 100)}% of the steps go the same way`);
    });
  }
}

test('notes that play together stay apart', () => { const rows = chartOf({ charts: { easy: [[1, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 0]] } }, 'easy').map(n => n[1]); assert.notEqual(rows[0], rows[1]); assert.notEqual(rows[2], rows[3]); });
test('a row stays free while a long note is held in it', () => { const c = chartOf({ charts: { easy: [[1, 2, 2], [1.5, 1, 0], [2, 2, 0], [2.5, 3, 0]] } }, 'easy'); for (const n of c.slice(1)) assert.notEqual(n[1], c[0][1]); });

const judge = level => { const j = new Judge({ seconds: 60, drops: [], charts: { easy: [[1, 0, 0], [1.5, 0, 0]], hard: [[1, 0, 0], [1.5, 0, 0]] } }, level); j.advance(1); j.down(0, 1); j.up(0, 1.05); return j; };
test('the fifth key does nothing on Easy', () => { const j = judge('easy'); j.down(4, 1.3); assert.equal(j.state.streak, 1); assert.equal(j.held(), 0); });
test('and is a wrong note on Hard', () => { const j = judge('hard'); j.down(4, 1.3); assert.equal(j.state.streak, 0); });
