// Decides what every key press is worth. Knows nothing about drawing or sound.
// Other modules read `state` and drain `events`.
import { LANES } from './lanes.js';
import { chartOf, rowsFor } from './rows.js';
import { SWING_WINDOW } from '../guitar/guitar.js';

export const PERFECT = .045, GOOD = .110;
export const DROP_PERFECT = .090, DROP_GOOD = .220;   // provisional until Codex measures real hands
const ENOUGH = 3;          // lanes that must be down to count as holding everything
const GRIP = .35, SWING_GRIP = .20;          // how long before the drop the player must have hold, and how long when the guitar has to swing
const FIRE_SECONDS = 8, RUN = 10, MORE = 1, MOST = 4;      // how long a full meter of chaos lasts. Every ten notes in a row add a second to it, four at most

export class Judge {
  constructor(song, level) {
    this.rows = rowsFor(level);             // four on Easy and Normal, and the fifth key does nothing there
    this.notes = chartOf(song, level).map(([t, lane, hold, white]) => ({ t, lane, hold, white: !!white, state: 0 }));     // white notes don't need a strum on guitar
    this.drops = song.drops.map(d => ({ ...d, result: null }));
    this.events = [];
    this.keys = new Array(LANES).fill(null);      // when each lane went down
    this.grip = null;                       // when enough lanes went down together
    this.holding = new Array(LANES).fill(null);
    this.next = 0;
    this.nextDrop = 0;
    this.spared = 0;                        // notes that were free to skip, and were skipped
    this.fireUntil = -99;
    this.chaos = null;                      // the newest one: { from, until, run: notes in a row since it started, more: seconds they added, points: what it earned, over, last: the one before }
    this.tilt = false;                      // does a drop take a swing of the guitar? That gets more room than letting go.
    this.opened = false;                    // has any drop landed yet?
    this.grace = -9;                        // until this moment, extra presses cost nothing
    this.state = { score: 0, streak: 0, best: 0, mult: 1, color: 0, meter: 0, perfect: 0, good: 0, missed: 0, dropsHit: 0, dropsPerfect: 0, build: null };
  }

  emit(type, t, extra) { this.events.push({ type, t, ...extra }); }
  onFire(t) { return t < this.fireUntil; }
  held() { return this.keys.reduce((n, k) => n + (k !== null), 0); }

  pay(points, t) {
    const got = Math.round(points * this.state.mult), paid = Math.round(points * this.state.mult * (this.onFire(t) ? 2 : 1)); this.state.score += paid;
    if (paid > got) this.chaos.points += paid - got;
  }

  setStreak(n, t) {
    const s = this.state, before = s.mult;
    s.streak = n; s.best = Math.max(s.best, n);
    s.mult = n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : 1;      // every ten notes in a row
    if (s.mult > before) this.emit('tier', t, { mult: s.mult });
    if (this.onFire(t)) this.keepUp(n, t);
  }

  // Playing well makes chaos last longer.
  keepUp(n, t) {
    const c = this.chaos; c.run = n ? c.run + 1 : 0;
    if (!n || c.run % RUN || c.more >= MOST || c.over) return;
    c.more += MORE; c.until = this.fireUntil += MORE; this.emit('more', t, { until: c.until });
  }

  breakStreak(t) {
    const s = this.state;
    if (s.streak >= 10) this.emit('broke', t, { streak: s.streak });
    this.setStreak(0, t);
    if (s.color > .35) s.color = Math.max(.35, s.color - .25);
  }

  get room() { return (this.tilt ? SWING_WINDOW : DROP_GOOD) + 1e-9; }
  dropNear(t) {
    const d = this.drops[this.nextDrop];
    return d && t >= d.start - .25 && t <= d.t + this.room ? d : null;
  }
  // The drop that the picture is about. One that landed early stays until the beat, because the world flips with the music.
  get showing() { return this.drops[this.nextDrop - (this.state.build?.landed ? 1 : 0)]; }

  // A lane goes down without playing anything. That's all a guitar fret does.
  press(lane, t) {
    if (this.keys[lane] !== null || lane >= this.rows) return false;
    this.keys[lane] = t;
    if (this.held() === ENOUGH) this.grip = t;
    if (this.dropNear(t)) this.readGrip();
    return true;
  }

  // A key or button: goes down and plays the nearest note in its lane.
  down(lane, t) {
    if (!this.press(lane, t) || this.dropNear(t)) return;
    let best = null;
    for (let i = this.next; i < this.notes.length && this.notes[i].t <= t + GOOD + 1e-9; i++) {
      const n = this.notes[i], off = Math.abs(t - n.t);
      if (n.state === 0 && n.lane === lane && off <= GOOD + 1e-9 && (!best || off < Math.abs(t - best.t))) best = n;
    }
    if (best) this.hit(best, t); else this.stray(t, lane);
  }

  // A press or a strum that hit nothing. It only counts when there was a note close by.
  stray(t, lane) {
    if (t <= this.grace) return;
    for (let i = this.next; i < this.notes.length && this.notes[i].t <= t + .5; i++)
      if (this.notes[i].state === 0) { this.emit('stray', t, { lane }); this.breakStreak(t); return; }
  }

  hit(n, t) {
    const s = this.state, perfect = Math.abs(t - n.t) <= PERFECT + 1e-9;
    n.state = n.hold ? 2 : 1;
    if (n.hold) this.holding[n.lane] = n;
    perfect ? s.perfect++ : s.good++;
    this.setStreak(s.streak + 1, t);
    this.pay(perfect ? 100 : 60, t);
    s.meter = Math.min(1, s.meter + (perfect ? 1 / 40 : 1 / 80));
    s.color = Math.min(this.opened ? 1 : .3, s.color + 1 / 24);
    this.emit('hit', t, { lane: n.lane, perfect, hold: n.hold, off: t - n.t });
  }

