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
      if (!b || this.locked() || (this.dragged && e.detail)) return;
      this.focus(+b.dataset.index);
      const direction = e.target.closest('[data-turn]')?.dataset.turn;
      this.press(direction || 'ok');
    });
    this.root.querySelector('#return').onclick = () => this.press('back');
    this.list.addEventListener('scroll', () => this.edges(), {passive:true});
    // Dragging a touchscreen turns the wheel. Clicks still select a song.
    this.list.addEventListener('pointerdown', e => {
      this.finger = this.arc && e.pointerType === 'touch' ? {id:e.pointerId,y:e.clientY,index:this.at} : null;
      this.dragged = false;
    });
    this.list.addEventListener('pointermove', e => {
      const f = this.finger;
      if (!f || !this.arc || e.pointerId !== f.id || !e.buttons) return;
      const steps = Math.round((f.y-e.clientY)/this.arc.pitch);
      if (steps && !this.dragged) { this.dragged=true; this.list.setPointerCapture(e.pointerId); }
      const i = Math.max(0,Math.min(this.list.children.length-1,f.index+steps));
      if (this.dragged && this.at!==i) this.focus(i);
    });
    for (const end of ['pointerup','pointercancel']) this.list.addEventListener(end, () => { this.finger=null; });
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
    this.stopScroll(); this.arc = null; this.wheel = 0;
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
    this.stopScroll(); this.arc = null;
    this.page?.leave?.();
    this.stack.length = 0;
    this.page = null;
    this.root.hidden = true;
  }
  edges() {
    if (this.page?.name === 'songs') return;
    const {scrollTop:y,scrollHeight:h,clientHeight:vh} = this.list;
    this.list.classList.toggle('above',y > 2);
    this.list.classList.toggle('below',h-vh-y > 2);
  }
  stopScroll() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  // Keep actual buttons on the arc, including their focus and click areas.
  // Paint only the visible arc and reuse the same rows across the wrap.
  drawWheel(cursor) {
    const {pitch,radius,shown} = this.arc;
    const list = this.list, rows = list.children, n = rows.length;
    const visible = new Set(), at = Math.round(cursor), scroll = list.scrollTop;
    // Small categories use each button once, balanced around the selected song.
    const low = n === 2 ? -at : -Math.min(4, Math.floor((n-1)/2));
    const high = Math.min(4,n-1+low);
    for (let slot = at+low; slot <= at+high; slot++) {
      const i = ((slot%n)+n)%n;
      const row = rows[i], delta = slot-cursor, d = Math.abs(delta);
      if (!row || d > 4) continue;
      const y = delta*pitch;
      const x = Math.sqrt(Math.max(0,radius*radius-y*y))-radius;
      const scale = 1 - Math.min(.23,d*.064);
      const shift = scroll + (delta-i)*pitch;
      row.style.transform = 'translate3d('+x.toFixed(2)+'px,'+shift.toFixed(2)+'px,0) scale('+scale.toFixed(4)+')';
      const fade = n<3 || n>8 ? 1 : Math.max(0,Math.min(1,1+2*(delta-low),1+2*(high-delta)));
      row.style.opacity = i===this.at ? '1' : String(fade*Math.max(.42,1-.102*d));
      row.classList.add('arc');
      visible.add(row);
    }
    for (const row of shown) if (!visible.has(row)) {
      row.style.removeProperty('transform');
      row.style.removeProperty('opacity');
      row.classList.remove('arc');
    }
    this.arc.shown = visible;
    this.arc.cursor = cursor;
  }
  rotate(animate) {
    const list = this.list, n = list.children.length;
    const h = list.clientHeight, w = list.clientWidth;
    if (!h || !n) return;
    if (!this.arc || this.arc.h !== h || this.arc.w !== w) {
      const pitch = Math.max(30,Math.round(h/7));
      this.root.style.setProperty('--pitch',pitch+'px');
      const depth = Math.max(12,list.children[0].offsetLeft-6);
      const radius = Math.max(h*.516,depth < 3*pitch ? (9*pitch*pitch+depth*depth)/(2*depth) : 0);
      this.root.style.setProperty('--radius',radius+'px');
      this.arc = {pitch,radius,h,w,shown:this.arc?.shown || new Set(),cursor:this.at};
      animate = false;
    }
    const {cursor, pitch} = this.arc;
    let gap = this.at-cursor;
    if (n>=3) gap -= Math.round(gap/n)*n;
    // Keep rapid input within the visible wheel. Skip long runs rather than
    // playing a backlog of animations after the player has already stopped.
    if (!animate || Math.abs(gap)<.002 || this.root.classList.contains('calm') ||
        matchMedia('(prefers-reduced-motion:reduce)').matches) gap=0;
    const travel = Math.min(2.7, Math.max(.45,(n-2)/2));
    const from = this.at - Math.max(-travel,Math.min(travel,gap));
    const paint = value => {
      list.scrollTop = Math.round(Math.max(0,Math.min(n-1,value))*pitch);
      this.drawWheel(value);
    };
    if (!gap) { paint(this.at); return; }
    const start = performance.now(), duration = Math.abs(gap)>1.2 ? 192 : 158;
    const step = now => {
      const t = Math.max(0,Math.min(1,(now-start)/duration));
      paint(this.at+(from-this.at)*(1-t)**3);
      this.frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    paint(from);
    this.frame = requestAnimationFrame(step);
  }
  reveal(animate = false) {
    const list = this.list, b = list.children[this.at];
    if (!b) return;
    this.stopScroll();
    if (this.page?.name === 'songs') return this.rotate(animate);
    const y = b.offsetTop, end = y+b.offsetHeight;
    if (list.scrollTop>y) list.scrollTop = y;
    else if (end>list.scrollTop+list.clientHeight) list.scrollTop = end-list.clientHeight;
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
