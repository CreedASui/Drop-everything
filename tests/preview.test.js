// The taste of a song that plays while it's highlighted in the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { previews, taste } from '../src/preview.js';

const tick = ms => new Promise(r => setTimeout(r, ms));
function setup() { const log = []; const p = previews(song => ({ show() { log.push('play ' + song); }, hide() { log.push('stop ' + song); }, dispose() { log.push('drop ' + song); } }), on => log.push(on ? 'quiet' : 'menu music'), 30); return { p, log }; }

test('a song starts only after it has been highlighted for a moment', async () => {
  const { p, log } = setup(); p.want('a'); p.want('b'); p.want('b'); await tick(10); assert.deepEqual(log, []); await tick(40); assert.deepEqual(log, ['quiet', 'play b'], 'the one that was only passed stays silent');
});
test('moving on fades one song before the next, and leaving brings the menu music back', async () => {
  const { p, log } = setup(); p.want('a'); await tick(45); p.want('b'); await tick(45); p.want(null); assert.deepEqual(log, ['quiet', 'play a', 'stop a', 'quiet', 'play b', 'stop b', 'menu music']); await tick(450); assert.deepEqual(log.slice(-2), ['drop a', 'drop b']);
});
test('leaving before anything played changes nothing', async () => { const { p, log } = setup(); p.want('a'); p.want(null); await tick(45); assert.deepEqual(log, []); });
test('the taste starts on a drop and lasts a whole number of beats', () => {
  const beats = Array.from({ length: 200 }, (_, i) => i * .5), song = { beats, seconds: 100, drops: [{ t: 10.02 }, { t: 30.01 }, { t: 60 }] }, t = taste(song); assert.equal(t.offset, 30); assert.equal(t.beats, 32); assert.equal(t.seconds, 16);
  const short = taste({ beats: beats.slice(0, 70), seconds: 35, drops: [{ t: 30 }] }); assert.ok(short.offset + short.seconds <= 35, 'it runs past the end'); assert.equal(short.seconds, short.beats * .5);
});
