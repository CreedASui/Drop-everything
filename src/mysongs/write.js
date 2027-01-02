// From what the guitars play (see guitars.js) to what the player presses. Made by Claude.
// The rules are the ones that people follow who write such charts by hand. Expert is the real part: every note of the guitar is there. Power chords are
// two notes, and single notes follow the tune: where it goes up, the hand goes right. A riff that comes back is played the same way every time. Notes that
// are too fast for one finger take turns on two lanes, and need no strum on a guitar. The easier levels keep the notes that carry the song.
const LEVELS = ['easy', 'normal', 'hard', 'expert'], LANES = 5;
const BEFORE = .4, AFTER = .52, FIRST = .6, LAST = .5;      // room around a gate for the grip and the swing, and at the start and the end of a song
const LEAST = .047, RELEASE = .13, HOLD = .35;              // notes closer together than this are one. A long line ends this long before the next note, and is at least this long
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), middle = v => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };

// Only notes outside of the gates, one at a time. Of two that are too close the clearer one stays.
function usable(notes, { drops, seconds }) {
  const out = []; for (const n of [...notes].sort((a, b) => a.t - b.t)) {
    if (n.t < FIRST || n.t > seconds - LAST || drops.some(d => n.t > d.start - BEFORE && n.t < d.t + AFTER)) continue;
    const last = out[out.length - 1]; if (last && n.t - last.t < LEAST) { if (n.w > last.w) out[out.length - 1] = { ...n }; } else out.push({ ...n });
  }
  return out;
}

// Where these notes rest for more than two bars, `others` play. So there is always something to do, even in a part without guitars.
function fill(notes, others, { bars, drops, seconds }) {
  const bar = middle(bars.slice(1).map((t, i) => t - bars[i])) || 2, rest = Math.max(1.8, 1.6 * bar), out = [], edge = .45 * bar; let from = 0;
  const walls = drops.map(d => [d.start - BEFORE, d.t + AFTER]), add = (a, b) => { const cuts = [a]; for (const [x, y] of walls) if (x > a && y < b) cuts.push(x, y); else if (x <= a && y > a) cuts[0] = Math.min(y, b); cuts.push(b); for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > rest) out.push(...others.filter(n => n.t > cuts[i] + edge && n.t < cuts[i + 1] - edge)); };
  for (const n of notes) { add(from, n.t); out.push(n); from = n.t; } add(from, seconds); return out.sort((a, b) => a.t - b.t);
}

// How each note stands out: compared with the music around it, and by its place in the bar.
function weigh(notes, { bars }) {
  for (let i = 0, a = 0, b = 0; i < notes.length; i++) {
    const n = notes[i]; while (n.t - notes[a].t > 1.6) a++; while (b < notes.length && notes[b].t - n.t < 1.6) b++;
    n.accent = (n.loud || 1) / Math.max(.2, middle(notes.slice(a, b).map(x => x.loud || 1))); n.start = !i || n.t - notes[i - 1].t > .75; n.down = bars.some(t => Math.abs(t - n.t) < .05);
  }
  return notes;
}

// The notes for an easier level: as many as its player can keep up with, and the ones that matter most.
function thin(notes, level) {
  const gap = [.50, .27, .135][level], ease = [.84, .44, .215][level], most = [2, 4, 6][level], base = [.30, .30, .34][level];
  const worth = notes.map(n => base + .5 * (n.w - .6) + [.42, .20, 0][n.place ?? 2] * [1.25, 1, .8][level] + .28 * clamp(n.accent - 1, -.6, 1) + .22 * Math.min(1, n.ring || 0) + (n.start ? .22 : 0) + (n.down ? .15 : 0));
  // The best way through the song: it gains what every note is worth, and pays for notes that come quickly after each other.
  const sum = new Float64Array(notes.length), from = new Int32Array(notes.length).fill(-1); let far = 0, top = -1, best = -1;
  for (let i = 0; i < notes.length; i++) {
    const t = notes[i].t; while (far < i && t - notes[far].t >= ease) { if (top < 0 || sum[far] > sum[top]) top = far; far++; }
    let gain = top < 0 ? 0 : sum[top], back = top; for (let j = far; j < i; j++) { const d = t - notes[j].t; if (d < gap - 1e-6) break; const v = sum[j] - .34 * ((ease - d) / (ease - gap)) ** 2; if (v > gain) { gain = v; back = j; } }
    sum[i] = gain + worth[i]; from[i] = back; if (best < 0 || sum[i] > sum[best]) best = i;
  }
  const keep = []; for (let i = best; i >= 0; i = from[i]) keep.push({ ...notes[i], worth: worth[i] }); keep.reverse();
  for (let i = most; i < keep.length; i++) if (keep[i].t - keep[i - most].t < .999) { let weak = i - most; for (let j = weak + 1; j <= i; j++) if (keep[j].worth < keep[weak].worth) weak = j; keep.splice(weak, 1); i--; }
  return keep;
}

