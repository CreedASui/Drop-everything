// Keyboard, touch and controller, all turned into lanes going down and up.

const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
// Shoulders and triggers, or the left side of the D-pad with the face buttons.
const PAD = [[6, 14], [4, 12], [5, 3], [7, 1]], PAD_FIRE = [0, 2], PAD_PAUSE = 9, PULL = .35;

export class Input {
  constructor(surface, { down, up, fire, pause, ready, wide, lost }) {
    Object.assign(this, { surface, down, up, fire, pause, ready, wide, lost }); this.holders = [new Set(), new Set(), new Set(), new Set()]; this.touches = new Map(); this.pads = new Map();
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape') { if (!e.repeat) this.pause(); return; }
      if (!this.ready()) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.fire(e.timeStamp); return; }
      const lane = KEYS[e.code]; if (lane === undefined) return; e.preventDefault(); if (!e.repeat) this.hold(lane, e.code, e.timeStamp);
    });
    addEventListener('keyup', e => { const lane = KEYS[e.code]; if (lane !== undefined) this.release(lane, e.code, e.timeStamp); });
    surface.addEventListener('pointerdown', e => {
      if (!this.ready()) return; e.preventDefault(); const box = surface.getBoundingClientRect(), x = (e.clientX - box.left) / box.width;
      const lanes = this.wide() ? [0, 1, 2, 3] : [Math.min(3, Math.max(0, Math.floor(x * 4)))]; this.touches.set(e.pointerId, lanes); for (const l of lanes) this.hold(l, 'touch' + e.pointerId, e.timeStamp);
    });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { const lanes = this.touches.get(e.pointerId); if (!lanes) return; this.touches.delete(e.pointerId); for (const l of lanes) this.release(l, 'touch' + e.pointerId, e.timeStamp); });
  }

  hold(lane, by, at) { const s = this.holders[lane]; if (!s.size) this.down(lane, at); s.add(by); }
  release(lane, by, at) { const s = this.holders[lane]; if (s.delete(by) && !s.size) this.up(lane, at); }
  // Forget every key without counting it as letting go.
  clear() { for (const s of this.holders) s.clear(); this.touches.clear(); }

  poll(now) {
    const list = [...navigator.getGamepads?.() || []].filter(p => p?.connected && p.mapping === 'standard');
    for (const index of [...this.pads.keys()]) if (!list.some(p => p.index === index)) { this.pads.delete(index); for (const s of this.holders) s.delete('pad' + index); this.lost(); }
    for (const pad of list) {
      const was = this.pads.get(pad.index) || {}, is = {}, on = b => (pad.buttons[b]?.value ?? 0) > PULL || !!pad.buttons[b]?.pressed, at = pad.timestamp > now - 60 && pad.timestamp <= now ? pad.timestamp : now;
      PAD.forEach((list, lane) => { is[lane] = list.some(on); if (is[lane] && !was[lane] && this.ready()) this.hold(lane, 'pad' + pad.index, at); if (!is[lane] && was[lane]) this.release(lane, 'pad' + pad.index, at); });
      is.fire = PAD_FIRE.some(on); if (is.fire && !was.fire && this.ready()) this.fire(at); is.pause = on(PAD_PAUSE); if (is.pause && !was.pause) this.pause(); this.pads.set(pad.index, is);
    }
  }
}
