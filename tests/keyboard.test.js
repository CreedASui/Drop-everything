// Who has the keyboard: the page, or the Windows app around it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Keyboard } from '../src/keyboard.js';

function setup() {
  let tell; const sent = [], keys = [], gone = [], app = { addEventListener: (_, f) => { tell = f; }, postMessage: m => sent.push(m) };
  const k = new Keyboard(app, { press: (...a) => keys.push(a), away: () => gone.push(1) }); return { k, sent, keys, gone, app: data => tell({ data }) };
}
test('the page asks once for every change, in the exact words the app compares', () => {
  const { k, sent } = setup(); k.want(true); k.want(true); k.want(false); assert.deepEqual(sent.map(m => JSON.stringify(m)), ['{"type":"keyboard","hold":true}', '{"type":"keyboard","hold":false}']);
});
test('losing the keyboard to the app is not losing the player', () => {
  const { k, app } = setup(); assert.equal(k.lost(), true, 'an app that never spoke about it cannot hold the keyboard');
  app({ type: 'keyboard', hold: false, active: true }); assert.equal(k.lost(), true, 'nobody asked the app to take it');
  k.want(true); assert.equal(k.lost(), false, 'the page may notice before the app has answered'); app({ type: 'keyboard', hold: true, active: true }); assert.equal(k.lost(), false);
  app({ type: 'keyboard', hold: true, active: false }); assert.equal(k.lost(), true, 'now another window is in front');
});
test('the app says when another window comes to the front, once', () => {
  const { k, app, gone } = setup(); k.want(true); app({ type: 'keyboard', hold: true, active: true }); assert.equal(gone.length, 0); app({ type: 'keyboard', hold: true, active: false }); app({ type: 'keyboard', hold: true, active: false }); assert.equal(gone.length, 1);
  app({ type: 'keyboard', hold: true, active: true }); app({ type: 'keyboard', hold: true, active: false }); assert.equal(gone.length, 2);
});
test('keys that the app passes on arrive as keys', () => {
  const { app, keys } = setup(); app({ type: 'key', code: 'KeyD', down: true, repeat: false }); app({ type: 'key', code: 'KeyD', down: true, repeat: true }); app({ type: 'key', code: 'KeyD', down: false, repeat: false }); app({ type: 'key', down: true });
  assert.deepEqual(keys, [['keydown', 'KeyD', false], ['keydown', 'KeyD', true], ['keyup', 'KeyD', false]]);
});
test('without the Windows app nothing happens', () => { const k = new Keyboard(undefined, { press: () => { }, away: () => { } }); k.want(true); assert.equal(k.lost(), true); });
