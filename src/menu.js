// Every screen with choices on it. Works the same with a keyboard, a controller, a guitar or a mouse:
// up and down move, left and right change a setting, ok chooses, back goes back.
const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text !== undefined) e.textContent = text; return e; };

export class Menu {
  constructor(root) { this.root = root; this.list = root.querySelector('#items'); this.head = root.querySelector('#head'); this.side = root.querySelector('#side'); this.note = root.querySelector('#note'); this.stack = []; this.at = 0; this.page = null; }

  // page: { name, head, side, items, back, enter, leave }. `enter` and `leave` run when the page appears and goes away.
  // An item is { label, value, note, run, turn }. `label`, `value` and `note` may be functions.
  show(page, at = 0) {
    if (this.page !== page) { this.page?.leave?.(); page.enter?.(); } this.page = page; this.root.dataset.page = page.name; this.root.hidden = false; this.head.replaceChildren(...[page.head?.()].flat().filter(Boolean)); this.side.replaceChildren(...[page.side?.()].flat().filter(Boolean)); this.side.hidden = !this.side.childNodes.length;
    this.list.replaceChildren(...page.items.map((item, i) => { const b = el('button', 'item'); b.type = 'button'; b.append(el('span', 'name')); if (item.value) b.append(el('span', 'value')); b.onmousemove = () => { if (this.at !== i) this.focus(i); }; b.onclick = e => { this.focus(i); if (item.turn && !item.run) item.turn(e.clientX < b.querySelector('.value').getBoundingClientRect().left + 20 ? -1 : 1); else item.run?.(); this.refresh(); }; return b; })); this.focus(at); this.refresh();
  }
  open(page, at) { if (this.page) this.stack.push([this.page, this.at]); this.show(page, at); }
  back() { const was = this.stack.pop(); if (was) this.show(...was); else this.page?.back?.(); }
  close() { this.page?.leave?.(); this.stack.length = 0; this.page = null; this.root.hidden = true; }

  focus(i) { this.at = i; [...this.list.children].forEach((b, k) => b.classList.toggle('on', k === i)); this.list.children[i]?.focus({ preventScroll: true }); this.list.children[i]?.scrollIntoView({ block: 'nearest' }); this.refresh(); }
  refresh() {
    if (!this.page) return; const say = (e, v) => { const t = String(typeof v === 'function' ? v() : v ?? ''); if (e && e.textContent !== t) e.textContent = t; };
    this.page.items.forEach((item, i) => { const b = this.list.children[i]; say(b?.querySelector('.name'), item.label); say(b?.querySelector('.value'), item.value); }); say(this.note, this.page.items[this.at]?.note ?? this.page.note);
  }

  press(move) {
    const items = this.page?.items; if (!items) return; const item = items[this.at], n = items.length;
    if (move === 'up') this.focus((this.at + n - 1) % n); else if (move === 'down') this.focus((this.at + 1) % n);
    else if (move === 'left' || move === 'right') { (item.turn || this.page.turn)?.(move === 'left' ? -1 : 1); this.refresh(); }
    else if (move === 'ok') { if (item.run) item.run(); else item.turn?.(1); this.refresh(); } else if (move === 'back') this.back();
  }
}
export { el };
