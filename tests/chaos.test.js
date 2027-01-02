// Chaos: how long it lasts, what it earns, how things float and fall, and which things take part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Judge } from '../src/judge.js';
import { PULL, LANDED, REST, MOTION, fall, nature, gravity, loosen } from '../src/loose.js';
import { WORLDS } from '../src/worlds/index.js';
import { tapped } from '../src/pulse.js';

const song = (notes, drops = []) => ({ seconds: 60, drops, charts: { hard: notes } });
const row = (n, from = 1, gap = .1) => Array.from({ length: n }, (_, i) => [+(from + i * gap).toFixed(3), i % 5, 0]);
const play = (judge, notes) => { for (const [t, lane] of notes) { judge.advance(t); judge.down(lane, t); judge.up(lane, t + .05); } };
const begin = (judge, t, meter = 1) => { judge.state.meter = meter; assert.ok(judge.fire(t)); };
const types = judge => judge.events.map(e => e.type);

// ---------------------------------------------------------------- the rule

test('every ten notes in a row during chaos add a second, four at most', () => {
  const notes = row(90), j = new Judge(song(notes), 'hard'); begin(j, .95);
  play(j, notes.slice(0, 9)); assert.equal(j.fireUntil, 8.95, 'nine notes add nothing'); play(j, notes.slice(9, 10)); assert.ok(Math.abs(j.fireUntil - 9.95) < 1e-9, 'the tenth does');
  play(j, notes.slice(10, 40)); assert.ok(Math.abs(j.fireUntil - 12.95) < 1e-9); play(j, notes.slice(40)); assert.ok(Math.abs(j.fireUntil - 12.95) < 1e-9, 'never more than four'); assert.equal(types(j).filter(t => t === 'more').length, 4);
});

test('a miss starts the count again, and notes from before chaos do not count', () => {
  const notes = row(40, 1, .2), j = new Judge(song(notes), 'hard'), more = () => types(j).filter(t => t === 'more').length; play(j, notes.slice(0, 9)); begin(j, 2.7); play(j, notes.slice(9, 18)); assert.equal(more(), 0, 'only nine of them were in chaos');
  play(j, notes.slice(19, 28)); assert.equal(more(), 0, 'the one that was left out broke the row'); play(j, notes.slice(28, 30)); assert.equal(more(), 1); assert.ok(Math.abs(j.fireUntil - 11.7) < 1e-9);
});

test('chaos says when it is over and what it earned, and nothing counts twice', () => {
  const notes = [[1, 0, 0], [1.5, 1, 0], [6, 2, 0]], j = new Judge(song(notes), 'hard'), plain = new Judge(song(notes), 'hard'); play(plain, notes); begin(j, .5, .5); play(j, notes.slice(0, 2)); assert.ok(!types(j).includes('over'));
  play(j, notes.slice(2)); const over = j.events.find(e => e.type === 'over'); assert.ok(over && over.at === 4.5, 'half a meter lasts four seconds'); assert.equal(over.points, j.state.score - plain.state.score, 'exactly what the player would not have had without it'); j.advance(9); assert.equal(types(j).filter(t => t === 'over').length, 1);
});

test('a note that is judged late cannot bring chaos back after its end', () => {
  const notes = row(12, 4.1, .04), j = new Judge(song(notes), 'hard'); begin(j, .5, .5); j.advance(4.6); assert.ok(types(j).includes('over')); for (const [t, lane] of notes.slice(0, 10)) { j.down(lane, t); j.up(lane, t); } assert.equal(j.fireUntil, 4.5);
});

// ---------------------------------------------------------------- how things float and fall

