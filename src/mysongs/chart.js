// Turns what `analyze` heard into notes for four difficulties. Made by Codex.
// Build directly from the recorded attacks. Beat positions are evidence for
// choosing a hit, never a replacement for its timestamp.
const clamp = x => Math.max(0, Math.min(1, x));
const minHold = .35, release = .13;
const levels = ['easy', 'normal', 'hard', 'expert'];

function nearest(grid, t) {
  let a = 0, b = grid.length;
  while (a < b) {
    const m = (a + b) >>> 1;
    if (grid[m] < t) a = m + 1; else b = m;
  }
  return a && (a === grid.length || t - grid[a - 1] <= grid[a] - t) ? a - 1 : a;
}

function attacks({hits, beats, bars, drops, seconds, bpm}) {
  const pool = [];
  for (const hit of hits) {
    const {t} = hit;
    if (!(t >= .6 && t < seconds - .7 && hit.strength > 0)) continue;
    // Leave time for the grip and the return after a late +400 ms swing.
    const gate = drops.find(d => t < d.t + .52);
    const fence = gate ? gate.start - .4 : seconds - .45;
    if (t > fence) continue;
    const strength = clamp(hit.strength);
    const confidence = clamp(hit.confidence ?? strength);
    const pitch = Number.isFinite(hit.pitch) ? hit.pitch : null;
    const band = hit.band ?? 2;
    const bass = clamp(hit.bass ?? (band === 0 ? .65 : 0));
    // Legacy hits have no pitch property, but their hold already followed
    // a spectral ridge. An explicit null means no ringing voice was found.
    const tail = pitch != null || hit.pitch === undefined ? hit.hold || 0 : 0;
    const hold = Math.min(tail, fence - t, 3.5);
    const power = .6 * strength + .4 * confidence;
    if (power < .19 || (strength < .14 && confidence < .55)) continue;

    const i = nearest(beats, t), delta = t - beats[i];
    const j = delta < 0 ? i - 1 : i + 1;
    const period = Math.abs(beats[j] - beats[i]) || 60 / bpm;
    const dt = Math.abs(delta), window = Math.min(.062, period * .14);
    const pulse = clamp(1 - (dt / window) ** 2);
    const half = clamp(1 - ((dt - period / 2) / window) ** 2);
    const bar = bars[nearest(bars, t)];
    const down = Math.abs(bar - t) <= window;
    const back = Math.abs(Math.abs(bar - t) / period - 2) < .16;
    pool.push({t, pitch, band, bass, hold, power, confidence, period,
      pulse, half, down, back});
  }
  pool.sort((a, b) => a.t - b.t);

  // Compare each attack with its own phrase. This lets a quiet solo compete
  // with the rest of the song without promoting bleed beneath a loud riff.
  for (let i = 0; i < pool.length; i++) {
    const n = pool[i], radius = 4 * n.period;
    let peak = .44;
    for (let j = i; j >= 0 && n.t - pool[j].t <= radius; j--) peak = Math.max(peak, pool[j].power);
    for (let j = i + 1; j < pool.length && pool[j].t - n.t <= radius; j++) peak = Math.max(peak, pool[j].power);
    const relative = n.power / peak;
    const sustain = n.hold >= minHold ? .23 + .15 * Math.min(1, n.hold) : 0;
    const tone = n.pitch == null ? 0 : .15 * n.confidence;
    const entrance = !i || n.t - pool[i - 1].t > 1.5 * n.period;
    n.voice = .63 * n.power + .37 * relative + tone + sustain + (entrance ? .12 : 0);
    n.accent = n.pulse * (1 + .2 * n.bass + (n.down ? .35 : n.back ? .12 : 0));
  }
  return pool;
}

// Subsets from Expert down make the main accents familiar on every chart.
// Find a maximum-weight path through the real attacks. Two nearby weak clicks
// should lose to a single clear note between them. Penalize clusters smoothly
// before the hard timing cutoff, and leave space where the recording rests.
function select(input, level, duration) {
  const gap = [.425, .218, .137, .093][level];
  const comfort = [.74, .405, .244, .178][level];
  const maxRate = [1.42, 2.78, 4.3, 6.4][level];
  const cap = Math.max(1, Math.floor(Math.min(duration * maxRate,
    input.length * [.67, .77, .86, 1][level])));
  const pool = [], values = [];
  for (const n of input) {
    // Never turn a faint transient into a note just because it is on a beat.
    if (n.voice < [.41, .34, .30, .25][level]) continue;
    const accent = n.accent * [.64, .5, .34, .24][level];
    const upbeat = n.half * [0, .1, .13, .12][level];
    const score = n.voice + accent + upbeat - [.72, .635, .53, .405][level];
    if (score > 0) { pool.push(n); values.push(score); }
  }
  // Store the best completed prefix, plus one alternative for each hit in
  // the short transition window. Outside the window the full prefix is free.
  const sums = new Float64Array(pool.length), links = new Int32Array(pool.length);
  let prefix = -1, anchor = 0, best = -1;
  for (let i = 0; i < pool.length; i++) {
    const t = pool[i].t;
    while (anchor < i && t - pool[anchor].t >= comfort) {
      if (prefix < 0 || sums[anchor] > sums[prefix]) prefix = anchor;
      anchor++;
    }
    let cost = prefix < 0 ? 0 : sums[prefix], prev = prefix;
    for (let j = anchor; j < i; j++) {
      const dt = t - pool[j].t;
      if (dt < gap - 1e-8) break;
      const pressure = (comfort - dt) / (comfort - gap);
      const value = sums[j] - .32 * pressure ** 2;
      if (value > cost) { cost = value; prev = j; }
    }
    sums[i] = cost + values[i];
    links[i] = prev;
    if (best < 0 || sums[i] > sums[best]) best = i;
  }
  const picked = [];
  for (let i = best; i >= 0; i = links[i]) picked.push({...pool[i], weight: values[i]});
  picked.reverse();

  // Thin the busiest passages first. Re-evaluate neighboring space on each
  // pass so equal-strength eighths cannot all vanish from one end of a song.
  const limit = [2, 4, 6, 9][level];
  for (let i = limit; i < picked.length; i++) {
    if (picked[i].t - picked[i - limit].t >= .9999) continue;
    let weakest = i - limit;
    for (let j = weakest + 1; j <= i; j++) if (picked[j].weight < picked[weakest].weight) weakest = j;
    picked.splice(weakest, 1);
    i--;
  }
  while (picked.length > cap) {
    const trim = picked.map((n, i) => {
      const left = n.t - (picked[i - 1]?.t ?? -Infinity);
      const right = (picked[i + 1]?.t ?? Infinity) - n.t;
      return {i, score: n.weight + .65 * Math.min(2, (left + right) / (2 * comfort))};
    }).sort((a, b) => a.score - b.score);
    const removed = new Set();
    for (const {i} of trim) {
      if (picked.length - removed.size <= cap) break;
      if (!removed.has(i - 1) && !removed.has(i + 1)) removed.add(i);
    }
    let count = 0;
    for (let i = 0; i < picked.length; i++) if (!removed.has(i)) picked[count++] = picked[i];
    picked.length = count;
  }
  return picked;
}

