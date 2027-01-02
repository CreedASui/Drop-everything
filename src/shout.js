// The word CHAOS beside the board. It slams in from the side, its letters float as long as gravity is off, and a bar shows how much time is left.
// When gravity comes back, the letters fall together with everything else, and the points that chaos earned land below them.
import { PULL, LANDED, fall, lifted } from './loose.js';
const $ = id => document.getElementById(id), sat = x => Math.min(1, Math.max(0, x)), WORD = 'CHAOS', STAY = 2.5;

// What it looks like at this moment, or nothing. side: how far it still has to come in, in widths of the word. lean: how crooked it stands, in degrees.
// letters: how high each one floats, in road units, and how far it's turned. left: how much of the time is left. earned: the points, once they have landed.
export function shout(chaos, now) {
  if (!chaos || now < chaos.from || now > chaos.until + LANDED + STAY) return null; const t = now - chaos.from, back = now - chaos.until, whole = chaos.until - chaos.from, age = Math.min(t, whole), after = Math.max(0, t - .12);
  const letters = Array.from(WORD, (_, i) => {
    const r = (i * .618034 + .31) % 1, start = .30 + i * .07, high = lifted(age - start, .45) * (3.1 + 2.3 * r), sway = lifted(age - start, .6), T = Math.sqrt(2 * high / PULL), k = back > 0 ? Math.max(0, 1 - back / Math.max(T, .01)) : 1;
    return { up: Math.max(0, (back > 0 ? fall(high, back, .5) : high) + .35 * sway * k * k * Math.sin(t * 2.3 + i * 1.9)), turn: 13 * sway * k * Math.sin(t * 1.1 + i * 2.4) + (back > T ? 5 * Math.exp(-(back - T) * 7) * Math.sin((back - T) * 24 + i) : 0) };
  });
  const k = back - LANDED; return { letters, side: t < .12 ? -1.15 * (1 - t / .12) ** 1.6 : .05 * Math.exp(-after * 14) * Math.cos(after * 40), lean: t < .12 ? -16 : 11 * Math.exp(-after * 10) * Math.cos(after * 34), left: sat(-back / whole), earned: k >= 0 ? chaos.points : 0, bump: k >= 0 ? Math.exp(-k * 13) : 0, seen: sat((STAY - k) * 2.5) };
}

export class Shout {
  constructor() { this.box = $('wild'); this.letters = [...$('shout').children]; this.more = 0; }

  // Left of the board, above the ring. Further up there is more room, because the board gets narrower with the distance.
  place(stage) {
    const line = stage.lineAt(), edge = .5 - (.5 - stage.acrossAt(-4.9)) * (.58 - .25) / (line - .25), gap = parseFloat(getComputedStyle($('hud')).paddingLeft) || 20; this.box.style.setProperty('--wide', `${Math.max(90, edge * innerWidth - gap * 1.6)}px`);
  }

  update(now, judge, calm) {
    const c = judge.chaos, s = shout(c, now); if (this.box.hidden !== !s) this.box.hidden = !s; if (!s) { this.more = 0; return; }
    this.box.style.transform = calm ? '' : `translateX(${(s.side * 100).toFixed(1)}%) skewX(${s.lean.toFixed(1)}deg)`; this.box.style.opacity = s.seen;
    this.letters.forEach((e, i) => { const l = s.letters[i]; e.style.transform = `translateY(${(-l.up * .075).toFixed(3)}em) rotate(${l.turn.toFixed(1)}deg)`; });
    $('twice').hidden = s.left <= 0; $('left').style.transform = `scaleX(${s.left})`; const e = $('earned'); if (e.hidden !== !s.earned) { e.hidden = !s.earned; e.textContent = '+' + s.earned.toLocaleString('en-US'); } if (s.earned) e.style.transform = `scale(${1 + (calm ? .1 : .7) * s.bump})`;
    if (c.more > this.more) { this.more = c.more; $('longer').animate([{ opacity: 0, transform: 'translateX(-60%) scale(1.7)' }, { opacity: 1, transform: 'none', offset: .18 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'translateX(30%)' }], { duration: 1100, easing: 'ease-out' }); $('left').parentElement.animate([{ filter: 'brightness(2.2)' }, {}], { duration: calm ? 1 : 420 }); }
  }
}
