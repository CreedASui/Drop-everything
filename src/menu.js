// One selection for pointer, keyboard, D-pad and strum. Hover is a preview,
// never a second, competing source of selection.
const el = (tag, name, text) => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  if (text !== undefined) e.textContent = text;
  return e;
};
const shapes = {
  play: '<path d="M6 3.8v16.4L20 12z" fill="currentColor"/>',
  controls: '<path d="M8 6h8c3 0 4.3 2.5 5.4 10.2.5 3.6-2.1 4.7-4.3 2.1l-2.2-2.7H9.1l-2.2 2.7c-2.2 2.6-4.8 1.5-4.3-2.1C3.7 8.5 5 6 8 6Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2.4-2h.1"/>',
  options: '<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  exit: '<path d="M11 4H4v16h7m-1-8h11m-5-5 5 5-5 5"/>',
  next: '<path d="m9 5 7 7-7 7"/>', prev: '<path d="m15 5-7 7 7 7"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="M20 5v6a4 4 0 0 1-4 4H4m5 5-5-5 5-5"/>',
  add: '<path d="M12 4v16M4 12h16"/>',
  update: '<path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6"/>',
  up: '<path d="M6 14l6-6 6 6"/>', down: '<path d="M6 10l6 6 6-6"/>',
  key: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/>',
};
function icon(id) {
  const i = el('span', 'symbol ' + id);
  i.setAttribute('aria-hidden','true');
  i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + shapes[id] + '</svg>';
  return i;
}

function say(e,v) {
  if (!e) return;
  const t = String(typeof v === 'function' ? v() : v ?? '');
  if (e.textContent !== t) e.textContent = t;
}