// Which notes are two at once: power chords of the riff, long notes that matter, and the hardest hits inside of a fast run.
function pair(notes, level) {
  const slow = [9, .50, .215, .135][level]; if (slow > 5) return notes; let last = -9;
  notes.forEach((n, i) => {
    const a = n.t - (notes[i - 1]?.t ?? -9), b = (notes[i + 1]?.t ?? 1e9) - n.t, near = Math.min(a, b), chord = n.notes >= 2;
    const power = chord && n.low && near >= slow - .004 && n.accent > [9, .95, .75, .62][level], long = chord && b > .42 && a >= slow && (n.ring || 0) > .3 && (n.down || n.accent > 1.15), hit = level > 1 && chord && n.place === 0 && near > .062 && a < slow && n.accent > 1.22 && n.t - last > .26;
    if (power || long || hit) { n.two = power || hit ? 2 : 1; last = n.t; }
  });
  return notes;
}

// Every note gets its lanes. All ways to play the song are compared, and the one that follows the tune best with the calmest hand wins.
const ONE = Array.from({ length: LANES }, (_, i) => [i]), TWO = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 2], [1, 3], [2, 4], [0, 3], [1, 4]], mean = s => s.length > 1 ? (s[0] + s[1]) / 2 : s[0];
function finger(notes, level, bars) {
  const n = notes.length; if (!n) return [];
  // Where a pitch lies among the pitches around it, from 0 for the lowest lane to 4 for the highest.
  const goal = new Float64Array(n); for (let i = 0, a = 0, b = 0; i < n; i++) {
    while (notes[i].t - notes[a].t > 2.6) a++; while (b < n && notes[b].t - notes[i].t < 2.6) b++; const p = notes[i].pitch; if (p == null) { goal[i] = notes[i].low ? 1 : 2.4; continue; }
    let under = 0, same = 0, all = 0, lo = 999, hi = -999; for (let j = a; j < b; j++) { const q = notes[j].pitch; if (q == null) continue; all++; lo = Math.min(lo, q); hi = Math.max(hi, q); if (q < p - .5) under++; else if (q < p + .5) same++; }
    const rank = (under + same / 2) / all, high = hi > lo ? (p - lo) / (hi - lo) : .5; goal[i] = hi - lo < 1 ? notes[i].low ? 1.2 : 2 : clamp(4.6 * (.5 * rank + .5 * high) - .3, 0, 4);
  }
  const way = (goals, sure) => {
    let cost = null, before = null; const back = [];
    for (let i = 0; i < n; i++) {
      const sets = notes[i].two ? TWO : ONE, now = new Float64Array(sets.length), links = new Int8Array(sets.length), dt = i ? notes[i].t - notes[i - 1].t : 9, p = notes[i].pitch, q = i ? notes[i - 1].pitch : null, step = p == null || q == null ? 0 : Math.sign(p - q) * (Math.abs(p - q) > .5), known = p != null && q != null;
      for (let s = 0; s < sets.length; s++) {
        const set = sets[s], at = mean(set), aim = set.length > 1 ? clamp(goals[i], .5, 3.5) : goals[i]; let own = (sure[i] ? 1.5 : .5) * Math.abs(at - aim) + (set.length > 1 ? .4 * Math.abs(set[1] - set[0] - notes[i].two) : 0), best = Infinity, link = 0;
        if (!before) best = 0; else for (let k = 0; k < before.length; k++) {
          const was = before[k], move = at - mean(was), away = Math.abs(move), again = set.some(l => was.includes(l)); let c = cost[k];
          if (again) c += dt < .108 ? 9 : dt < .135 ? 3.2 : dt < .165 ? 1.2 : dt < .2 ? .3 : 0;
          if (dt < 1.2 && known) c += step ? Math.sign(move) === step ? 0 : move ? 1.5 : .85 : away ? .35 + .15 * away : 0;
          if (away > 1) c += (away - 1) ** 2 * (dt < .12 ? .42 : dt < .26 ? .16 : .04);
          if (c < best) { best = c; link = k; }
        }
        now[s] = best + own; links[s] = link;
      }
      cost = now; before = sets; back.push([sets, links]);
    }
    let k = cost.indexOf(Math.min(...cost)); const out = new Array(n); for (let i = n - 1; i >= 0; i--) { out[i] = back[i][0][k]; k = back[i][1][k]; } return out;
  };
  let lanes = way(goal, new Uint8Array(n));
  // A bar that came before, with the same notes at the same places, is played the same way again.
  const rows = []; let b = 0; notes.forEach((x, i) => { while (b + 1 < bars.length && bars[b + 1] <= x.t + .03) b++; const long = (bars[b + 1] ?? bars[b] + 2) - bars[b]; (rows[b] ||= new Map()).set(Math.round((x.t - bars[b]) / long * 48), i); });
  const again = goal.slice(), sure = new Uint8Array(n); let found = 0;
  for (let k = 1; k < rows.length; k++) { const mine = rows[k]; if (!mine || mine.size < 3) continue; for (let j = 0; j < k; j++) { const old = rows[j]; if (!old || Math.abs(old.size - mine.size) > 2) continue; let same = 0; const twins = []; for (const [at, i] of mine) { const o = old.get(at) ?? old.get(at - 1) ?? old.get(at + 1); if (o !== undefined && (notes[o].pitch === notes[i].pitch || notes[o].pitch == null || notes[i].pitch == null) && !!notes[o].two === !!notes[i].two) { same++; twins.push([i, o]); } } if (same < .72 * Math.max(old.size, mine.size)) continue; for (const [i, o] of twins) { again[i] = sure[o] ? again[o] : mean(lanes[o]); sure[i] = 1; if (!sure[o]) { again[o] = mean(lanes[o]); sure[o] = 1; } found++; } break; } }
  if (found) lanes = way(again, sure);
  const out = []; notes.forEach((x, i) => {
    const next = notes[i + 1]?.t ?? 1e9, gap = i ? x.t - notes[i - 1].t : 9, room = Math.min(next - RELEASE, x.until ?? 1e9) - x.t, long = Math.min(x.ring || 0, room, 3.5), hold = long >= HOLD ? Math.floor(long * 1000) / 1000 : 0, t = Math.round(x.t * 1000) / 1000;
    const free = level >= 2 && lanes[i].length === 1 && gap <= .172 && !lanes[i - 1].includes(lanes[i][0]); for (const lane of lanes[i]) out.push(free ? [t, lane, hold, 1] : [t, lane, hold]);
  });
  return out;
}

// All four levels for one guitar. `others` are notes for the places where it rests.
export function write(notes, time, others = []) {
  const { drops, seconds, bars } = time, all = weigh(fill(usable(notes, time), usable(others, time), time), time), charts = {};
  for (const n of all) { const gate = drops.find(d => d.start - BEFORE > n.t); n.until = Math.min(gate ? gate.start - BEFORE : 1e9, seconds - LAST + .1); }
  let list = all; for (let level = 3; level >= 0; level--) { if (level < 3) list = thin(list, level); charts[LEVELS[level]] = finger(pair(list.map(n => ({ ...n, two: 0 })), level), level, bars); }
  return charts;
}
