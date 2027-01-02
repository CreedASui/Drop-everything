import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/mysongs/analyze.js';
import { makeSong } from '../src/mysongs/chart.js';
import { Judge } from '../src/judge.js';
import { Autoplay } from '../src/autoplay.js';
import { synth, cases, stress } from './music/fixtures.mjs';

// A small band: a low drum, a snare, a hi-hat, chords that change every bar and a tune. `bar` is a pattern over the beats of one bar.
const RATE = 24000;
function band({ bpm, seconds = 64, beats = 4, kick, snare, hat, loud = [], drift = 0, start = .3 }) {
  const out = new Float32Array(seconds * RATE); let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const add = (t, long, gain, wave) => { const from = Math.round(t * RATE); for (let i = 0; i < long * RATE && from + i < out.length; i++) if (from + i >= 0) out[from + i] += gain * wave(i / RATE); };
  const on = t => loud.some(([a, b]) => t >= a - .01 && t < b - .01) ? 1 : .45, at = [], chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [165, 208, 247]];
  for (let bar = 0, t = start; t < seconds; bar++) {
    const beat = 60 / (bpm * (1 + drift * t / seconds)); at.push(t); const chord = chords[bar % 4], g = on(t);
    for (const hz of chord) add(t, beat * beats, .05 * g, x => Math.sin(2 * Math.PI * hz * x) * Math.exp(-x * .8));
    for (const k of kick) add(t + k * beat, .22, .8 * g, x => Math.sin(2 * Math.PI * (48 * x + 5 * (1 - Math.exp(-x * 30)))) * Math.exp(-x * 16));
    for (const k of snare) add(t + k * beat, .15, .35 * g, x => noise() * Math.exp(-x * 26));
    for (const k of hat) add(t + k * beat, .04, .12 * g, x => noise() * Math.exp(-x * 90));
    for (let k = 0; k < beats * 2; k++) if ((bar * 5 + k * 3) % 4) { const hz = chord[(bar + k) % 3] * 2; add(t + k * beat / 2, beat * .45, .12 * g, x => Math.sin(2 * Math.PI * hz * x) * Math.min(1, x * 200) * Math.exp(-x * 4)); }
    t += beat * beats;
  }
  return { sound: out, bars: at };
}
const near = (list, t) => Math.min(...list.map(x => Math.abs(x - t)));
const same = (bpm, want) => [.5, 1, 2].some(k => Math.abs(bpm / (want * k) - 1) < .01);

const POP = { kick: [0, 2], snare: [1, 3], hat: [0, .5, 1, 1.5, 2, 2.5, 3, 3.5] };
for (const bpm of [84, 100, 128, 150]) test(`a band at ${bpm} beats a minute`, () => {
  const { sound, bars } = band({ bpm, ...POP, loud: [[bars2(bpm, 8), bars2(bpm, 16)], [bars2(bpm, 20), 999]] }), song = analyze(sound, RATE);
  assert.ok(same(song.bpm, bpm), `found ${song.bpm}`);
  const late = song.beats.filter(t => t > 1 && t < 60).map(t => { const beat = 60 / bpm, k = (t - .3) / (beat / 2); return Math.abs(k - Math.round(k)) * beat / 2; }); assert.ok(late.every(x => x < .03), `a beat is ${Math.max(...late).toFixed(3)} s off`);
  for (const d of song.drops) assert.ok(near(bars, d.t) < .04, `a gate at ${d.t} is not on a bar`);
});
function bars2(bpm, n) { return .3 + n * 4 * 60 / bpm; }

test('fast breakbeats count as what they are, not as three against two', () => {
  const { sound } = band({ bpm: 168, kick: [0, 2.5], snare: [1, 3], hat: [0, .5, 1, 1.5, 2, 2.5, 3, 3.5], loud: [[20, 40]] }); assert.ok(same(analyze(sound, RATE).bpm, 168));
});

test('a waltz gets bars of three beats', () => {
  const { sound, bars } = band({ bpm: 140, beats: 3, kick: [0], snare: [1, 2], hat: [0, 1, 2], loud: [[bars3(12), bars3(24)], [bars3(36), 999]] }), song = analyze(sound, RATE);
  const long = song.bars.slice(4, -4).map((t, i, a) => i ? t - a[i - 1] : 0).slice(1), usual = long.sort((a, b) => a - b)[long.length >> 1], bar = 3 * 60 / 140; assert.ok([1, 2].some(k => Math.abs(usual / (bar * k) - 1) < .03) || Math.abs(usual / bar - 4 / 3) < .03, `a bar is ${usual}`);
  for (const d of song.drops) assert.ok(near(bars, d.t) < .45, `a gate at ${d.t}`);
});
function bars3(n) { return .3 + n * 3 * 60 / 140; }

