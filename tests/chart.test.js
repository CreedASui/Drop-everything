import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../songs/', import.meta.url);
const songs = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir))));
const levels = ['easy', 'normal', 'hard', 'expert'];
const REST_BEFORE = 0.35, REST_AFTER = 0.25;

test('there is at least one song', () => assert.ok(songs.length > 0));

for (const song of songs) {
  for (const level of levels) {
    test(`${song.title}, ${level}: every note can be played`, () => {
      const notes = song.charts[level];
      const lastEnd = [-9, -9, -9, -9, -9];
      let before = 0;
      for (const [t, lane, hold] of notes) {
        assert.ok(t >= before, `notes out of order at ${t}`);
        assert.ok(Number.isInteger(lane) && lane >= 0 && lane <= 4, `no lane ${lane}`);
        assert.ok(t - lastEnd[lane] >= 0.12 - 1e-6, `lane ${lane} is still busy at ${t}`);
        assert.ok(hold === 0 || hold >= 0.35, `hold too short at ${t}`);
        assert.ok(t + hold < song.seconds - 0.3, `note runs past the end at ${t}`);
        lastEnd[lane] = t + hold;
        before = t;
      }
    });

    test(`${song.title}, ${level}: hands are free for every drop`, () => {
      for (const drop of song.drops)
        for (const [t, , hold] of song.charts[level])
          assert.ok(t + hold <= drop.start - REST_BEFORE + 1e-6 || t >= drop.t + REST_AFTER - 1e-6,
            `note at ${t} collides with the drop at ${drop.t}`);
    });
  }

  test(`${song.title}: levels get busier`, () => {
    const perSecond = level => song.charts[level].length / song.seconds;
    assert.ok(perSecond('easy') <= 2.2);
    assert.ok(perSecond('normal') > perSecond('easy') * 1.25);
    assert.ok(perSecond('hard') > perSecond('normal') * 1.25);
    assert.ok(perSecond('expert') > perSecond('hard') * 1.1);
  });

  test(`${song.title}: the notes match the recording`, () => {       // measured by tools/chart.py when it makes the chart
    const file = song.audio.replace('.mp3', '.json'), { report, tune, band } = JSON.parse(readFileSync(new URL('checks/' + file, dir))), sounds = [...tune, ...band].map(s => s[0]).sort((a, b) => a - b);
    for (const level of levels) { assert.equal(report[level].notes, song.charts[level].length, 'the chart changed after it was measured'); for (const [t] of song.charts[level]) assert.ok(sounds.some(s => Math.abs(s - t) <= .02), `${level}: nothing sounds at ${t}`); }
    for (const level of ['normal', 'hard', 'expert']) assert.ok(report[level].beats >= 95, `${level} covers ${report[level].beats}% of the beats`);
    assert.ok(report.hard.tune >= 85 && report.expert.tune >= 95, `hard ${report.hard.tune}%, expert ${report.expert.tune}% of the tune`); assert.ok(report.expert.long >= 75, `${report.expert.long}% of the long notes are held`);
    for (const level of levels) assert.ok(report[level].lines >= 20, `${level}: only ${report[level].lines} held lines`);
  });

  test(`${song.title}: all five lanes get used`, () => {
    for (const level of levels) { const used = [0, 0, 0, 0, 0]; for (const n of song.charts[level]) used[n[1]]++; for (const u of used) assert.ok(u > song.charts[level].length * .06, `${level}: ${used}`); }
  });

  test(`${song.title}: white notes are fast, single, and on a new fret`, () => {
    for (const level of levels) { const notes = song.charts[level]; for (let i = 0; i < notes.length; i++) if (notes[i][3]) { const [t, lane] = notes[i], before = notes.filter(n => n[0] < t).pop(), b = notes.filter(n => n[0] === before[0]); assert.ok(level === 'hard' || level === 'expert', level); assert.ok(t - before[0] <= .2 && b.length === 1 && before[1] !== lane && notes.filter(n => n[0] === t).length === 1, `white note at ${t}`); } }
  });

  test(`${song.title}: no long empty stretches`, () => {
    const notes = song.charts.normal;
    for (let i = 1; i < notes.length; i++) {
      const from = notes[i - 1][0] + notes[i - 1][2], to = notes[i][0];
      const drop = song.drops.some(d => d.t > from && d.start < to);
      assert.ok(to - from < (drop ? 5.5 : 3), `nothing to do from ${from} to ${to}`);
    }
  });

  test(`${song.title}: drops are spaced and land on a beat`, () => {
    song.drops.forEach((d, i) => {
      const build = d.t - d.start;
      assert.ok(build >= 1.2 && build <= 3, `build-up of ${build}s`);
      if (i) assert.ok(d.t - song.drops[i - 1].t >= 10);
      assert.ok(Math.min(...song.beats.map(b => Math.abs(b - d.t))) <= 0.06, `drop at ${d.t} is off the beat`);
    });
    assert.equal(song.stops.length, song.drops.length + 1, 'one world to start, then one per drop');
  });
}

// Measured in the recordings: here the band is silent or soft for a moment and comes back with a bang. That is what letting go is for, so the gate is
// right there and not a beat or a bar later.
const SLAMS = { 'sol-de-janeiro': [12.405, 40.838, 64.662, 84.126, 102.58], 'glass-cathedral': [13.56, 26.57, 41.001, 54.15, 70.815, 81.9, 98.458], 'neon-perihelion': [119.995], 'crown-of-cinders': [11.256, 120, 178.765], 'ash-circuit': [119.989],
  'furnace-saints': [79.993, 120.001, 172.217], 'the-last-portcullis': [16.11, 120.11], 'the-ninth-toll': [39.99, 120], 'the-wolves-of-may': [39.99], 'black-sail-sunrise': [40.15, 60.13] };
test('gates open exactly where the band slams back in', () => {
  for (const [name, times] of Object.entries(SLAMS)) { const song = JSON.parse(readFileSync(new URL(`../songs/${name}.json`, import.meta.url)));
    for (const t of times) { const off = Math.min(...song.drops.map(d => Math.abs(d.t - t))); assert.ok(off <= .03, `${song.title}: the band slams in at ${t}, and the nearest gate is ${off.toFixed(2)} s away`); } }
});
