// The big word during a build-up. It counts the last three beats, and only says
// LET GO once letting go really counts. People react about a fifth of a second
// after they see it, which puts them right on the drop.
import { DROP_GOOD } from './judge.js';

// The three beats before a drop.
export const countIn = (song, drop) => song.beats.filter(t => t < drop.t - .2).slice(-3);

export function cue(build, now, count) {
  const left = build.t - now;
  if (left <= DROP_GOOD) return 'LET GO';
  if (!build.held) return 'HOLD';
  const passed = count.filter(t => t <= now).length;
  return passed ? String(count.length + 1 - passed) : 'HOLD';
}
