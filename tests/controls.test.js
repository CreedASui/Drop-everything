// Guitars that the browser can see by itself, next to the one that the Windows app passes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Controls, DEFAULTS } from '../src/controls.js';

const XBOX = 'HID-compliant game controller (STANDARD GAMEPAD Vendor: 0e6f Product: 0248)';
function setup(control = 'keys') {
  const pads = [], sent = [], listeners = {}; globalThis.addEventListener = () => { };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  globalThis.window = { chrome: { webview: { addEventListener: (_, f) => { listeners.app = f; }, postMessage: () => { } } } };
  const on = { playing: () => true, used: () => { }, down: () => { }, up: () => { }, fire: () => { }, menu: () => { }, lost: () => { }, guitar: g => sent.push(g) };
  const set = { control, keys: DEFAULTS.keys, pad: DEFAULTS.pad, custom: {} }, c = new Controls(set, on);
  const pad = (id, down = [], axes = [0, 0, 0, 0], mapping = 'standard') => ({ id, index: 0, connected: true, mapping, timestamp: 0, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: +down.includes(i) })) });
  return { c, sent, show: p => { pads.length = 0; pads.push(p); c.poll(1000); }, pad, app: data => listeners.app({ data: { type: 'guitar', frets: 0, strum: 0, tilt: 0, whammy: 0, age: 0, connected: true, ...data } }) };
}