export class Menu {
  constructor(root) {
    this.root = root;
    for (const id of ['head','side','note','items','position']) this[id] = root.querySelector('#' + id);
    this.list = this.items;
    this.stack = [];
    this.at = 0;
    this.page = null;
    this.revision = 0;
    this.locked = () => false;
    // Pointer presses never take native focus from the row while remapping.
    for (const type of ['pointerdown','click']) root.addEventListener(type, e => {
      if (this.locked()) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    root.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
    // Keeping the pointer still after a strum must not move the selection.
    // Only a click changes it. Use focusin to keep assistive focus in sync.
    this.list.addEventListener('focusin', e => {
      const b = e.target.closest('.item');
      if (b && !this.locked() && b !== this.list.children[this.at]) this.focus(+b.dataset.index);
    });
    this.list.addEventListener('click', e => {
      const b = e.target.closest('.item');
      if (!b || this.locked()) return;
      this.focus(+b.dataset.index);
      const direction = e.target.closest('[data-turn]')?.dataset.turn;
      this.press(direction || 'ok');
    });
    this.root.querySelector('#return').onclick = () => this.press('back');
    this.list.addEventListener('scroll', () => this.edges(), {passive:true});
    this.list.addEventListener('pointerdown', () => this.stopScroll(), {passive:true});
    root.addEventListener('wheel', e => {
      if (this.page?.name !== 'songs' || this.locked() || e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      const now = performance.now(), dir = Math.sign(e.deltaY);
      if (now-this.lastWheel > 170 || this.wheelDir !== dir) this.wheel = 0;
      this.lastWheel = now;
      this.wheelDir = dir;
      const height = this.list.children[0]?.offsetHeight || 40;
      this.wheel += e.deltaY * (e.deltaMode === 1 ? height / 2 : e.deltaMode === 2 ? this.list.clientHeight : 1);
      const steps = Math.trunc(this.wheel / height);
      if (!steps) return;
      this.wheel -= steps * height;
      this.focus(this.at + Math.max(-6, Math.min(6,steps)));
    }, {passive:false});
    new ResizeObserver(() => { if (this.page) { this.reveal(); this.edges(); } }).observe(this.list);
  }
  row(item,i) {
    const b = el('button','item');
    b.type = 'button';
    b.dataset.index = i;
    b.tabIndex = -1;
    const utility = !item.track && (item.label === 'Back' || item.label === 'Import songs');
    const primary = this.page.name === 'title';
    const glyph = primary ? ({Play:'play',Controls:'controls',Options:'options',Exit:'exit',Update:'update'})[item.label]
      : item.label === 'Back' ? 'back' : item.label === 'Import songs' ? 'add' : null;
    if (utility) b.classList.add('utility');
    if (item.track) b.append(el('span','index',String(i+1).padStart(2,'0')));
    else if (glyph) b.append(icon(glyph));
    const label = el('span','name');
    if (item.track) { label.title = item.label; label.dir = 'auto'; }
    b.append(label);
    const arrow = (name,move) => {
      const n = icon(name); n.dataset.turn = move; return n;
    };
    if (item.turn) b.append(arrow('prev','left'));
    if (item.value != null) b.append(el('span','value'));
    if (item.turn) b.append(arrow('next','right'));
    else if (primary || (!utility && !item.track && !item.level && item.value == null)) b.append(icon('arrow'));
    if (item.track) b.append(el('span','duration',item.duration));
    if (item.level) b.append(el('span','duration',item.level));
    return b;
  }
  show(page,at=0) {
    if (this.page !== page) { this.page?.leave?.(); page.enter?.(); }
    this.stopScroll(); this.wheel = 0;
    this.revision++; // Returning to the same screen still requires a fresh direction.
    this.page = page;
    this.root.dataset.page = page.name;
    this.root.hidden = false;
    this.root.querySelector('#return').hidden = !this.stack.length && !page.back;
    this.head.replaceChildren(...[page.head?.()].flat().filter(Boolean));
    this.side.replaceChildren(...[page.side?.()].flat().filter(Boolean));
    this.side.hidden = !this.side.childNodes.length;
    this.list.replaceChildren(...page.items.map((item,i)=>this.row(item,i)));
    this.list.scrollTop = 0;
    this.at = -1;
    this.refreshRows();
    this.focus(at, false);
  }
  open(page,at) {
    if (this.page) this.stack.push([this.page,this.at]);
    this.show(page,at);
  }
  back() {
    const was = this.stack.pop();
    if (was) this.show(...was);
    else this.page?.back?.();
  }
  close() {
    this.stopScroll();
    this.page?.leave?.();
    this.stack.length = 0;
    this.page = null;
    this.root.hidden = true;
  }
  edges() {
    const {scrollTop:y,scrollHeight:h,clientHeight:vh} = this.list;
    this.list.classList.toggle('above',y > 2);
    this.list.classList.toggle('below',h-vh-y > 2);
  }
  stopScroll() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  reveal(animate = false) {
    const list = this.list, b = list.children[this.at];
    if (!b) return;
    this.stopScroll();
    const y = b.offsetTop, h = b.offsetHeight, end = y+h, view = list.clientHeight;
    const from = list.scrollTop, max = list.scrollHeight - view;
    if (this.page?.name !== 'songs' || max <= 1) {
      if (from > y) list.scrollTop = y;
      else if (end > from+view) list.scrollTop = end-view;
      return;
    }
    // Keep the active row visible on every keystroke. Only the surrounding
    // list eases into place. New presses retarget it from its actual position.
    const goal = Math.round(Math.max(0, Math.min(max, y - (view-h)/2)));
    if (!animate || this.root.classList.contains('calm') ||
        Math.abs(goal-from)>view || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      list.scrollTop = goal;
      return;
    }
    const first = Math.max(end-view,Math.min(from,y));
    list.scrollTop = first;
    if (Math.abs(goal-first)<1) return;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1,Math.max(0,(now-start)/150));
      list.scrollTop = Math.round(goal+(first-goal)*(1-t)**3);
      this.frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    this.frame = requestAnimationFrame(step);
  }
  focus(i, animate = true) {
    const rows = this.list.children;
    if (!rows.length) return;
    const previous = rows[this.at];
    this.at = Math.max(0,Math.min(i,rows.length-1));
    const b = rows[this.at];
    if (previous && previous !== b) { previous.classList.remove('on'); previous.tabIndex = -1; }
    b.classList.add('on');
    b.tabIndex = 0;
    this.refresh(false);
    b.focus({preventScroll:true});
    this.reveal(animate); this.edges();
  }
  refreshRows() {
    this.page.items.forEach((entry,i) => {
      const b = this.list.children[i];
      say(b?.querySelector('.name'),entry.label);
      say(b?.querySelector('.value'),entry.value);
    });
  }
  refresh(updateRows = true) {
    if (!this.page) return;
    if (updateRows) this.refreshRows();
    const item = this.page.items[this.at];
    this.root.classList.toggle('adjust',!!item?.turn);
    this.root.classList.toggle('hasBack',!!this.stack.length || !!this.page.back);
    say(this.note,item?.note ?? this.page.note);
    const tracks = this.page.tracks;
    say(this.position,tracks && this.at < tracks ? String(this.at+1).padStart(2,'0')+' / '+String(tracks).padStart(2,'0') : '');
    this.page.selected?.(this.at);
  }
  press(move) {
    const page = this.page, items = page?.items;
    if (!items?.length || this.locked()) return;
    const item = items[this.at], n = items.length;
    if (page.name === 'songs' && page.tracks) {
      if (move === 'first' || move === 'last') return this.focus(move === 'first' ? 0 : page.tracks-1, false);
      if (['pageUp','pageDown','left','right'].includes(move)) {
        const stride = this.list.children[1].offsetTop - this.list.children[0].offsetTop;
        const count = Math.max(1, Math.floor(this.list.clientHeight/Math.max(1,stride))-1);
        const sign = move === 'pageUp' || move === 'left' ? -1 : 1;
        return this.focus(Math.min(page.tracks-1, this.at+count*sign));
      }
    }
    if (move === 'up' || move === 'down') this.focus((this.at + n + (move === 'up' ? -1 : 1)) % n);
    else if (move === 'back') this.back();
    else {
      if (move === 'left' || move === 'right') (item.turn || page.turn)?.(move === 'left' ? -1 : 1);
      else if (move === 'ok') { if (item.run) item.run(); else item.turn?.(1); }
      if (page === this.page) this.refresh();
    }
  }
}
export {el,icon};