  finishHold(n, t) {
    this.holding[n.lane] = null;
    const whole = t >= n.t + n.hold - .12;
    n.state = 1;
    this.pay(120 * (whole ? n.hold : Math.max(0, t - n.t)), t);
    this.emit(whole ? 'held' : 'letgo', t, { lane: n.lane });
  }

  // On a guitar, `canRelease` is false: letting go of the frets isn't enough there, the guitar has to swing.
  up(lane, t, canRelease = true) {
    if (this.keys[lane] === null) return;
    const before = this.held();
    this.keys[lane] = null;
    if (this.holding[lane]) this.finishHold(this.holding[lane], t);
    if (before !== ENOUGH) return;
    if (canRelease) this.release(t); else { this.grip = null; this.readGrip(); }
  }

  // The keys are gone, but the player didn't let go: the game was paused, or a controller was unplugged.
  letGo(t) {
    for (const n of this.holding) if (n) n.state = 1;
    this.holding.fill(null); this.keys.fill(null); this.grip = null; this.readGrip(); this.grace = t + .1;      // playing along with notes that were already judged is free
  }

  cancelGuitarInput(t) { this.letGo(t); }

  // Play on from a few seconds earlier. Whatever was already judged stays judged.
  rewind(t) { const b = this.state.build; if (b && t < b.start) this.state.build = null; }

  // The player stopped holding everything, or swung the guitar.
  release(t) {
    const since = this.grip, d = this.dropNear(t);
    if (since === null) return;
    this.grip = null;
    if (!d || t < d.start) return;
    const off = t - d.t;
    const early = t < d.t - this.room;
    if (early && this.held() >= ENOUGH) { this.grip = since; return; }      // swung too early, but still holding on
    if (early) { this.state.build && (this.state.build.held = false); this.emit('slip', t); return; }
    if (since > d.t - (this.tilt ? SWING_GRIP : GRIP)) return;         // grabbed too late, so this was only a tap
    this.land(d, t, Math.abs(off) <= DROP_PERFECT + 1e-9 ? 'perfect' : 'good', off);
  }

  land(d, t, result, off = 0) {
    const s = this.state;
    d.result = result; this.nextDrop++; s.build = result !== 'miss' && t < d.t ? { start: d.start, t: d.t, held: true, landed: true } : null;
    if (result !== 'miss' && off > DROP_GOOD) this.spare(t + .25);
    if (result === 'miss') { s.color = 0; this.setStreak(0, t); }
    else {
      s.dropsHit++; this.opened = true; s.color = 1;
      if (result === 'perfect') { s.dropsPerfect++; s.meter = Math.min(1, s.meter + .25); }
      this.setStreak(s.streak + 1, t);
      this.pay(result === 'perfect' ? 2500 : 1500, t);
    }
    this.emit('drop', t, { result, off, index: this.nextDrop - 1, at: d.t });
  }

  // A late swing leaves little time for the notes right after it. They can still be played, but skipping them is free.
  spare(until) {
    for (let i = this.next; i < this.notes.length && this.notes[i].t < until; i++) if (this.notes[i].state === 0) { this.notes[i].free = true; this.grace = this.notes[i].t + GOOD; }
  }

  readGrip() {
    const b = this.state.build;
    if (b && !b.landed) b.held = this.grip !== null;
  }

  advance(t) {
    while (this.next < this.notes.length && this.notes[this.next].t + GOOD < t) {
      const n = this.notes[this.next++];
      if (n.state === 0 && n.free) { n.state = -1; this.spared++; } else if (n.state === 0) { n.state = -1; this.state.missed++; this.emit('miss', t, { lane: n.lane }); this.breakStreak(t); }
    }
    for (const n of this.holding) if (n && t >= n.t + n.hold) this.finishHold(n, n.t + n.hold);
    if (this.state.build?.landed && t >= this.state.build.t) this.state.build = null;
    const c = this.chaos; if (c && !c.over && t >= c.until) { c.over = true; this.emit('over', t, { at: c.until, points: c.points }); }
    const d = this.drops[this.nextDrop];
    if (!d) return;
    if (t > d.t + this.room) this.land(d, t, 'miss');
    else if (t >= d.start) {
      if (!this.state.build) { this.state.build = { start: d.start, t: d.t, held: false }; this.emit('build', t, { start: d.start, at: d.t }); }
      this.readGrip();
    }
  }

  fire(t) {
    const s = this.state;
    if (s.meter < .5 || this.onFire(t)) return false;
    this.fireUntil = t + FIRE_SECONDS * s.meter;
    this.chaos = { from: t, until: this.fireUntil, run: 0, more: 0, points: 0, over: false, last: this.chaos && { from: this.chaos.from, until: this.chaos.until } };
    s.meter = 0;
    this.emit('fire', t, { until: this.fireUntil });
    return true;
  }

  // Waving a held line with the whammy bar fills the meter a little.
  shake(amount) { if (amount > 0) this.state.meter = Math.min(1, this.state.meter + amount * .1); }

  grade() {
    const s = this.state, worth = this.notes.length - this.spared + 4 * this.drops.length;
    const got = s.perfect + .7 * s.good + 4 * s.dropsPerfect + 3 * (s.dropsHit - s.dropsPerfect);
    const accuracy = worth ? got / worth : 0;
    return { accuracy, letter: accuracy >= .95 ? 'S' : accuracy >= .85 ? 'A' : accuracy >= .7 ? 'B' : accuracy >= .5 ? 'C' : 'D' };
  }
}
