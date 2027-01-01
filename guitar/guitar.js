// Drop Everything • input only. Times are seconds on the game's song clock.
const GOOD = 0.110, GRACE = 0.060, EPS = 1e-8;
// Shared with the judge so it cannot miss a gate before the lift arrives.
export const SWING_WINDOW = .400;
const SWING = .12, CHAOS = .32, LOWER = .20;
const bit = i => 1 << i;

export class Guitar {
  constructor(judge, canTilt = true) {
    this.judge = judge;
    this.canTilt = canTilt;
    this.held = Array(5).fill(false);
    this.mask = this.direction = this.whammy = 0;
    this.resetTilt();
    this.pending = null;
    this.lastTap = -Infinity;
    this.tapMask = 0;
    this.rearm = false;
  }

  // Find one whole group. A chord cannot be partly hit. A sustain from
  // another group may stay down without blocking the next single note.
  match(t, fresh, picked) {
    const j = this.judge;
    const rows = j.notes;
    let best = null, distance = Infinity, sustaining = 0;
    for (let k = 0; k < 5; k++) {
      if (j.holding?.[k]?.state === 2) sustaining |= bit(k);
    }
    for (let i = j.next; i < rows.length;) {
      const n = rows[i];
      if (n.t > t + GOOD + EPS) break;
      let end = i, want = 0, open = true;
      while (end < rows.length && rows[end].t === n.t) {
        want |= bit(rows[end].lane);
        if (rows[end].state !== 0) open = false;
        end++;
      }
      const d = Math.abs(t - n.t);
      const exact = (this.mask & want) === want && !(this.mask & ~(want | sustaining));
      // A new finger may hammer on while a previous one is still down.
      // Neither a held fret, a release nor a multi-fret mash is a tap.
      const tap = !!n.white && end === i + 1 && fresh === want;
      if (open && d <= GOOD + EPS && d < distance && (picked ? exact : tap)) {
        best = [i, end];
        distance = d;
      }
      i = end;
    }
    if (!best) return false;
    for (let k = best[0]; k < best[1]; k++) j.hit(rows[k], t);
    this.lastTap = picked ? -Infinity : t;
    this.tapMask = this.mask;
    return true;
  }

  miss() {
    const p = this.pending;
    this.pending = null;
    if (p) this.judge.stray(p.t, p.lane);
  }

  // Call judge.advance(guitar.advance(t)) so a correctly timed pick stays
  // eligible for the remaining grace period, even at the late edge.
  advance(t) {
    if (!this.pending || !Number.isFinite(t)) return t;
    if (this.judge.dropNear(t)) this.pending = null;
    else if (t > this.pending.t + GRACE + EPS) this.miss();
    return this.pending ? Math.min(t, this.pending.t) : t;
  }

  resetTilt() {
    this.low = this.peak = this.gripAngle = null;
  }

  // Start at the player's actual neck angle. A stationary high guitar,
  // including the first packet after pause, is never a new gesture.
  lift(tilt, canTilt, gate, t) {
    if (!canTilt) { this.resetTilt(); return false; }
    if (!Number.isFinite(tilt) || tilt < 0 || tilt > 1) return false;
    const timing = gate && Math.abs(t - gate.t) <= SWING_WINDOW + EPS;
    if (!gate || this.judge.grip == null) this.gripAngle = tilt;
    else {
      this.gripAngle = Math.min(this.gripAngle ?? tilt, tilt);
      // A lift can start just before the window. At least half the
      // movement must still happen on the beat, even on a slow ascent.
      if (!timing) this.gripAngle = Math.max(this.gripAngle, tilt - SWING / 2);
    }
    const swing = timing && tilt - this.gripAngle >= SWING - EPS;

    // Keep Chaos latched through a gate swing, including its follow-through.
    if (this.peak != null) {
      this.peak = Math.max(this.peak, tilt);
      if (this.peak - tilt >= this.rearmBy - EPS) this.peak = null;
      this.low = tilt;
    }
    this.low = Math.min(this.low ?? tilt, tilt);
    const fire = this.peak == null && tilt - this.low >= CHAOS - EPS;
    if (swing || fire) {
      this.peak = tilt;
      // A small gate lift can return fully to rest without falling 20 points.
      this.rearmBy = swing ? SWING * .75 : LOWER;
    }
    return gate ? swing : fire;
  }

