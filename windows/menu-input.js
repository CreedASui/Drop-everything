// Menu-only input. The native keyboard, WebView keys, strum bar and D-pad
// all make a step on the initial edge. A quick second tap never waits for
// the repeat timer. Repeats cannot select or back out of another screen.
const KEY = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Backspace: 'back',
};
const LIST = { Home: 'first', End: 'last', PageUp: 'pageUp', PageDown: 'pageDown' };
const WASD = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const DELAY = 360, PERIOD = 105;

export class MenuInput {
  constructor(menu) {
    this.menu = menu;
    this.held = new Map();
  }

  key(e) {
    const code = e.code || e.key;
    // Native packets forward physical keys, not the browser's modifier flags.
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.held.set(code, {});
    if (code === 'Tab') return e.shiftKey || this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? 'up' : 'down';
    // S and D are playable keys. On the Controls screen they light up
    // their targets instead of navigating while testing a binding.
    if (this.menu?.page?.name === 'songs' && LIST[code]) return LIST[code];
    return KEY[code] || (this.menu?.page?.name !== 'controls' && WASD[code]);
  }

  // Prefer a real D-pad edge to stick noise. Keep an engaged stick down
  // until it moves back well inside its activation threshold.
  stick(source, axes) {
    const [x = 0, y = 0] = axes;
    const vertical = Math.abs(y) >= Math.abs(x);
    const dir = vertical ? y < 0 ? 'up' : 'down' : x < 0 ? 'left' : 'right';
    const threshold = this.held.get(source)?.move === dir ? .4 : .6;
    return Math.max(Math.abs(x), Math.abs(y)) > threshold ? dir : null;
  }

  // repeat is set only for key events. Pad and guitar directions are
  // samples and the edge is determined here.
  step(source, move, repeat, now = performance.now()) {
    if (!move) { this.held.delete(source); return false; }
    if (move === 'ok' || move === 'back') return !repeat;
    const old = this.held.get(source), page = this.menu?.page;
    const side = move === 'left' || move === 'right';
    if (repeat === false || old?.move !== move) {
      if (repeat) return false;
      this.held.set(source, { move, page, revision: this.menu?.revision, row: this.menu?.at, next: now + DELAY });
      return true;
    }
    if (old.page !== page || old.revision !== this.menu?.revision || now < old.next) return false;
    // Never auto-toggle fullscreen, switches, or the input device.
    if (side && this.menu && (old.row !== this.menu.at || !page?.items[old.row]?.repeat)) return false;
    old.next = now + PERIOD;
    return true;
  }

  reset() { this.held.clear(); }
}
