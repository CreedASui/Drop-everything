// Writes down what the guitars play, note by note, after they have been separated from the drums and the voice. Made by Claude.
// Guitar Hero had people who did this by ear. The rules here are theirs: Expert is the real part, note for note, on the grid of the music.
// It uses nothing from outside, so it also runs on a thread of its own.
//   ear: { rate: 22050, mid, side, drums, step: 256, onset, note }    what the listening engine gives back (see ear/ear.js)
//   time: { beats, bars, seconds }                                    what analyze.js found out about the whole recording
// Gives back { slots, lead, second }. A note is { t, w, pitch, notes, ring, low, slot }: when it starts, how clear it is, its pitch, how many
// strings sound, how long it rings, and its place on the grid.
export function guitars(ear, time) {
  const { mid, side, drums, onset, note, rate, step } = ear, { beats, bars, seconds } = time, HOP = 128, SIZE = 512, PITCHES = 88, FIRST = 21, FPS = rate / step, LEAK = .15;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), quantile = (v, q) => { const s = []; for (let i = 0; i < v.length; i += Math.max(1, Math.floor(v.length / 20000))) s.push(v[i]); s.sort((a, b) => a - b); return s[Math.floor(q * (s.length - 1))] || 0; };
  const frames = Math.floor(mid.length / HOP) + 1, toFrame = t => t * rate / HOP;

  // ---- how much louder each part of the sound gets at every moment, compared over 30 ms before and after, so that the rattle of distortion averages out
  const EDGES = Array.from({ length: 43 }, (_, i) => 80 * 2 ** (i / 6.2)), BANDS = EDGES.length - 1, LOW = EDGES.findIndex(f => f > 420), half = SIZE >> 1;
  const order = new Uint16Array(SIZE), win = new Float32Array(SIZE), sin = new Float32Array(half), cos = new Float32Array(half); for (let i = 0; i < SIZE; i++) { order[i] = (order[i >> 1] >> 1) | ((i & 1) * half); win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / SIZE); if (i < half) { sin[i] = -Math.sin(2 * Math.PI * i / SIZE); cos[i] = Math.cos(2 * Math.PI * i / SIZE); } }
  const range = EDGES.slice(0, -1).map((a, i) => { const b = EDGES[i + 1], from = Math.ceil(a * SIZE / rate), to = Math.ceil(b * SIZE / rate); return to > from ? [from, to] : [Math.round(Math.sqrt(a * b) * SIZE / rate), Math.round(Math.sqrt(a * b) * SIZE / rate) + 1]; });
  // The power in every band over time, for two sounds at once: one transform can carry both.
  function powers(one, other) {
    const re = new Float32Array(SIZE), im = new Float32Array(SIZE), make = () => Array.from({ length: BANDS }, () => new Float32Array(frames)), P = make(), Q = other ? make() : null, mask = SIZE - 1;
    for (let f = 0; f < frames; f++) {
      const at = f * HOP - half; for (let j = 0; j < SIZE; j++) { const k = at + j, inside = k >= 0 && k < one.length; re[order[j]] = inside ? one[k] * win[j] : 0; im[order[j]] = inside && other ? other[k] * win[j] : 0; }
      for (let n = 1; n < SIZE; n *= 2) { const d = half / n; for (let s = 0; s < SIZE; s += 2 * n) for (let i = s, k = 0; i < s + n; i++, k += d) { const j = i + n, x = cos[k] * re[j] - sin[k] * im[j], y = sin[k] * re[j] + cos[k] * im[j]; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
      for (let b = 0; b < BANDS; b++) { let p = 0, q = 0; const from = range[b][0], to = range[b][1]; for (let k = from; k < to; k++) { const m = (SIZE - k) & mask, a = .5 * (re[k] + re[m]), c = .5 * (im[k] - im[m]), d = .5 * (im[k] + im[m]), e = .5 * (re[m] - re[k]); p += a * a + c * c; q += d * d + e * e; } P[b][f] = p / (to - from); if (Q) Q[b][f] = q / (to - from); }
    }
    return [P, Q];
  }
  // `leak` is how much of the drums is still in there. What a drum hit alone would add to a band doesn't count as a guitar getting louder.
  function louder(P, W, leak = 0) {
    const all = new Float32Array(frames), low = new Float32Array(frames), high = new Float32Array(frames), sharp = new Float32Array(frames), L = new Float32Array(frames), c = new Float64Array(frames + 1), e = new Float64Array(frames + 1), d = new Float64Array(frames + 1), refs = P.map(p => Math.max(1e-12, quantile(p, .97))), loud = Math.max(...refs);
    for (let b = 0; b < BANDS; b++) {
      const p = P[b], q = pd[b], floor = .0006 * Math.max(refs[b], loud * 1e-4); for (let f = 0; f < frames; f++) { L[f] = 10 * Math.log10(p[f] + floor); c[f + 1] = c[f] + L[f]; e[f + 1] = e[f] + p[f]; d[f + 1] = d[f] + q[f]; }
      for (let f = 1; f < frames - 1; f++) {
        const a = Math.max(0, f - W), z = Math.min(frames, f + W); let up = (c[z] - c[f]) / (z - f) - (c[f] - c[a]) / (f - a); if (up < 1.5) up = 0; else {
          if (leak) { const more = (d[z] - d[f]) / (z - f) - (d[f] - d[a]) / (f - a); if (more > 0) up -= 10 * Math.log10(1 + leak * more / ((e[f] - e[a]) / (f - a) + floor)); } up = Math.min(18, Math.max(0, up - 1.5)); }
        all[f] += up / BANDS; if (b < LOW) low[f] += up / LOW; else high[f] += up / (BANDS - LOW);
        if (f > 1 && b >= LOW) { let rise = L[f] - L[f - 2]; if (rise > 0 && leak) { const more = q[f] - q[f - 2]; if (more > 0) rise -= 10 * Math.log10(1 + leak * more / (p[f - 2] + floor)); } sharp[f] += Math.max(0, Math.min(14, rise)) / (BANDS - LOW); }      // for the exact moment
      }
    }
    return { all, low, high, sharp };
  }
  let power = 0, wide = 0; for (let i = 0; i < mid.length; i += 3) { power += mid[i] ** 2; wide += side[i] ** 2; }
  const beat = (() => { const d = beats.slice(1).map((t, i) => t - beats[i]).sort((a, b) => a - b); return d[d.length >> 1]; })(), two = beat / 8 >= .062 ? 8 : 4, fast = beat / two < .09;
  const [pm, ps] = powers(mid, wide > .02 * power ? side : null), [pd] = powers(drums, null), W = fast ? 4 : 5;
  const M = louder(pm, W, LEAK), S = ps && louder(ps, W, LEAK * .3), D = louder(pd, W);

  // ---- new pitches: one that starts clearly, sounds afterwards, and did not sound just as much before
  const rows = Math.floor(onset.length / PITCHES), fresh = new Float32Array(rows * PITCHES);
  for (let f = 0; f < rows; f++) for (let p = 7; p < 76; p++) {
    const i = f * PITCHES + p, start = onset[i]; if (start < .06) continue; const at = k => note[clamp(f + k, 0, rows - 1) * PITCHES + p], after = Math.max(at(1), at(2), at(3)), before = at(-4);
    fresh[i] = start * clamp((after - .25) / .25) * clamp(1.25 - .75 * before / Math.max(after, .05), .25, 1);
  }
  const SPLIT = 57 - FIRST;      // A3: the riffs are below, the tunes above
  const top = (from, to) => { const one = new Float32Array(rows), many = new Float32Array(rows); for (let f = 0; f < rows; f++) { let a = 0, b = 0, c = 0; for (let p = from; p < to; p++) { const x = fresh[f * PITCHES + p]; if (x > a) { c = b; b = a; a = x; } else if (x > b) { c = b; b = x; } else if (x > c) c = x; } one[f] = a; many[f] = a + b + c; } return [one, many]; };
  const [newAll, newMany] = top(12, 76), [newLow] = top(7, SPLIT), [newHigh] = top(SPLIT, 76);

  const peak = (curve, t, a = .018, b = .022) => { let m = 0; for (let i = Math.max(0, Math.round(toFrame(t - a))), e = Math.min(frames - 1, Math.round(toFrame(t + b))); i <= e; i++) if (curve[i] > m) m = curve[i]; return m; };
  const pitchPeak = (curve, t) => { let m = 0; const a = (t - .012) * FPS, b = (t + .034) * FPS; for (let i = Math.max(0, Math.floor(a)); i <= Math.min(rows - 2, Math.floor(b)); i++) { const x = Math.max(a, i), y = Math.min(b, i + 1), at = k => curve[i] + (curve[i + 1] - curve[i]) * (k - i); if (y >= x) m = Math.max(m, at(x), at(y)); } return m; };
  // How sure it is that the guitars play something new here. The weights were learned from songs whose every note is known, and from real ones whose
  // guitars a much bigger model had separated. A drum that hits at the same moment makes the loudness count less.
  const sure = (m, s, d, p, q) => { m = Math.min(m, 6); s = Math.min(s, 6); d = Math.min(d, 8); return 1 / (1 + Math.exp(-(WEIGHTS[0] * m + WEIGHTS[1] * s + WEIGHTS[2] * d + WEIGHTS[3] * p + WEIGHTS[4] * Math.min(q, 2) + WEIGHTS[5] * m * d / 8 + WEIGHTS[6]))); };
  const WEIGHTS = [1.81, .927, .453, 5.512, -.258, -2.212, -4.303];
  const hear = t => { const p = pitchPeak(newAll, t), q = pitchPeak(newMany, t), s = S || D; return { all: sure(peak(M.all, t), S ? peak(S.all, t) : 0, peak(D.all, t), p, q), low: sure(peak(M.low, t), S ? peak(S.low, t) : 0, peak(D.low, t), pitchPeak(newLow, t), q * .5), high: sure(peak(M.high, t), S ? peak(S.high, t) : 0, peak(D.high, t), pitchPeak(newHigh, t), q) }; };

  // ---- the grid: every beat is cut into sixteenths, or into sixths where the music goes in threes
  const three = two === 8 ? 12 : beat / 6 >= .047 ? 6 : 3, grid = []; const cut = (a, b, n) => Array.from({ length: n }, (_, k) => a + (b - a) * k / n);
  const times = beats.slice(); while (times[0] - beat > .1) times.unshift(times[0] - beat); while (times[times.length - 1] + beat < seconds - .1) times.push(times[times.length - 1] + beat);
  // Which of the two fits: how sharply the sound rises right on the places that only one of them has, compared with the sound around.
  const edge = new Float64Array(frames + 1), sharpAt = i => M.sharp[i] + (S ? .7 * S.sharp[i] : 0) - .35 * Math.min(D.sharp[i], 4); for (let i = 0; i < frames; i++) edge[i + 1] = edge[i] + Math.max(0, sharpAt(i));
  const narrow = t => { let m = 0; for (let i = Math.max(0, Math.round(toFrame(t - .013))), e = Math.min(frames - 1, Math.round(toFrame(t + .007))); i <= e; i++) m = Math.max(m, sharpAt(i)); return m; };
  const halves = []; for (let i = 0; i + 1 < times.length; i++) {
    const A = cut(times[i], times[i + 1], two), B = cut(times[i], times[i + 1], three), f0 = clamp(Math.round(toFrame(times[i])), 0, frames - 1), f1 = clamp(Math.round(toFrame(times[i + 1])), f0 + 1, frames), usual = (edge[f1] - edge[f0]) / (f1 - f0) + .25;
    const own = (list, n, m) => { let s = 0, c = 0; list.forEach((t, k) => { if ((k * m) % n) { s += Math.min(3, narrow(t) / usual); c++; } }); return s / c; };
    halves.push({ A, B, a: own(A, two, three), b: own(B, three, two) - .15 });
  }
  { let x = 0, y = 0; const back = []; for (const h of halves) { const cost = 1.1, nx = Math.max(x, y - cost), ny = Math.max(x - cost, y); back.push([nx === x ? 0 : 1, ny === y ? 1 : 0]); x = nx + h.a; y = ny + h.b; } let now = y > x ? 1 : 0; for (let i = halves.length - 1; i >= 0; i--) { halves[i].three = now; now = back[i][now]; } }
  halves.forEach((h, i) => (h.three ? h.B : h.A).forEach((t, k, l) => grid.push({ t, beat: i, part: k / l.length, n: l.length, ...hear(t) })));

  // ---- the same bar often comes again, and then every copy says something about the others
  const bar = (() => { const d = bars.slice(1).map((t, i) => t - bars[i]).sort((a, b) => a - b); return Math.max(1, Math.round(d[d.length >> 1] / beat)); })(), firstBar = times.reduce((b, t, i) => Math.abs(t - bars[0]) < Math.abs(times[b] - bars[0]) ? i : b, 0) % bar;
  const rowsOf = new Map(); grid.forEach((g, i) => { const b = Math.floor((g.beat - firstBar) / bar), key = b; if (!rowsOf.has(key)) rowsOf.set(key, []); rowsOf.get(key).push(i); });
  for (const k of ['all', 'low', 'high']) {
    const fixed = grid.map(g => g[k]); for (const [b, list] of rowsOf) { const mine = list.map(i => grid[i][k]), mean = mine.reduce((a, x) => a + x, 0) / mine.length, sum = mine.slice(); let weight = 1; for (const d of [-8, -4, -2, -1, 1, 2, 4, 8]) { const other = rowsOf.get(b + d); if (!other || other.length !== list.length || grid[other[0]].n !== grid[list[0]].n) continue; const yours = other.map(i => grid[i][k]), m2 = yours.reduce((a, x) => a + x, 0) / yours.length; let xy = 0, xx = 1e-9, yy = 1e-9; mine.forEach((x, i) => { xy += (x - mean) * (yours[i] - m2); xx += (x - mean) ** 2; yy += (yours[i] - m2) ** 2; }); const like = xy / Math.sqrt(xx * yy), w = .5 * clamp((like - .55) / .35) * (Math.abs(mean - m2) < .2 ? 1 : 0); if (w) { weight += w; yours.forEach((x, i) => { sum[i] += w * x; }); } } list.forEach((i, j) => { fixed[i] = sum[j] / weight; }); }
    grid.forEach((g, i) => { g[k] = fixed[i]; });
  }
  // A hole of one sixteenth inside a run is mostly a note that was hard to hear. Notes between the sixteenths need a better reason than those on a beat.
  const fine = g => { const k = g.part * (g.n % 3 ? 16 : 12) * (two === 8 ? 1 : .5); return g.n % 3 ? g.part === 0 ? 0 : Number.isInteger(g.part * g.n / 2) ? 1 : 2 : g.part === 0 ? 0 : 1; };
  for (const k of ['all', 'low', 'high']) { const was = grid.map(g => g[k]), odds = p => Math.log(clamp(p, .002, .998) / (1 - clamp(p, .002, .998))); grid.forEach((g, i) => { const a = was[i - 1] ?? 0, b = was[i + 1] ?? 0, run = Math.min(a, b) > .5 ? 1.1 : Math.max(a, b) < .25 && fine(g) === 2 ? -.8 : 0; g[k] = 1 / (1 + Math.exp(-(odds(was[i]) + run + [.45, .1, -.25][fine(g)]))); }); }

  // ---- the exact moment: where the sound rises, and how far the players are from the grid just now
  const moment = t => { let best = -1, top = 0; const a = Math.round(toFrame(t - .028)), b = Math.round(toFrame(t + .028)); for (let i = Math.max(1, a); i <= Math.min(frames - 2, b); i++) { const v = M.sharp[i] + (S ? .7 * S.sharp[i] : 0); if (v > top) { top = v; best = i; } } if (best < 0 || best === a || best === b) return null; const v = i => M.sharp[i] + (S ? .7 * S.sharp[i] : 0), x = v(best - 1), y = v(best), z = v(best + 1); return { at: (best + .5 * (x - z) / Math.min(-1e-6, x - 2 * y + z)) * HOP / rate - .001, size: top }; };
  for (const g of grid) { const m = moment(g.t); g.off = m && m.size > 1.6 ? m.at - g.t : null; }
  const shift = grid.map((g, i) => { const near = []; for (let j = Math.max(0, i - 24); j <= Math.min(grid.length - 1, i + 24); j++) if (grid[j].off !== null && grid[j].all > .5) near.push(grid[j].off); near.sort((a, b) => a - b); return near.length > 5 ? near[near.length >> 1] : 0; });
  grid.forEach((g, i) => { const off = g.off; g.at = g.t + shift[i] + (off !== null && Math.abs(off - shift[i]) < .022 ? .5 * (off - shift[i]) : 0); });

  // ---- pitches
  const sounding = (t, from, to) => { const a = clamp(Math.round((t + .014) * FPS), 0, rows - 1), b = clamp(Math.round((t + .058) * FPS), a + 1, rows), out = []; for (let p = from; p < to; p++) { let s = 0, o = 0; for (let f = a; f < b; f++) s += note[f * PITCHES + p]; for (let f = Math.max(0, a - 2); f < Math.min(rows, a + 3); f++) o = Math.max(o, onset[f * PITCHES + p]); s = s / (b - a) + .8 * o; if (s > .25) out.push([p, s]); } return out.sort((x, y) => y[1] - x[1]); };
  const ring = (t, p, most) => { let i = Math.round((t + .03) * FPS), quiet = 0, last = i; const at = f => Math.max(note[f * PITCHES + p], p ? note[f * PITCHES + p - 1] : 0, note[f * PITCHES + p + 1] || 0), first = []; for (let k = 0; k < 10; k++) first.push(at(Math.min(rows - 1, i + k))); first.sort((a, b) => a - b); const level = Math.max(.16, .36 * first[5]); for (; i < rows && quiet < 6 && i / FPS - t < most; i++) if (at(i) > level) { quiet = 0; last = i; } else quiet++; return Math.max(0, last / FPS - t); };
  function part(key, from, to, lean) {
    const found = grid.filter(g => g[key] > .5), list = found.map(g => ({ g, can: sounding(g.at, from, to).slice(0, 5) }));
    // The smoothest line through what sounds. `lean` pulls it up to the tune or down to the riff.
    let cost = [], back = []; list.forEach((n, i) => { const can = n.can.length ? n.can : [[-1, 0]], next = [], row = []; for (const [p, s] of can) { let best = Infinity, from = 0; if (!i || !cost.length) best = 0; else cost.forEach((c, j) => { const q = (list[i - 1].can.length ? list[i - 1].can : [[-1, 0]])[j][0], d = p < 0 || q < 0 ? 0 : .035 * Math.min(14, Math.abs(p - q)); if (c + d < best) { best = c + d; from = j; } }); next.push(best - s - lean * p / 12); row.push(from); } cost = next; back.push(row); });
    let j = cost.indexOf(Math.min(...cost)); for (let i = list.length - 1; i >= 0; i--) { list[i].p = list[i].can[j]?.[0] ?? null; j = back[i][j]; }
    return list.map(({ g, can, p }, i) => {
      const room = (list[i + 1]?.g.at ?? seconds) - g.at, strong = can.filter(([q, s]) => s > .5 * can[0][1] && s > .45), roots = new Set(strong.map(([q]) => q % 12)), long = p === null ? 0 : ring(g.at, p, 6);
      return { t: g.at, w: g[key], pitch: p === null ? null : p + FIRST, notes: roots.size, wide: strong.length ? Math.max(...strong.map(x => x[0])) - Math.min(...strong.map(x => x[0])) : 0, ring: long, room, low: g.low > g.high, loud: peak(M.all, g.at), place: g.part === 0 ? 0 : fine(g), slot: beat / g.n, beat: g.beat, part: g.part };
    });
  }
  return { slots: grid.map(g => [g.at, g.all, g.low, g.high]), lead: part('all', 12, 76, .05), second: part('low', 7, 48, -.08), beat };
}