test('an Xbox RIFFMASTER that the browser shows is a guitar, whatever is chosen in the menu', () => {
  const { c, sent, show, pad } = setup('keys'); show(pad(XBOX)); assert.equal(c.guitarHere(), true); assert.equal(c.padHere(), undefined);
  show(pad(XBOX, [0, 3, 12])); const g = sent.at(-1); assert.equal(g.frets, 1 | 4, 'green and yellow'); assert.equal(g.strum, -1); assert.equal(g.whammy, 0, 'a bar at rest is at zero');
  show(pad(XBOX, [1, 2, 4, 13])); assert.equal(sent.at(-1).frets, 2 | 8 | 16, 'red, blue and orange'); assert.equal(sent.at(-1).strum, 1);
});
test('its tilt does not come through the browser, so nobody is asked to swing it', () => { const { c, show, pad } = setup('guitar'); show(pad(XBOX)); assert.equal(c.canTilt(), false); });
test('it also works when Windows lists it without the standard layout', () => {
  const axes = v => [0, 0, 0, 0, 0, 0, 0, 0, 0, v], id = 'HID-compliant game controller (Vendor: 0e6f Product: 0248)', { sent, show, pad } = setup('guitar');
  show(pad(id, [], axes(3.29), '')); show(pad(id, [0], axes(-1), '')); assert.equal(sent.at(-1).frets, 1); assert.equal(sent.at(-1).strum, -1); show(pad(id, [0], axes(.1428), '')); assert.equal(sent.at(-1).strum, 1);
});
test('readings from the Windows app win as soon as there are any', () => {
  const { sent, show, pad, app } = setup('guitar'); app({}); show(pad(XBOX)); show(pad(XBOX, [0])); assert.equal(sent.at(-1).frets, 1, 'the app found a guitar but never got a reading, so the browser helps out');
  app({ frets: 2 }); const n = sent.length; show(pad(XBOX, [0, 4])); assert.equal(sent.length, n); assert.equal(sent.at(-1).frets, 2);
});
test('a silent app does not make a held strum bar race through the menu', () => {
  const { c, show, pad, app } = setup('guitar'), moves = []; c.on.playing = () => false; c.on.menu = m => moves.push(m); app({}); show(pad(XBOX)); for (let i = 0; i < 5; i++) show(pad(XBOX, [13])); assert.deepEqual(moves, ['down']);
});
// Some guitars act like an Xbox controller. Then the Windows app sends them, and the browser lists them as a controller too.
const TWIN = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', FRETS = [0, 1, 3, 2, 4];
function doubled() {
  const t = setup('guitar'), log = [], pads = [null, null]; t.c.on.down = l => log.push('down ' + l); t.c.on.up = l => log.push('up ' + l); t.c.on.menu = m => log.push('menu ' + m); navigator.getGamepads = () => pads;
  t.devices = how => t.c.hear({ type: 'devices', list: [{ name: 'XInput guitar', vid: '0000', pid: '0000', how }] });
  return { ...t, log, both: (frets, buttons = [], other = []) => { t.app({ frets }); pads[0] = { ...t.pad(TWIN, FRETS.filter((_, i) => frets >> i & 1).concat(buttons)), index: 0 }; if (other) pads[1] = { ...t.pad(TWIN, other), index: 1 }; else pads[1] = null; t.c.poll(1000); } };
}
test('a guitar that is also listed as a controller never plays twice', () => {
  const t = doubled(); t.devices('xinput'); t.both(0, [], null); t.both(1, [], null); t.both(3, [13], null); t.both(0, [], null); assert.deepEqual(t.log, []); assert.equal(t.c.padHere(), undefined); assert.equal(t.sent.at(-1).frets, 0);
  t.c.on.playing = () => false; t.both(0, [13], null); assert.deepEqual(t.log, [], 'the controller copy does not move the menu either');
});
test('a real controller next to such a guitar keeps working', () => {
  const t = doubled(); t.devices('xinput'); t.both(0); t.both(3); t.both(0); t.log.length = 0; t.both(4); t.both(0); assert.deepEqual(t.log, [], 'the copy was recognized by its frets'); t.both(0, [], [4]); assert.deepEqual(t.log, ['down 1']); assert.equal(t.c.padHere().index, 1);
});
test('without such a guitar, every controller plays', () => { const t = doubled(); t.devices('gameinput'); t.both(0, [], null); t.both(0, [6], null); assert.deepEqual(t.log, ['down 0']); });
// What Creed's laptop showed on January 1: Windows knows the guitar and its receiver, but nothing arrives from it.
const KNOWN_BUT_SILENT = [{ name: 'PDP RiffMaster Guitar for Xbox', vid: '0E6F', pid: '0248', how: 'gameinput', raw: true }, { name: 'Xbox RIFFMASTER receiver', vid: '0E6F', pid: '0248', how: 'usb' }];
test('the list of devices never claims readings that did not arrive', () => {
  const { c } = setup('guitar'); c.hear({ type: 'devices', gameInputReady: true, list: KNOWN_BUT_SILENT }); assert.equal(c.sees(), 'PDP RiffMaster Guitar for Xbox (0E6F:0248, gameinput, raw reports supported); Xbox RIFFMASTER receiver (0E6F:0248, usb)');
  c.hear({ type: 'devices', gameInputReady: true, list: [{ ...KNOWN_BUT_SILENT[0], raw: false }] }); assert.match(c.sees(), /raw reports not advertised/); assert.doesNotMatch(c.sees(), /readings/);
});
test('it knows the difference between no receiver, a silent guitar and a playing one', () => {
  const { c, app } = setup('guitar'); assert.equal(c.guitarIs(), 'missing'); c.hear({ type: 'devices', gameInputReady: true, list: [] }); assert.equal(c.guitarIs(), 'missing');
  c.hear({ type: 'devices', gameInputReady: true, list: KNOWN_BUT_SILENT }); assert.equal(c.guitarIs(), 'silent'); c.hear({ type: 'devices', gameInputReady: true, list: [{ name: 'Xbox Wireless Controller', vid: '045E', pid: '02EA', how: 'gameinput', raw: true }] }); assert.equal(c.guitarIs(), 'missing', 'another controller is not a guitar');
  c.hear({ type: 'devices', gameInputReady: true, list: KNOWN_BUT_SILENT }); app({ frets: 1 }); assert.equal(c.guitarIs(), 'here');
});
test('the app says when it cannot feel the tilt, and the game follows at once', () => {
  const { c, app } = setup('guitar'); let told = 0; c.on.used = () => told++; app({}); assert.equal(c.canTilt(), true, 'the usual way of reading has tilt'); assert.equal(told, 1); app({ frets: 1 }); assert.equal(told, 1, 'nothing new');
  app({ frets: 0, canTilt: false }); assert.equal(c.canTilt(), false); assert.equal(told, 2); app({ frets: 2, canTilt: false }); assert.equal(told, 2); app({ frets: 0 }); assert.equal(c.canTilt(), true); assert.equal(told, 3);
});
test('without tilt, chaos has a button, and the game names it', () => {
  const { c, app, show, pad } = setup('guitar'), fired = []; c.on.fire = t => fired.push(t); app({}); assert.equal(c.fireName('guitar'), 'Tilt the guitar'); app({ canTilt: false }); assert.equal(c.fireName('guitar'), 'View'); app({ canTilt: false, select: true }); assert.equal(fired.length, 1);
  app({ connected: false }); show(pad('PDP Riffmaster (Vendor: 0e6f Product: 0249)', [], [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.29], '')); assert.equal(c.fireName('guitar'), 'Share');
});
// The Controls page lets people try every fret and button. There, what belongs to a lane only lights up.
test('on the page for trying the guitar, frets only light up', () => {
  const { c, app } = setup('guitar'), moves = []; c.on.playing = () => false; c.on.menu = m => moves.push(m); app({}); c.trying = 'guitar';
  for (const fret of [1, 2, 4, 8, 16]) { app({ frets: fret }); assert.equal(c.lit.findIndex(x => x === 'guitar'), Math.log2(fret)); app({}); } assert.deepEqual(moves, []); assert.deepEqual(c.okName('guitar'), ['Menu', 'View']);
  app({ strum: 1 }); app({}); app({ strum: -1 }); app({}); app({ right: true }); app({}); assert.deepEqual(moves, ['down', 'up', 'right']); moves.length = 0; app({ start: true }); app({}); app({ select: true }); app({}); assert.deepEqual(moves, ['start', 'back']);
  moves.length = 0; c.trying = null; app({ frets: 1 }); app({}); app({ frets: 2 }); assert.deepEqual(moves, ['ok', 'back'], 'everywhere else green chooses and red goes back'); assert.deepEqual(c.okName('guitar'), ['Green', 'Red']);
});
test('on the page for trying the controller, its lane buttons only light up', () => {
  const { c, show, pad } = setup('pad'), id = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', moves = []; c.on.playing = () => false; c.on.menu = m => moves.push(m); show(pad(id)); c.trying = 'pad'; show(pad(id, [0])); assert.equal(c.lit[4], 'pad'); show(pad(id)); assert.deepEqual(moves, []); assert.deepEqual(c.okName('pad'), ['Menu', 'B']);
  show(pad(id, [9])); show(pad(id)); show(pad(id, [1])); show(pad(id)); assert.deepEqual(moves, ['start', 'back']); moves.length = 0; c.trying = null; show(pad(id, [0])); assert.deepEqual(moves, ['ok']);
});
test('the numbers behind the guitar test are kept for the page', () => { const { c } = setup('guitar'); assert.equal(c.stats, null); c.hear({ type: 'guitar-diagnostics', focused: true, main: { samples: 3 } }); assert.equal(c.stats.main.samples, 3); });
test('an Xbox 360 guitar still bends with its bar and feels its tilt', () => {
  const id = 'Xbox 360 Guitar (XInput STANDARD GAMEPAD)', { c, sent, show, pad } = setup('guitar'); show(pad(id, [], [0, 0, -1, 0])); assert.equal(c.canTilt(), true); show(pad(id, [0], [0, 0, 1, -1])); assert.equal(sent.at(-1).whammy, 1); assert.equal(sent.at(-1).tilt, 1); assert.equal(c.whammy, 1);
  show(pad(id, [0, 1], [0, 0, -1, 0])); assert.equal(c.whammy, 0);
});

test('only the chosen device decides who holds the keyboard, never the one that was used last', () => {
  const { c, app } = setup('guitar'); assert.equal(c.forGuitar(), true); app({ frets: 1 }); app({}); assert.equal(c.using, 'guitar');
  c.set.control = 'pad'; c.trying = 'pad'; assert.equal(c.forGuitar(), false, 'on the controller page'); c.trying = null; assert.equal(c.forGuitar(), false, 'and after leaving it'); c.set.control = 'keys'; assert.equal(c.forGuitar(), false); c.trying = 'guitar'; assert.equal(c.forGuitar(), true);
});