test('a band that speeds up is followed beat by beat', () => {
  const { sound, bars } = band({ bpm: 110, drift: .08, ...POP }), song = analyze(sound, RATE), off = bars.filter(t => t > 3 && t < 58).map(t => near(song.beats, t)); assert.ok(off.filter(x => x < .045).length > off.length * .9, `beats are ${off.map(x => x.toFixed(2)).join(' ')} s off`);
});

test('the gates open where the music gets loud', () => {
  const bpm = 120, { sound } = band({ bpm, ...POP, seconds: 96, loud: [[bars2(bpm, 8), bars2(bpm, 16)], [bars2(bpm, 24), bars2(bpm, 32)], [bars2(bpm, 40), 999]] }), { drops } = analyze(sound, RATE);
  for (const n of [8, 24, 40]) assert.ok(near(drops.map(d => d.t), bars2(bpm, n)) < .04, `no gate at ${bars2(bpm, n)}: ${drops.map(d => d.t)}`);
  for (const d of drops) assert.ok(d.start < d.t - 1 && d.t < 86);
});

test('silence, noise and very short files are turned down with a reason', () => {
  let seed = 3; const noise = Float32Array.from({ length: 60 * RATE }, () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1) * .3);
  assert.throws(() => analyze(new Float32Array(60 * RATE), RATE), /rhythm/); assert.throws(() => analyze(noise, RATE), /rhythm/); assert.throws(() => analyze(new Float32Array(20 * RATE), RATE), /40 seconds/);
});

test('four levels that can be played to the end without a miss', () => {
  const { sound } = band({ bpm: 120, ...POP, seconds: 90, loud: [[bars2(120, 8), bars2(120, 16)], [bars2(120, 24), 999]] }), song = makeSong({ id: 'x', title: 'X', credit: '', worlds: ['a', 'b'], flip: 'hex' }, analyze(sound, RATE)), names = ['easy', 'normal', 'hard', 'expert'], counts = names.map(k => song.charts[k].length);
  for (let i = 1; i < 4; i++) assert.ok(counts[i] > counts[i - 1], `${counts}`); assert.equal(song.stops.length, song.drops.length + 1);
  for (const level of names) {
    const notes = song.charts[level], busy = [-9, -9, -9, -9, -9]; for (const [t, lane, hold] of notes) { assert.ok(lane >= 0 && lane < 5 && t >= 0); assert.ok(t - busy[lane] >= .09, `row ${lane} is still busy at ${t}`); busy[lane] = t + hold; assert.ok(!song.drops.some(d => t + hold > d.start - .3 && t < d.t + .25), `a note at ${t} runs into a hold`); }
    const judge = new Judge(song, level), play = new Autoplay(judge); for (let t = 0; t < song.seconds; t += .004) { play.run(t); judge.advance(t); } assert.equal(judge.state.missed, 0, level); assert.equal(judge.state.dropsHit, song.drops.length, level);
  }
});

// Codex's calibration signals, where the time of every attack is known.
for (const name of [...cases, ...stress]) test(`calibration, ${name}: every note sits on a real attack, and every gate on a beat`, () => {
  const f = synth(name, RATE); if (f.bad) { assert.throws(() => analyze(f.x, f.sr), /rhythm/); return; }
  const a = analyze(f.x, f.sr), song = makeSong({ id: 'x', title: name, credit: '', worlds: ['a'], flip: 'hex' }, a), truth = f.events.map(e => e.t), found = f.beats.filter(t => t > 2 && t < a.seconds - 2).filter(t => near(a.beats, t) < .04).length;
  for (const [level, notes] of Object.entries(song.charts)) for (const [t] of notes) { assert.ok(near(truth, t) < .04, `${level}: nothing sounds at ${t}`); assert.ok(!f.breaks.some(([x, y]) => t > x + .06 && t < y - .06), `${level}: a note in the silence at ${t}`); }
  assert.ok(found > .97 * f.beats.filter(t => t > 2 && t < a.seconds - 2).length, 'beats are missing'); for (const d of a.drops) { assert.ok(near(f.beats, d.t) < .04, `a gate at ${d.t}`); assert.ok(d.t - d.start >= 1.2 && d.t - d.start <= 3); }
});
