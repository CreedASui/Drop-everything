// Keyboard, controllers and guitars. Everything the player touches comes through here and leaves as either
// play (a lane goes down or up, a guitar report, chaos) or menu moves (up, down, left, right, ok, back).
import { LANES } from './lanes.js';
import { MenuInput } from '../windows/menu-input.js';

export const DEFAULTS = {
  keys: { lanes: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK'], fire: 'Space' },
  pad: { lanes: ['b6', 'b4', 'b5', 'b7', 'b0'], fire: 'b3' },                                          // left trigger, left and right shoulder, right trigger, bottom face button
  guitar: { lanes: ['b0', 'b1', 'b3', 'b2', 'b4'], up: 'b12', down: 'b13', fire: 'b8', tilt: 'a3-' },     // how guitars that act like an Xbox 360 controller report themselves
};
// Guitars that report themselves in their own way. The PlayStation RIFFMASTER (PS5 and PS4 mode) looks like a PlayStation
// controller whose D-pad is the strum bar. Windows doesn't pass its tilt on, so its Share button starts chaos.
const HAT = { up: 'a9=-1.00', down: 'a9=0.14', left: 'a9=0.71', right: 'a9=-0.43' }, PS = { lanes: ['b1', 'b2', 'b3', 'b0', 'b4'], ...HAT, fire: 'b8', start: 'b9' };
// Most computers only show the Xbox RIFFMASTER to our own app. Where the browser sees it too, its frets are the face buttons.
// Its tilt doesn't come through there. The second layout is for when Windows lists it without the standard one.
const XB = { lanes: DEFAULTS.guitar.lanes, up: 'b12', down: 'b13', fire: 'b8' }, XB_RAW = { lanes: DEFAULTS.guitar.lanes, ...HAT, fire: 'b6', start: 'b7' };
const KNOWN = [[/0e6f\W.*(0249|024a)|0e6f(0249|024a)/i, () => PS], [/0e6f\W.*0248|0e6f0248/i, pad => pad.mapping === 'standard' ? XB : XB_RAW]];
const MENU = { up: 'b12', down: 'b13', left: 'b14', right: 'b15', ok: 'b0', back: 'b1', start: 'b9' };

// One control on a controller, written as text so it can be saved: "b4" is button 4, "a3-" is axis 3 pushed
// to its low end, and "a9=-1.00" is a D-pad that reports a fixed number for each direction.
export function reads(pad, code, limit = .4) {
  if (!code) return false; const n = parseInt(code.slice(1));
  if (code[0] === 'b') { const b = pad.buttons[n]; return !!b && (b.pressed || b.value > limit); }
  const v = pad.axes[n]; if (v === undefined) return false; const mark = code.replace(/^a\d+/, '');
  return mark[0] === '=' ? Math.abs(v - +mark.slice(1)) < .1 : mark === '-' ? v < -.55 : v > .55;
}
// Which control changed since `rest`? Used when the player picks their own buttons.
export function moved(pad, rest) {
  for (let i = 0; i < pad.buttons.length; i++) if (reads(pad, 'b' + i) && !rest.buttons[i]) return 'b' + i;
  for (let i = 0; i < pad.axes.length; i++) { const v = pad.axes[i], r = rest.axes[i]; if (Math.abs(v - r) > .5) return Math.abs(r) > 1.01 ? `a${i}=${v.toFixed(2)}` : `a${i}${v > r ? '+' : '-'}`; }
  return null;
}
export const snapshot = pad => ({ buttons: pad.buttons.map((_, i) => reads(pad, 'b' + i)), axes: [...pad.axes] });

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'Up', 'Down', 'Left', 'Right'], SONY = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'];
export const isSony = id => /054c|dualsense|dualshock|playstation|wireless controller/i.test(id || '');
export const nameOf = (code, id, standard = true) => !code ? '' : code[0] === 'b' ? standard ? (isSony(id) ? SONY : XBOX)[+code.slice(1)] ?? 'Button ' + (+code.slice(1) + 1) : 'Button ' + (+code.slice(1) + 1) : 'Axis ' + (parseInt(code.slice(1)) + 1);
const WORDS = { Space: 'Space', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', Enter: 'Enter', Tab: 'Tab', IntlBackslash: '<' };
export const keyName = (code, map) => WORDS[code] ?? (map?.get(code)?.toUpperCase() || code.replace(/^(Key|Digit|Numpad)/, ''));

export class Controls {
  // on: { down, up, fire, guitar, menu, lost, used, playing, busy }
  constructor(set, on) {
    Object.assign(this, { set, on }); this.holders = Array.from({ length: LANES }, () => new Set()); this.pads = new Map(); this.nav = new MenuInput(on.menuState); this.host = null; this.capture = null; this.lit = new Array(LANES).fill(false); this.using = set.control; this.whammy = 0; this.devices = null; this.twins = new Set(); this.trying = null; this.stats = null;
    navigator.keyboard?.getLayoutMap?.().then(m => { this.layout = m; }).catch(() => { });

    addEventListener('keydown', e => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return;
      if (this.capture) {
        e.preventDefault();
        if (!e.repeat && e.code === 'Escape') this.cancel();
        else if (!e.repeat && this.capture.kind === 'keys' && e.code) this.capture.take(e.code);
        return;
      }
      if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) this.on.menu('back', 'keys'); return; }
      if (this.on.playing()) {
        const k = this.set.keys, lane = k.lanes.indexOf(e.code); if (lane >= 0) { e.preventDefault(); if (!e.repeat) { this.use('keys'); this.hold(lane, e.code, e.timeStamp); } }
        else if (e.code === k.fire) { e.preventDefault(); if (!e.repeat) this.on.fire(e.timeStamp); } return;
      }
      const lane = this.set.keys.lanes.indexOf(e.code); if (lane >= 0) this.lit[lane] = 'keys';
      const move = this.nav.key(e);
      if (move) {
        e.preventDefault();
        if (this.nav.step(e.code || e.key, move, !!e.repeat)) this.on.menu(move, 'keys');
      }
    });
    addEventListener('blur', () => this.nav.reset());
    addEventListener('keyup', e => { this.nav.held.delete(e.code || e.key); const lane = this.set.keys.lanes.indexOf(e.code); if (lane < 0) return; this.lit[lane] = false; this.release(lane, e.code, e.timeStamp); });

    // The Windows app passes the Xbox RIFFMASTER on. Web pages can't see that guitar by themselves.
    const app = window.chrome?.webview; if (app) { app.addEventListener('message', e => this.hear(e.data)); app.postMessage({ type: 'guitar-ready' }); }
  }
  hear(m) { if (m?.type === 'guitar') { this.whammy = m.whammy || 0; this.report(m); } else if (m?.type === 'devices') { this.devices = m.list; this.ready = m.gameInputReady; } else if (m?.type === 'guitar-diagnostics') this.stats = m; }

  use(kind) { if (this.using !== kind) { this.using = kind; this.on.used(kind); } }
  hold(lane, by, at) { const s = this.holders[lane]; if (!s.size) this.on.down(lane, at); s.add(by); }
  release(lane, by, at) { const s = this.holders[lane]; if (s.delete(by) && !s.size) this.on.up(lane, at); }
  // Forget every key without counting it as letting go.
  clear() { this.nav.reset(); for (const s of this.holders) s.clear(); this.lit.fill(false); }
  cancel() { const c = this.capture; this.capture = null; c?.done(null); }

  // A guitar is picked, or says it is one.
  isGuitar(pad) { return /guitar|riffmaster|les ?paul|x-?plorer|stratocaster|telecaster|jaguar/i.test(pad.id) || KNOWN.some(k => k[0].test(pad.id)) || (this.set.control === 'guitar' && !this.host?.connected); }
  binds(pad) { const guitar = this.isGuitar(pad); return this.set.custom[(guitar ? 'guitar ' : '') + pad.id] || (guitar ? KNOWN.find(k => k[0].test(pad.id))?.[1](pad) || DEFAULTS.guitar : this.set.pad); }
  // A guitar that acts like an Xbox controller reaches us twice: from the app, and as a controller in the browser. The app's
  // version also has the tilt and the bar, so the copy is left alone. Next to real controllers, the copy is the one whose
  // buttons go down together with the frets.
  twin(pad) {
    const same = p => /xinput|xbox/i.test(p.id); if (!this.host?.connected || !this.devices?.some(d => d.how === 'xinput')) { this.twins.clear(); return false; } if (!same(pad)) return false;
    if (!this.twins.size && this.host.frets && DEFAULTS.guitar.lanes.every((c, i) => reads(pad, c) === !!(this.host.frets >> i & 1))) this.twins.add(pad.index);
    return this.twins.size ? this.twins.has(pad.index) : this.list().filter(same).length === 1;
  }
  // Can the guitar tell us when it's tilted? The PlayStation one can't in a browser, and one of the app's ways of reading the Xbox one can't either.
  canTilt() { if (this.hosts()) return this.host.canTilt !== false; const pad = this.list().find(p => this.isGuitar(p)); return !pad || !!this.binds(pad).tilt; }
  // Is the Windows app the one sending the guitar? If it found one but never got a reading from it, the browser may do better.
  hosts() { return !!this.host?.connected && (this.spoke || !this.list().some(p => KNOWN.some(k => k[0].test(p.id)))); }
  // Did the player choose the guitar? What was used last doesn't count, because normal controllers need the page to have the keyboard.
  forGuitar() { return (this.trying ?? this.set.control) === 'guitar'; }
  guitarHere() { return !!this.host?.connected || this.list().some(p => this.isGuitar(p)); }
  // 'here' when a guitar plays, 'silent' when Windows knows one or its receiver but nothing has arrived from it, otherwise 'missing'.
  guitarIs() { return this.guitarHere() ? 'here' : this.devices?.some(d => KNOWN.some(k => k[0].test(`${d.vid}:${d.pid}`)) || /guitar|riffmaster/i.test(d.name || '')) ? 'silent' : 'missing'; }
  padHere() { return this.list().find(p => !this.isGuitar(p) && !this.twin(p)); }
  here(kind) { return kind === 'keys' || (kind === 'pad' ? !!this.padHere() : this.guitarHere()); }
  list() { return [...navigator.getGamepads?.() || []].filter(p => p?.connected); }

  // One state from a guitar, from the Windows app or from the browser. `age` is how long ago it happened, in milliseconds.
  report(g, at = performance.now() - (g.age || 0)) {
    const was = this.guitarWas || {}, frets = g.frets || 0, strum = g.strum || 0; this.guitarWas = g.connected === false ? {} : g; if (g.type) { const old = this.host, fresh = old?.connected !== g.connected; this.host = g; if (fresh) this.spoke = false; if (fresh || (old.canTilt !== false) !== (g.canTilt !== false)) this.on.used(this.using); if (frets || strum || g.start || g.select || g.left || g.right || g.whammy > .1) this.spoke = true; }
    if (g.connected === false) { this.nav.held.delete('guitar'); for (let i = 0; i < LANES; i++) if (this.lit[i] === 'guitar') this.lit[i] = false; if (was.connected) this.on.lost('guitar', g, at); return; }
    for (let i = 0; i < LANES; i++) if (frets >> i & 1) this.lit[i] = 'guitar'; else if (this.lit[i] === 'guitar') this.lit[i] = false;
    const fresh = frets & ~(was.frets || 0), struck = strum && strum !== was.strum; if (fresh || struck) this.use('guitar');
    if (!this.capture && g.start && !was.start) { this.on.menu('start', 'guitar'); return; }
    if (this.on.playing()) { if (g.select && !was.select) this.on.fire(at); this.on.guitar(g, at); return; }
    if (this.capture) { if (fresh & 2 || (g.select && !was.select)) this.cancel(); return; }
    this.again('guitar', strum < 0 ? 'up' : strum > 0 ? 'down' : g.left ? 'left' : g.right ? 'right' : null);
    const plain = this.trying === 'guitar' ? 0 : fresh;      // on the page for trying the guitar, the frets only light up
    if (plain & 1) this.on.menu('ok', 'guitar'); else if (plain & 2 || (g.select && !was.select)) this.on.menu('back', 'guitar');
  }

  // A direction that stays down repeats, slowly at first.
  again(who, move) {
    if (this.nav.step(who, move)) this.on.menu(move, who === 'guitar' ? 'guitar' : 'pad');
  }

  poll(now) {
    const list = this.list(); if (this.hosts() && !this.on.playing() && !this.capture) { const g = this.host; this.again('guitar', g.strum < 0 ? 'up' : g.strum > 0 ? 'down' : g.left ? 'left' : g.right ? 'right' : null); }
    for (const [index, was] of this.pads) if (!list.some(p => p.index === index)) { this.pads.delete(index); this.nav.held.delete('pad' + index); this.twins.delete(index); if (was.twin) continue; for (const s of this.holders) s.delete('pad' + index); for (let i = 0; i < LANES; i++) if (this.lit[i] === 'pad') this.lit[i] = false; if (was.guitar) { if (!this.host?.connected) this.report({ connected: false }); } else this.on.lost('pad'); }
    for (const pad of list) {
      const first = !this.pads.has(pad.index), was = this.pads.get(pad.index) || {}, is = { guitar: this.isGuitar(pad), lanes: [] }, b = this.binds(pad), at = pad.timestamp > now - 60 && pad.timestamp <= now ? pad.timestamp : now; this.pads.set(pad.index, is);
      if (this.twin(pad)) { is.twin = true; is.lanes = []; was.lanes?.forEach((down, lane) => { if (down) { this.release(lane, 'pad' + pad.index, at); if (this.lit[lane] === 'pad') this.lit[lane] = false; } }); continue; }
      if (this.capture) {
        const c = this.capture;
        if (c.kind !== 'keys' && (c.kind === 'guitar') === is.guitar && (c.index ?? pad.index) === pad.index) {
          c.index = pad.index;
          c.rest ||= snapshot(pad);
          // A button held when rebinding was opened (usually A or Menu)
          // becomes available as soon as it is physically released.
          c.rest.buttons.forEach((held, i) => { if (held && !reads(pad, 'b' + i)) c.rest.buttons[i] = false; });
          if (c.wait && !reads(pad, c.wait)) c.wait = null;
          const code = !c.wait && moved(pad, c.rest);
          if (code) { c.wait = code; c.take(code, pad); }
        }
        // Keep the real button states so a held last binding cannot also
        // confirm, while a different new press works without a timeout.
        for (const k of ['ok', 'back', 'start']) is[k] = reads(pad, MENU[k]);
        if (is.guitar) this.guitarWas = { connected: true, frets: 31, strum: 1, start: true, select: true };
        continue;
      }
      if (is.guitar && this.hosts()) continue;      // the app already sends this one, with more detail
      if (is.guitar) {
        is.rest = was.rest ?? (pad.axes[2] || 0);      // some whammy bars rest at -1 and others at 0
        const g = { connected: true, frets: b.lanes.reduce((n, c, i) => n | (reads(pad, c) ? 1 << i : 0), 0), strum: reads(pad, b.up) ? -1 : reads(pad, b.down) ? 1 : 0, tilt: b.tilt && reads(pad, b.tilt) ? 1 : 0, whammy: b === DEFAULTS.guitar || b === XB ? Math.min(1, Math.abs((pad.axes[2] || 0) - is.rest) / (1 + Math.abs(is.rest))) : 0, start: reads(pad, b.start || MENU.start), select: reads(pad, b.fire), left: reads(pad, b.left || 'b14'), right: reads(pad, b.right || 'b15') };
        this.whammy = g.whammy; is.key = JSON.stringify({ ...g, whammy: 0 }); if (is.key !== was.key && !(first && !g.frets && !g.strum)) this.report(g, at); else if (!this.on.playing()) this.again('guitar', g.strum < 0 ? 'up' : g.strum > 0 ? 'down' : g.left ? 'left' : g.right ? 'right' : null); continue;
      }
      if (pad.mapping !== 'standard' && !this.set.custom[pad.id]) continue;     // unknown controllers need their buttons picked first
      b.lanes.forEach((code, lane) => {
        is.lanes[lane] = reads(pad, code); const before = was.lanes?.[lane]; if (is.lanes[lane] === !!before) return;
        this.lit[lane] = is.lanes[lane] ? 'pad' : false; if (is.lanes[lane]) { if (this.on.playing()) { this.use('pad'); this.hold(lane, 'pad' + pad.index, at); } } else this.release(lane, 'pad' + pad.index, at);
      });
      const bend = Math.max(Math.abs(pad.axes[2] || 0), Math.abs(pad.axes[3] || 0)); if (bend > .2 || was.bend) this.whammy = bend > .2 ? Math.min(1, bend) : 0; is.bend = bend > .2;      // the right stick works as a whammy bar
      is.fire = reads(pad, b.fire); if (is.fire && !was.fire && this.on.playing()) this.on.fire(at);
      const playing = this.on.playing(), who = 'pad' + pad.index;
      if (!playing) {
        const move = ['up', 'down', 'left', 'right'].find(k => reads(pad, MENU[k])) || this.nav.stick(who, pad.axes);
        if (move) this.use('pad');
        this.again(who, move);
      }
      // A controller may not be visible to WebView until its first press.
      // Record all edges, but never activate two screens from one sample.
      const buttons = ['ok', 'back', 'start'];
      for (const k of buttons) is[k] = reads(pad, MENU[k]);
      const edge = buttons.find(k => is[k] && !was[k] && (!playing || (!first && k === 'start')) &&
        !(this.trying === 'pad' && b.lanes.includes(MENU[k])));
      if (edge) { this.use('pad'); this.on.menu(edge, 'pad'); }
    }
  }

  // Everything this computer shows us, in plain words. For finding out why something isn't working.
  sees() { const names = [...new Set([...(this.devices || []).map(d => `${d.name || 'Unnamed'} (${d.vid}:${d.pid}, ${d.how}${d.raw === undefined ? '' : d.raw ? ', raw reports supported' : ', raw reports not advertised'})`), ...this.list().map(p => p.id.replace(/ ?\(?(STANDARD GAMEPAD|XInput STANDARD GAMEPAD) ?/, ' (').replace('Vendor: ', '').replace(' Product: ', ':'))])]; return (names.length ? names.join('; ') : 'no controllers at all') + (this.ready === false ? '. Windows could not start GameInput' : ''); }

  // Shake the controller in the player's hands: the slow heavy motor, the fast light one, and for how long.
  buzz(heavy, light, ms) { if (this.using !== 'pad' || !this.set.rumble) return; this.padHere()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: heavy, weakMagnitude: light })?.catch?.(() => { }); }

  // What to write under each target.
  labels(kind = this.using) {
    if (kind === 'keys') return this.set.keys.lanes.map(c => keyName(c, this.layout)); if (kind === 'guitar') return new Array(LANES).fill('');
    const pad = this.padHere(), b = pad ? this.binds(pad) : this.set.pad; return b.lanes.map(c => nameOf(c, pad?.id, !pad || pad.mapping === 'standard'));
  }
  fireName(kind = this.using) { const pad = this.padHere(); return kind === 'keys' ? keyName(this.set.keys.fire, this.layout) : kind === 'guitar' ? this.canTilt() ? 'Tilt the guitar' : !this.hosts() && this.list().some(p => KNOWN[0][0].test(p.id)) ? 'Share' : 'View' : nameOf((pad ? this.binds(pad) : this.set.pad).fire, pad?.id, !pad || pad.mapping === 'standard'); }
  okName(kind = this.using) {
    if (kind === 'keys') return ['Enter', 'Esc']; const tries = this.trying === kind; if (kind === 'guitar') return tries ? ['Menu', 'View'] : ['Green', 'Red'];
    const sony = isSony(this.padHere()?.id), lanes = this.padHere() ? this.binds(this.padHere()).lanes : this.set.pad.lanes, free = (code, name, other) => tries && lanes.includes(code) ? other : name; return [free(MENU.ok, sony ? 'Cross' : 'A', sony ? 'Options' : 'Menu'), free(MENU.back, sony ? 'Circle' : 'B', '')];
  }

  // Ask for a button for each thing in turn. `tell(step)` says what to press next. Resolves to the codes, or null if cancelled.
  pick(kind, steps, tell) {
    this.cancel();
    this.nav.reset();
    const codes = [];
    return new Promise(done => {
      this.capture = { kind, done, take: (code, pad) => {
        if (codes.includes(code)) { tell(codes.length, true); return; }
        codes.push(code);
        if (codes.length < steps) { tell(codes.length); return; }
        this.capture = null;
        done({ codes, id: pad?.id, standard: pad?.mapping === 'standard' });
      } };
      tell(0);
    });
  }
}