function finger(notes, level) {
  const rows = [], free = [-1,-1,-1,-1,-1], used = [0,0,0,0,0];
  const bands = [0,0,0,0,0];
  for (const n of notes) bands[n.band]++;
  const center = bands.map((count, i) =>
    (bands.slice(0, i).reduce((a,b) => a+b, 0) + count / 2) * 5 / notes.length - .5);
  let heldUntil = -1;
  for (let i = 0; i < notes.length; i++) {
    const {t, band, pitch, hold} = notes[i], prev = rows[i - 1];
    const tick = prev ? t - prev[0] : Infinity;
    const quick = level >= 2 && tick <= .185;
    let target = center[band];
    if (pitch != null) {
      const local = [];
      for (let j = i; j >= 0 && t - notes[j].t < 3; j--) if (notes[j].pitch != null) local.push(notes[j].pitch);
      for (let j = i+1; j < notes.length && notes[j].t - t < 3; j++) if (notes[j].pitch != null) local.push(notes[j].pitch);
      local.sort((a,b) => a-b);
      const span = Math.max(7, local.at(-1) - local[0]);
      const contour = 2 + 4 * (pitch - local[local.length >> 1]) / span;
      target = .25 * target + .75 * Math.max(0, Math.min(4, contour));
    }
    const last = notes[i - 1];
    const melodic = pitch != null && last?.pitch != null;
    const rise = melodic ? pitch - last.pitch : band - (last?.band ?? band);
    let best = Infinity, lane;
    for (let j = 0; j < 5; j++) {
      if (free[j] > t + 1e-9 || (quick && j === prev[1])) continue;
      const jump = prev ? j - prev[1] : 0;
      const motion = rise && jump * rise <= 0 && tick < 1.2 ? (melodic ? 1.25 : .56) : 0;
      const stretch = Math.max(0, Math.abs(jump) - (tick < .31 ? 1 : 2));
      const balance = .12 * Math.max(-6, Math.min(6, used[j] - i / 5));
      const repeat = i > 1 && !jump && j === rows[i - 2][1] ? .86 : 0;
      const cost = .48 * Math.abs(j - target) + motion + repeat
        + stretch * stretch * (tick < .31 ? .85 : .21) + balance;
      if (cost < best) { best = cost; lane = j; }
    }
    // Four-lane conversion is free to choose a different lane. Easy releases
    // fully. Normal allows one accompanying attack under a long note. Even on
    // Expert only one finger can be sustaining underneath a run.
    const overlap = [0, 1, 3, 4][level];
    let length = t < heldUntil ? 0 : hold;
    for (let k = 1; k <= overlap + 1 && notes[i + k]; k++) {
      const dt = notes[i + k].t - t;
      const next = notes[i + k];
      const handoff = next.hold >= minHold && dt >= minHold + release;
      if (k > overlap || handoff || dt >= length - .04) {
        length = Math.min(length, dt - release);
        break;
      }
    }
    length = length >= minHold - 1e-9 ? Math.floor(length * 1000 + 1e-7) / 1000 : 0;
    used[lane]++;
    free[lane] = t + length + release;
    if (length) heldUntil = t + length;
    rows.push(quick ? [t, lane, length, 1] : [t, lane, length]);
  }
  return rows;
}

export function makeSong(meta, analysis) {
  const {seconds, bpm, beats, bars, kicks, drops, env} = analysis;
  const {id, title, credit, worlds, flip} = meta;
  const duration = seconds - drops.reduce((s, d) => s + d.t - d.start + .92, 0);
  let pool = attacks(analysis);
  const charts = {easy: [], normal: [], hard: [], expert: []};
  for (let level = 3; level >= 0; level--) {
    pool = select(pool, level, duration);
    if (pool.length < (level === 3 ? 32 : 1) || !drops.length)
      throw Error('Too few clear attacks to build a playable chart.');
    charts[levels[level]] = finger(pool, level);
  }
  const stops = [0, ...drops.map(d => d.t)].map((t, i) => ({
    t, world: worlds[i % worlds.length], palette: Math.floor(i / worlds.length) % 2,
  }));
  return {title, credit, audio: id + '.mp3', flip: flip || 'hex',
    seconds, bpm, beats, bars, kicks, drops, stops, env, charts};
}
