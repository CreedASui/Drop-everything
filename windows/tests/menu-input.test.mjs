import test from 'node:test';
import assert from 'node:assert/strict';
import { Controls, DEFAULTS } from '../../src/controls.js';
import { MenuInput } from '../menu-input.js';

// Fresh renderer and controller samples per case. Keys have only a code
// and repeat flag, just like the keyboard packets from the Windows host.
function rig() {
  const moves = [], lanes = [], events = {}, pads = [];
  globalThis.window = {};
  globalThis.addEventListener = (name, f) => { events[name] = f; };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  const menu = { page: { name: 'title', items: [{}, {}] }, at: 0 };
  const c = new Controls({ ...DEFAULTS, custom: {}, control: 'keys' }, {
    menuState: menu, menu: move => moves.push(move), playing: () => false,
    used() {}, lost() {}, down: i => lanes.push(i), up() {}, fire() {},
  });
  function key(code, repeat = false, extras = {}) {
    let prevented = false;
    events.keydown({ code, repeat, preventDefault() { prevented = true; }, ...extras });
    return prevented;
  }
  function show(down, axes = [0, 0]) {
    pads[0] = { id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes,
      buttons: Array.from({length: 17}, (_, i) => ({pressed: down.includes(i)})) };
    c.poll(performance.now());
  }
  return { c, menu, key, up: code => events.keyup({ code }), moves, lanes, show };
}

test('Tab tracks visible selection in both directions and a quick tap is never debounced', () => {
  const { key, moves } = rig();
  assert.ok(key('Tab'));
  assert.ok(key('Tab', false, { shiftKey: true }));
  key('ArrowDown'); key('ArrowDown'); key('ArrowDown', true);
  key('Enter'); key('Enter', true); key('Space', true);
  key('Backspace'); key('Escape'); key('Escape', true);
  assert.deepEqual(moves, ['down', 'up', 'down', 'down', 'ok', 'back', 'back']);
});

test('held input steps at a controlled pace and never leaks into a submenu', () => {
  const { menu } = rig(), nav = new MenuInput(menu);
  const down = t => nav.step('guitar', 'down', undefined, t);
  assert.equal(down(0), true);
  assert.equal(down(320), false);
  assert.equal(down(365), true);
  assert.equal(down(425), false);
  assert.equal(down(490), true);
  const title = menu.page;
  menu.page = { name: 'songs' };
  assert.equal(down(1000), false);
  menu.page = title; menu.revision = 2;
  assert.equal(down(1001), false);
  nav.step('guitar', null);
  assert.equal(down(1001), true);
});

test('Shift+Tab also works with native physical keys and no shiftKey flag', () => {
  const { key, up, moves } = rig();
  key('ShiftRight'); key('Tab'); up('Tab'); up('ShiftRight'); key('Tab');
  assert.deepEqual(moves, ['up', 'down']);
});

test('only continuous options can repeat, only on the original row', () => {
  const { menu } = rig(), nav = new MenuInput(menu);
  menu.page.items[1].repeat = true;
  assert.equal(nav.step('ArrowRight', 'right', false, 0), true);
  assert.equal(nav.step('ArrowRight', 'right', true, 500), false);
  menu.at = 1;
  assert.equal(nav.step('ArrowRight', 'right', true, 750), false);
  assert.equal(nav.step('ArrowRight', 'right', false, 765), true);
  assert.equal(nav.step('ArrowRight', 'right', true, 1185), true);
});

test('menu aliases stay out of keyboard testing and gameplay', () => {
  const { menu, key, moves, c, lanes } = rig();
  for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) key(code);
  menu.page.name = 'controls';
  key('KeyS'); assert.equal(c.lit[0], 'keys');
  c.on.playing = () => true;
  key('KeyD');
  assert.deepEqual(moves, ['up', 'down', 'left', 'right']);
  assert.deepEqual(lanes, [1]);
});

test('a newly visible controller can confirm on its first sample, once per tap', () => {
  const { show, moves } = rig();
  show([0]); show([0]); show([]); show([0, 9]); show([9]); show([]);
  show([1]);
  assert.deepEqual(moves, ['ok', 'ok', 'back']);
});

test('stick jitter does not count as extra presses, D-pad still wins', () => {
  const { show, moves } = rig();
  for (const y of [.62, .56, .64, .46, .68]) show([], [0, y]);
  show([14], [0, .77]);
  show([]); show([], [0, -.88]);
  assert.deepEqual(moves, ['down', 'left', 'up']);
});

test('remap consumes only its own keys, including duplicate attempts and Cancel', async () => {
  const { c, key, moves, show } = rig(), prompts = [];
  const pending = c.pick('keys', 2, (i, duplicate = false) => prompts.push([i, duplicate]));
  show([0]); show([]); // A second device must not activate a page during capture.
  key('KeyH'); key('KeyH'); key('Enter'); key('Enter', true); key('ArrowDown');
  assert.deepEqual((await pending).codes, ['KeyH', 'Enter']);
  assert.deepEqual(prompts, [[0, false], [1, false], [1, true]]);
  assert.deepEqual(moves, ['down']);
  const cancel = c.pick('keys', 2, () => {});
  key('Escape'); key('Escape', true); key('ArrowUp');
  assert.equal(await cancel, null);
  assert.deepEqual(moves, ['down', 'up']);
});

test('opening button can be rebound after release, last button cannot confirm twice', async () => {
  const { c, show, moves } = rig();
  const pending = c.pick('pad', 2, () => {});
  show([0]); show([]); show([0]); show([]); show([9]); show([9]); show([1]);
  assert.equal(c.capture, null);
  assert.deepEqual((await pending).codes, ['b0', 'b9']);
  assert.deepEqual(moves, ['back']);
});

test('song list shortcuts stay inside the picker', () => {
  const { key, moves, menu } = rig();
  assert.equal(key('Home'), false);
  menu.page = {name: 'songs', items: [{}]};
  for (const code of ['Home','PageDown','PageUp','End']) assert.equal(key(code), true);
  assert.deepEqual(moves, ['first','pageDown','pageUp','last']);
  menu.page = {name: 'controls', items: [{}]};
  assert.equal(key('End'), false);
});

test('titles sort naturally without changing the theme order or song identity', async () => {
  const {byTitle, following} = await import('../../src/genres.js');
  const input = ['TUNE 10', 'Zig', 'Écho', 'tune 2', 'Amber'].map(title => ({title}));
  const sorted = byTitle(input);
  assert.deepEqual(sorted.map(x => x.title), ['Amber','Écho','tune 2','TUNE 10','Zig']);
  assert.equal(following(sorted, '', input[3]),input[0]);
  assert.equal(input[0].title, 'TUNE 10');
  const pair = [{title:'Same',localId:'id2'},{title:'same',localId:'id1'}];
  assert.deepEqual(byTitle(pair),[pair[1],pair[0]]);
});
