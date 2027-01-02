// Turn the attacks that `analyze` found into notes for four difficulties. Made by Codex.
// Times stay on the recording. Beat and bar proximity only influence selection.
const ms = t => Math.round(t * 1000) / 1000;
const minHold = .35;

function distance(grid, t) {
  let lo = 0, hi = grid.length;
  while (lo < hi) {
    const i = (lo + hi) >>> 1;
    if (grid[i] < t) lo = i + 1; else hi = i;
  }
  return Math.min((grid[lo] ?? Infinity) - t, t - (grid[lo - 1] ?? -Infinity));
}

function attacks({hits, beats, bars, drops, seconds, bpm}) {
  const pool = [];
  for (const hit of hits) {
    const t = ms(hit.t);
    if (!(t >= .6 && t < seconds - .7 && hit.strength > 0)) continue;
    // Leave room to set the grip and to return the neck after a +400 ms swing.
    const next = drops.find(d => t < d.t + .52);
    const stop = next ? next.start - .4 : seconds - .45;
    if (t > stop) continue;
    const hold = Math.min(hit.hold || 0, stop - t, 3.5);
    const delta = distance(beats, t);
    const down = distance(bars, t) <= .05;
    const pulse = delta <= .05 ? 1 : Math.abs(delta - 30 / bpm) <= .045 ? .35 : 0;
    const score = .85 * hit.strength + pulse + (down ? .27 : 0)
      + (hold >= minHold ? .45 + .2 * Math.min(hold, 1) : 0);
    pool.push({t, band: hit.band, hold, score});
  }
  return pool;
}

// Thin from the most detailed chart down, so a familiar accent remains playable
// when moving up a level. Keep an anchor in quieter phrases before filling runs.
function select(pool, gap, limit) {
  const ranked = [...pool].sort((a, b) => b.score - a.score || a.t - b.t);
  const picked = [], bins = new Map();
  function take(hit, room) {
    const k = Math.floor(hit.t / gap + 1e-7), range = Math.ceil(room / gap);
    for (let i = k - range; i <= k + range; i++) {
      const other = bins.get(i);
      if (other && Math.abs(hit.t - other.t) < room - 1e-6) return;
    }
    bins.set(k, hit);
    picked.push(hit);
  }
  for (const room of [1.05, gap]) {
    for (const hit of ranked) {
      if (picked.length >= limit) break;
      take(hit, room);
    }
  }
  return picked.sort((a, b) => a.t - b.t);
}

// Map registers to relative positions in this recording. A bass-heavy mix
// should still reach the upper frets on its brighter attacks.
function finger(notes, fast, overlap) {
  const count = [0, 0, 0, 0, 0], used = [...count], end = count.map(() => -1);
  for (const n of notes) count[n.band]++;
  const center = count.map((n, i) =>
    (count.slice(0, i).reduce((a, b) => a + b, 0) + n / 2) * 5 / notes.length - .5);
  const rows = [];
  let heldUntil = -1;
  for (let i = 0; i < notes.length; i++) {
    const {t, band, hold} = notes[i], prev = rows[i - 1], next = notes[i + 1];
    const tick = prev ? t - prev[0] : Infinity;
    const quick = fast && tick <= .17;
    let best = Infinity, lane = 0;
    for (let j = 0; j < 5; j++) {
      if (t - end[j] < .125 || (quick && j === prev[1])) continue;
      const jump = prev ? j - prev[1] : 0;
      const rise = i ? band - notes[i - 1].band : 0;
      const motion = rise && jump * rise <= 0 ? .65 : 0;
      const stretch = Math.max(0, Math.abs(jump) - (tick < .28 ? 1 : 2));
      const balance = .18 * Math.max(-9, Math.min(9, used[j] - i / 5));
      const repeat = i > 1 && !jump && j === rows[i - 2][1] ? .8 : 0;
      const cost = .38 * Math.abs(j - center[band]) + motion + repeat
        + stretch * stretch * (tick < .28 ? .68 : .14) + balance;
      if (cost < best) { best = cost; lane = j; }
    }
    // At most one sustained finger. Easy releases before the next attack.
    // Normal can have a single accompanying tap. Harder levels let a ringing
    // note continue under a short run of other frets.
    let length = heldUntil > t ? 0 : hold;
    if (next) {
      const stop = next.t - t - .13;
      if (!overlap || (stop >= minHold && !fast)) length = Math.min(length, stop);
      else length = Math.min(length, (notes[i + 1 + overlap]?.t ?? Infinity) - t - .13);
    }
    length = length >= minHold ? ms(length) : 0;
    used[lane]++;
    end[lane] = t + length;
    if (length) heldUntil = end[lane];
    rows.push(quick ? [t, lane, length, 1] : [t, lane, length]);
  }
  return rows;
}

export function makeSong(meta, analysis) {
  const {seconds, bpm, beats, bars, kicks, drops, env} = analysis;
  const {id, title, credit, worlds, flip} = meta;
  const pool = attacks(analysis);
  const duration = seconds - drops.reduce((s, d) => s + d.t - d.start + .92, 0);
  const expert = select(pool, .093, Math.floor(duration * 6.5));
  if (expert.length < 32 || !drops.length) throw Error('Too few clear attacks to build a playable chart.');
  const hard = select(expert, .137, Math.floor(Math.min(duration * 4.3, expert.length * .82)));
  const normal = select(hard, .23, Math.floor(Math.min(duration * (bpm / 60 + .35), hard.length * .74)));
  const easy = select(normal, .475, Math.floor(Math.min(duration * 1.05, normal.length * .64)));
  const charts = {
    easy: finger(easy, false, 0), normal: finger(normal, false, 1),
    hard: finger(hard, true, 3), expert: finger(expert, true, 4),
  };
  const stops = [0, ...drops.map(d => d.t)].map((t, i) => ({
    t, world: worlds[i % worlds.length], palette: Math.floor(i / worlds.length) % 2,
  }));
  return {title, credit, audio: id + '.mp3', flip: flip || 'hex',
    seconds, bpm, beats, bars, kicks, drops, stops, env, charts};
}