  report({ frets = 0, strum = 0, tilt, whammy = 0, connected = true, canTilt = this.canTilt }, t) {
    if (!connected) { this.letGo(t); return; }
    if (!Number.isFinite(t) || !Number.isInteger(frets) || frets < 0 || frets > 31 ||
        ![-1, 0, 1].includes(strum)) return;
    if (this.rearm) {
      if (frets || strum) return;
      this.rearm = false;
    }
    const j = this.judge;
    this.advance(t);
    const fresh = frets & ~this.mask, released = this.mask & ~frets;
    const stroke = strum !== 0 && strum !== this.direction;
    const gate = j.dropNear(t);
    const lift = this.lift(tilt, canTilt, gate, t);
    // Judge the grip that was already down. Real hardware can report the
    // swing and fingers coming off in the same packet. Never accept a
    // brand-new grip, a held-high neck or a strum as a swing.
    if (lift && gate && j.grip != null) j.release(t);
    this.mask = frets;
    this.direction = strum;
    this.whammy = Number.isFinite(whammy) ? Math.max(0, Math.min(1, whammy)) : 0;
    // Apply new fingers first so replacing one of four held frets in a
    // single hardware packet cannot momentarily release a drop.
    for (let i = 0; i < 5; i++) if (fresh & bit(i)) {
      this.held[i] = true;
      j.press(i, t);
    }
    for (let i = 0; i < 5; i++) if (released & bit(i)) {
      this.held[i] = false;
      j.up(i, t, !canTilt);
    }
    // A second swing or a late swing belongs to the gate, not to chaos.
    const previous = j.drops?.[j.nextDrop - 1], pendingDrop = j.drops?.[j.nextDrop];
    // An input can arrive before the game clock has marked a gate missed.
    const cooling = (previous && t <= previous.t + .55) ||
      (pendingDrop && t >= pendingDrop.t && t <= pendingDrop.t + .55);
    if (lift && !gate && !cooling) j.fire(t);
    if (gate) { this.pending = null; return; }

    // A pick up to 60 ms before a fret is still one gesture. Preserve the
    // pick timestamp for grading, without extending the ±110 ms hit window.
    if (this.pending && (fresh || released) && t >= this.pending.t - EPS) {
      if (this.match(this.pending.t, 0, true)) {
        this.pending = null;
        return;
      }
      // An earlier, mistimed pick should not block a valid finger-only note.
      if (fresh && !stroke && j.notes.some((n,i)=>i>=j.next && n.state===0 &&
          n.white && bit(n.lane)===fresh && Math.abs(t-n.t)<=GOOD+EPS)) this.miss();
    }
    if (stroke) {
      if (this.pending) this.miss();
      if (!fresh && this.tapMask === frets && t >= this.lastTap && t-this.lastTap <= GRACE + EPS) {
        this.lastTap = -Infinity;
        return;
      }
      if (this.match(t, 0, true)) return;
      if (fresh && this.match(t, fresh, false)) return;
      const lane = this.held.indexOf(true);
      this.pending = { t, lane: lane < 0 ? 0 : lane };
    } else if (fresh && !this.pending) {
      this.match(t, fresh, false);
    }
  }

  letGo(t) {
    // Do not call a scoring up() on a live gate. A disconnect is a
    // cancellation, even when it arrives exactly on the target time.
    const j = this.judge;
    this.held.fill(false);
    this.mask = this.direction = this.whammy = 0;
    this.lastTap = -Infinity;
    this.resetTilt();
    this.rearm = true;
    this.pending = null;
    if (typeof j.cancelGuitarInput === 'function') {
      j.cancelGuitarInput(t);
    } else {
      // Compatibility with the first playable's judge.
      j.keys?.fill(null);
      j.grip = null;
      if (j.state?.build) j.state.build.held = false;
      for (let i = 0; i < (j.holding?.length || 0); i++) {
        const n = j.holding[i];
        if (n && n.state === 2) n.state = 1;
        j.holding[i] = null;
      }
    }
  }
}
