import { LANES } from './lanes.js';

// Plays a perfect run. Used for "Watch it play itself" and for testing.

export class Autoplay {
  // `from`: where in the song to start, after a pause.
  constructor(judge, from = -9) {
    const acts = [];
    for (const n of judge.notes) acts.push([n.t, 1, n.lane], [n.t + (n.hold || .06), 0, n.lane]);
    for (const d of judge.drops) for (let lane = 0; lane < LANES; lane++) acts.push([Math.max(d.start + .06, Math.min(from, d.t - .5)) + lane * .01, 1, lane], [d.t + lane * .003, 0, lane]);
    this.acts = acts.filter(a => a[0] >= from).sort((a, b) => a[0] - b[0] || a[1] - b[1]); this.i = 0; this.judge = judge;
  }
  run(now) {
    const j = this.judge;
    while (this.i < this.acts.length && this.acts[this.i][0] <= now) { const [t, down, lane] = this.acts[this.i++]; j.advance(t); down ? j.down(lane, t) : j.up(lane, t); }
    const d = j.drops[j.nextDrop]; if (j.state.meter >= 1 && (!d || now < d.start - 4)) j.fire(now);
  }
}
