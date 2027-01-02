// The big word during a build-up. It counts the last three beats, and only says
// LET GO (or SWING, on a guitar) once it really counts. People react about a fifth of a second
// after they see it, which puts them right on the drop.
import { DROP_GOOD } from './judge.js';

// Three, two, one: the beats before a drop, evenly spaced even where the band isn't.
export const countIn = (song, drop) => { const beat = 60 / song.bpm, three = song.beats.filter(t => t < drop.t - .2).at(-3), own = (drop.t - three) / 3, step = Math.abs(own / beat - 1) < .08 ? own : beat; return [3, 2, 1].map(k => drop.t - k * step); };

export function cue(build, now, count, last = 'LET GO') {
  if (build.landed) return 'YES';
  const left = build.t - now;
  if (left <= DROP_GOOD) return last;
  if (!build.held) return 'HOLD';
  const passed = count.filter(t => t <= now).length;
  return passed ? String(count.length + 1 - passed) : 'HOLD';
}