// The graphics card's own text, run as JavaScript.
const js = text => text.replace(/float (\w+)\(([^)]*)\)\{/g, (_, name, list) => `function ${name}(${list.replace(/float /g, '')}){`).replace(/\b(?:float|int) /g, 'let ').replace(/\b(sqrt|exp|max)\(/g, 'Math.$1(');
const card = new Function(`${js(MOTION)};return{slow_,keeps_,lifted_,fall_};`)(), lifted = card.lifted_, near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} and ${b}`);
const SIZES = [.5, 1, 2, 4, 8, 16, 40], HIGH = s => nature(s).high, slow = s => card.slow_(nature(s).weight), keeps = s => card.keeps_(nature(s).weight);

test('the graphics card falls exactly like the rest of the game', () => { for (const h of [.5, 2, 6.5]) for (const e of [.2, .5]) for (let t = 0; t < 1.6; t += .013) near(card.fall_(h, t, e), fall(h, t, e), 1e-9, `${h} high after ${t} s`); });

test('what comes down falls like everything falls, and lands within half a second', () => {
  for (const size of SIZES) { const h = HIGH(size), T = Math.sqrt(2 * h / PULL); assert.ok(T <= .5 && T > .25, `${size}: ${T}`); for (let t = 0; t < T; t += .02) near(fall(h, t, keeps(size)), h - PULL * t * t / 2, 1e-9, 'free fall'); near(fall(h, T, keeps(size)), 0, 1e-6, 'on the ground'); }
});

test('it bounces twice, lower each time, never sinks in, and then lies still', () => {
  for (const size of SIZES) {
    const h = HIGH(size), e = keeps(size), tops = []; let was = h, up = false; for (let t = 0; t < 3; t += .001) { const y = fall(h, t, e); assert.ok(y >= -1e-9, 'below the ground'); assert.ok(Math.abs(y - was) < .06, 'a jump'); if (up && y < was) tops.push(was); up = y > was; was = y; }
    assert.equal(tops.length, 2); assert.ok(tops[0] < h * .36 && tops[1] < tops[0] * .36, tops.join()); near(tops[0], h * e * e, .01, 'the first bounce'); assert.equal(fall(h, REST, e), 0);
  }
});

test('heavy things rise slower, stay lower and bounce less', () => {
  for (let i = 1; i < SIZES.length; i++) { const [x, y] = SIZES.slice(i - 1), a = nature(x), b = nature(y); assert.ok(slow(y) > slow(x) && b.high < a.high && keeps(y) < keeps(x) && b.turn <= a.turn, y + ''); for (const t of [.3, 1, 2]) assert.ok(lifted(t, slow(y)) * b.high < lifted(t, slow(x)) * a.high); }
  near(lifted(0, .4), 0, 1e-9, 'it starts on the ground'); assert.ok(lifted(.02, .4) < .002, 'and slowly'); assert.ok(lifted(4, slow(40)) > .9, 'even a tower is up before the shortest chaos ends'); assert.equal(lifted(-1, .4), 0);
});

test('gravity goes and comes back with chaos, and a second chaos waits until everything lies still', () => {
  assert.deepEqual(gravity(null, 5), [0, 0, 0]); const c = { from: 10, until: 14, last: null }; assert.equal(gravity(c, 9)[0], 0); assert.deepEqual(gravity(c, 12), [1, 2, -2]); assert.deepEqual(gravity(c, 14.5), [1, 4.5, .5]); assert.equal(gravity(c, 14 + REST + .01)[0], 0);
  const next = { from: 14.2, until: 18.2, last: c }; assert.deepEqual(gravity(next, 14.5), [1, 4.5, .5], 'still falling'); near(gravity(next, 16)[1], 16 - 14 - REST, 1e-9, 'then up again'); near(gravity(next, 19)[2], .8, 1e-9, 'and down when the second one ends'); assert.ok(LANDED > .3 && LANDED < .5);
});

// ---------------------------------------------------------------- who takes part, in every world of the game

const songs = readdirSync(new URL('../songs/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => tapped(JSON.parse(readFileSync(new URL('../songs/' + f, import.meta.url)))));
test('in every world things float, and nothing over the road ever does', () => {
  for (const s of songs) for (const name of new Set(s.stops.map(x => x.world))) {
    const w = WORLDS[name].make(s); loosen(w); let up = 0, kinds = 0;
    for (const m of w.scene.children) {
      const g = m.geometry, D = g.attributes.iD?.array, E = g.attributes.iE?.array, A = g.attributes.iA?.array; if (!E) continue; g.computeBoundingBox(); const b = g.boundingBox; let some = false;
      for (let i = 0; i < E.length; i += 4) {
        if (!E[i]) continue; some = true; up++; const B = g.attributes.iB.array, yaw = A[i + 3], c = Math.abs(Math.cos(yaw)), k = Math.abs(Math.sin(yaw)); assert.ok([...D.slice(i, i + 4), ...E.slice(i, i + 4)].every(Number.isFinite), `${name}: not a number`); assert.ok(Math.abs(E[i]) <= PULL / 8 + 1e-6, `${name}: too high to land in time`);
        if (m.material.transparent) continue; const wide = (b.max.x - b.min.x) / 2 * Math.abs(B[i]) * c + (b.max.z - b.min.z) / 2 * Math.abs(B[i + 2]) * k, x = A[i] + Math.cos(yaw) * (b.max.x + b.min.x) / 2 * B[i] + Math.sin(yaw) * (b.max.z + b.min.z) / 2 * B[i + 2]; assert.ok(Math.abs(x) - wide > 4.5, `${name}: something ${wide * 2} wide at ${x} floats over the road`);
      }
      kinds += some;
    }
    assert.ok(kinds >= 3 && up >= 20, `${name}: only ${up} things of ${kinds} kinds float`);
  }
});
