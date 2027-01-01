// Song time. The sound card is the boss, but its reports wobble, so the clock
// follows the computer's steady timer and leans gently towards the sound card.

const LEAN = .05, JUMP = .06;

export class SongClock {
  // read() returns what is being heard now: { context: seconds, performance: ms }
  constructor(read) {
    this.read = read;
    this.offset = 0;       // seconds the player hears late
    this.begin = 0;        // sound card time at which the song starts
    this.shift = null;     // sound card time minus computer time
    this.frozen = null;    // song time while paused
    this.waiting = 0;      // after a pause, ignore reports from before this moment
    this.last = -Infinity;
  }

  // `after`: ignore what the sound card reported before this moment.
  start(begin, after = 0) { this.begin = begin; this.shift = null; this.frozen = null; this.last = -Infinity; this.waiting = after; }

  sync(perf) {
    if (this.frozen !== null && !this.waiting) return;
    const r = this.read();
    if (!r || !Number.isFinite(r.context) || r.performance < this.waiting) return;
    const shift = r.context - r.performance / 1000;
    if (this.waiting) { this.waiting = 0; this.frozen = null; this.shift = null; }
    const miss = this.shift === null ? Infinity : shift - this.shift;
    this.shift = Math.abs(miss) > JUMP ? shift : this.shift + miss * LEAN;
  }

  // Song time at a moment on the computer's timer. Use for key presses.
  at(perf) {
    if (this.frozen !== null) return this.frozen;
    return this.shift === null ? -Infinity : perf / 1000 + this.shift - this.begin - this.offset;
  }

  // Song time for drawing. Never runs backwards.
  frame(perf) { return this.last = Math.max(this.last, this.at(perf)); }

  pause(perf) { if (this.frozen === null) this.frozen = this.frame(perf); }
  resume(perf) { if (this.frozen !== null) this.waiting = perf + .001; }
}
