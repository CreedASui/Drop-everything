// How many rows of notes each difficulty has. Every chart is made for five. Easy and Normal leave the orange row out, and their
// notes move into the other four so that the tune keeps its shape: where it goes up the notes go right, and where it goes down, left.
export const rowsFor = level => level === 'easy' || level === 'normal' ? 4 : 5;

const SETS = [[], [[0], [1], [2], [3]], [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]], [[0, 1, 2, 3]]], mean = list => list.reduce((a, b) => a + b, 0) / list.length, done = new WeakMap();

// Tries every way to spread the notes over four rows, and keeps the one that stays closest to the original.
function four(notes) {
  const groups = []; for (const n of notes) { const g = groups[groups.length - 1]; if (g && n[0] - g[0][0] < .005) g.push(n); else groups.push([n]); }
  let paths = [{ cost: 0, rows: null, free: [-9, -9, -9, -9], back: null }], was = null;
  for (const all of groups) {
    const g = [...all].sort((a, b) => a[1] - b[1]).slice(0, 4), t = g[0][0], near = was && t - was[0][0] < 2 ? t - was[0][0] < 1 ? 1 : .4 : 0, step = was ? Math.sign(mean(g.map(n => n[1])) - mean(was.map(n => n[1]))) : 0, next = [];
    for (const rows of SETS[g.length]) {
      let best = null; for (const p of paths) {
        if (rows.some(r => t - p.free[r] < .12 - 1e-9)) continue;      // a long note is still held there
        const went = p.rows ? Math.sign(mean(rows) - mean(p.rows)) : step, cost = p.cost + rows.reduce((a, r, i) => a + (r - g[i][1] * .75) ** 2, 0) + near * (went === step ? 0 : went === 0 ? 1.5 : step === 0 ? 3 : 4); if (!best || cost < best.cost) best = { cost, rows, from: p };
      }
      if (best) { const free = [...best.from.free]; rows.forEach((r, i) => { free[r] = t + g[i][2]; }); next.push({ cost: best.cost, rows, free, back: best.from, g }); }
    }
    if (next.length) { paths = next; was = g; }
  }
  const out = []; for (let p = paths.reduce((a, b) => a.cost <= b.cost ? a : b); p.back; p = p.back) out.push(p.g.map(([t, , hold, white], i) => [t, p.rows[i], hold, ...(white ? [+!p.back.rows?.includes(p.rows[i])] : [])]));      // a note in the same row as the one before needs a strum
  return out.reverse().flat();
}

// The notes of a song at a difficulty: [time, row, how long it is held, 1 if a guitar needs no strum for it].
export function chartOf(song, level) { const notes = song.charts[level]; if (rowsFor(level) === 5) return notes; if (!done.has(notes)) done.set(notes, four(notes)); return done.get(notes); }
