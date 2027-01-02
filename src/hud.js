// Words and numbers on top of the picture.
import { cue } from './cue.js';
import { Tally } from './tally.js';
import { Shout } from './shout.js';
const $ = id => document.getElementById(id), sat = x => Math.min(1, Math.max(0, x));

export class Hud {
  constructor() { this.word = $('word'); this.tally = new Tally(); this.shout = new Shout(); this.early = $('early'); this.keys = [...$('keys').children]; this.said = { text: '', from: 0 }; this.last = 'LET GO'; }
  show(on) { $('hud').hidden = !on; }
  label(names, fire, rows) { this.keys.forEach((k, i) => { k.textContent = i < rows && names[i] || ''; }); $('ready').textContent = `${fire} for chaos`; }
  say(text, kind, now) { this.said = { text, kind, from: now }; this.word.textContent = text; this.word.className = kind; }
  hint(text, now) { this.early.textContent = text; this.hinted = now; }

  // The same words as a real drop, driven by how far loading has come.
  load(p) {
    const text = p < .46 ? 'HOLD' : p < .6 ? '3' : p < .74 ? '2' : p < .88 ? '1' : 'LET GO', w = this.word.style, number = text.length === 1; if (this.word.textContent !== text) { this.word.textContent = text; this.word.className = 'build'; }
    w.opacity = 1; w.letterSpacing = '0'; w.fontStretch = (number ? 150 - 70 * ((p - .46) / .14 % 1) : text === 'HOLD' ? 150 - 100 * p / .46 : 50 + 60 * (p - .88) / .12) + '%'; w.transform = `translate(-50%,-50%) scale(${number ? 1.15 : 1})`;
  }

  place(stage) { this.tally.place(stage); this.shout.place(stage); const y = stage.lineAt() * 100; this.keys.forEach((k, i) => { k.style.left = stage.laneAt(i) * 100 + '%'; k.style.top = `calc(${y}% + clamp(26px, 6.2vh, 58px))`; }); this.early.style.top = `calc(${y}% - clamp(40px, 9vh, 90px))`; }

  update(now, judge, calm, counts) {
    const s = judge.state, b = s.build; this.tally.update(now, judge, calm); this.shout.update(now, judge, calm); $('hud').classList.toggle('calm', calm);
    const full = s.meter >= .5 && !judge.onFire(now) && !b; $('ready').hidden = !full;
    // The word squeezes while you hold and bursts wide on the drop.
    const w = this.word.style, age = now - this.said.from;
    if (b) { const p = sat((now - b.start) / (b.t - b.start)), count = counts[judge.nextDrop] || [], text = cue(b, now, count, this.last); if (this.said.text !== text || this.said.kind !== 'build') this.say(text, 'build', now);
      const go = text === this.last, number = text.length === 1, pop = Math.exp(-(now - this.said.from) * 11); w.opacity = b.held || go ? 1 : .55 + .45 * Math.sin(now * 14); w.letterSpacing = '0';
      w.fontStretch = (go ? 50 + 60 * sat(1 - (b.t - now) / .22) : number ? 150 - 70 * sat((now - this.said.from) / .5) : 150 - 100 * p * (b.held ? 1 : .3)) + '%'; w.transform = `translate(-50%,-50%) scale(${(number ? 1.15 : 1 + .1 * p) + (calm ? 0 : .22 * pop * (number || go))})`; }
    else if (this.said.kind === 'drop') { const k = 1 - Math.exp(-age * (calm ? 6 : 13)); w.fontStretch = 50 + 100 * k + '%'; w.opacity = sat(1.5 - age * 1.7); w.transform = `translate(-50%,-50%) scale(${(calm ? 1 : .8) + .45 * k + age * .12})`; w.letterSpacing = .02 + age * .05 + 'em'; if (age > 1) this.said.kind = ''; }
    else if (this.said.kind === 'miss') { w.fontStretch = '70%'; w.opacity = sat(1.6 - age * 1.3); w.transform = `translate(-50%,-50%) scale(.62)`; w.letterSpacing = '0'; if (age > 1.3) this.said.kind = ''; }
    else w.opacity = 0;
    this.early.style.opacity = sat(1 - (now - (this.hinted ?? -9)) * 2.6);
  }
}
