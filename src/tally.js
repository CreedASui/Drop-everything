// The score, right next to the targets. On the left a ring of ten lights: every note lights one, and a full ring raises the
// multiplier. The streak is counted above it, and the thin line around it is the charge for chaos: it pulses when there is enough of it, and it
// runs out again while chaos lasts. On the right the points.
const $ = id => document.getElementById(id), COLORS = ['#f6f4ff', '#ffdc1f', '#22e058', '#d25cff'], CHAOS = '#7fdcff', RING = 10;
const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; };

// How many lights are on. At the highest multiplier the ring stays full.
export const lights = ({ streak, mult }) => mult > 3 ? RING : Math.max(0, streak - (mult - 1) * RING);

export class Tally {
  constructor() {
    $('dial').insertAdjacentHTML('afterbegin', `<svg viewBox="-70 -70 140 140"><circle class="back" r="68"/><circle class="wave" r="52"/><circle class="track" r="64"/><circle class="charge" r="64" pathLength="100"/><circle class="call" r="64"/>${Array.from({ length: RING }, (_, i) => `<path class="seg" d="M${at(i * 36 + 4, 51)}A51 51 0 0 1 ${at(i * 36 + 32, 51)}"/>`).join('')}</svg>`);
    this.segs = [...$('dial').querySelectorAll('.seg')]; this.wave = $('dial').querySelector('.wave'); this.charge = $('dial').querySelector('.charge'); this.gains = Array.from({ length: 6 }, () => $('gains').appendChild(document.createElement('i'))); this.turn = 0;
  }

  // Beside the board, level with the targets. What is left between the board and the edge of the screen decides how big everything can be.
  place(stage) {
    const key = [stage.W, stage.H, stage.K, innerWidth, innerHeight].join(); if (key === this.key) return; this.key = key; const y = stage.lineAt() * 100, left = stage.acrossAt(-4.66), right = stage.acrossAt(4.66), gap = parseFloat(getComputedStyle($('tally')).paddingLeft) || 14;
    this.room = (1 - right) * innerWidth * .93 - gap; $('combo').style.cssText += `;left:${left * 100}%;top:${y}%;--room:${Math.max(40, left * innerWidth * .97 - gap)}px`; $('tally').style.cssText += `;left:${right * 100}%;top:${y}%`; this.fit();
  }

  // A long number is written narrower first, and smaller if that isn't enough.
  fit() { const box = $('tally').style, e = $('score'); box.setProperty('--fit', 1); e.style.fontStretch = ''; if (e.scrollWidth <= this.room) return; e.style.fontStretch = '70%'; box.setProperty('--fit', Math.min(1, this.room / e.scrollWidth)); }

  update(now, judge, calm) {
    const s = judge.state, fire = judge.onFire(now), mult = s.mult * (fire ? 2 : 1), lit = lights(s), ready = s.meter >= .5 && !fire; if (judge !== this.judge) { this.judge = judge; this.shown = s.score; this.was = { score: s.score, streak: -1, mult: 0, lit: -1 }; }
    const w = this.was, up = mult > w.mult && w.mult, fell = s.streak < w.streak && w.streak > 2;
    if (mult !== w.mult) { $('times').lastElementChild.textContent = mult; $('hud').style.setProperty('--tier', fire ? CHAOS : COLORS[s.mult - 1]); }
    if (lit !== w.lit) this.segs.forEach((e, i) => e.classList.toggle('on', i < lit)); if (s.streak !== w.streak) { $('run').firstElementChild.textContent = s.streak; $('run').style.visibility = s.streak > 1 ? '' : 'hidden'; }
    if (lit > w.lit && w.lit >= 0) this.segs[lit - 1].animate([{ stroke: '#fff', strokeWidth: 19 }, {}], { duration: 260, easing: 'ease-out' });
    if (up) { this.wave.animate([{ r: 52, opacity: .9 }, { r: 104, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.1,.7,.3,1)' }); if (!calm) $('times').animate([{ transform: 'scale(1.9)', fontStretch: '150%' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.3,.4,1)' }); }
    if (fell) $('dial').animate(calm ? [{ opacity: .3 }, { opacity: 1 }] : [0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}%)` })), { duration: 340 });
    const c = judge.chaos, load = Math.round(Math.min(1, fire ? (c.until - now) / (c.until - c.from) : s.meter) * 400) / 4; if (load !== w.load || fire !== w.fire) { this.charge.style.strokeDashoffset = 100 - load; this.charge.classList.toggle('ready', ready); this.charge.classList.toggle('wild', fire); }
    const got = s.score - w.score; if (got > 0) { const e = this.gains[this.turn++ % this.gains.length], big = got >= 1000; e.textContent = '+' + got.toLocaleString('en-US'); e.className = (big ? 'big' : '') + (fire ? ' hot' : ''); e.style.left = big ? '0' : (fire ? this.turn % 2 * 3.1 : this.turn % 3 * 2.3) + 'em'; e.animate([{ opacity: 0, transform: `translateY(40%) scale(${fire && !calm ? 1.7 : .8})` }, { opacity: 1, transform: 'translateY(-10%)', offset: .2 }, { opacity: 0, transform: 'translateY(-130%)' }], { duration: big ? 1300 : fire ? 780 : 620, easing: 'ease-out' }); }
    this.shown += (s.score - this.shown) * .25; if (Math.abs(s.score - this.shown) < 1) this.shown = s.score; const text = Math.round(this.shown).toLocaleString('en-US'); if (text !== w.text) { $('score').textContent = text; if (text.length !== w.text?.length) this.fit(); }
    this.was = { score: s.score, streak: s.streak, mult, lit, load, text, fire };
  }
}
