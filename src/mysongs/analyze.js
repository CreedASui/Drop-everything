// Listens to a recording on the player's own computer: where its beats, bars and notes are, and where the gates belong. Made by Codex,
// with Claude's search for tempo, bars and gates. It uses nothing from outside, so the game can run it on a thread of its own.
export function analyze(samples, sampleRate) {
  const seconds = samples?.length / sampleRate;
  if (!Number.isFinite(seconds) || sampleRate < 8000 || sampleRate > 192000 || seconds < 40 || seconds > 720)
    throw new Error('Choose a recording between 40 seconds and 12 minutes.');
  const round = n => Math.round(n * 1000) / 1000;
  const clamp = n => Math.min(1, Math.max(0, n));
  const quantile = (a, q) => Float32Array.from(a).sort()[Math.floor((a.length - 1) * q)];
  const unreliable = () => { throw new Error('No clear rhythm found. Try a recording with a stronger beat.'); };

  // A Hann spectrum every 10 ms. Cap the transform size on high-rate files.
  const skip = Math.max(1, Math.round(sampleRate / 22050)), sr = sampleRate / skip;
  const n = sr < 14000 ? 256 : 512, bins = n / 2, frames = Math.ceil(seconds * 100);
  const mono = skip === 1 ? samples : new Float32Array(Math.floor(samples.length / skip));
  if (skip !== 1) for (let i = 0, j = 0; i < mono.length; i++) {
    let sum = 0;
    for (let k = 0; k < skip; k++) sum += samples[j++];
    mono[i] = sum / skip;
  }
  const array = len => new Float32Array(len);
  const re = array(n), im = array(n), win = array(n), sin = array(bins), cos = array(bins);
  const order = new Uint16Array(n), band = new Uint8Array(bins);
  for (let i = 0; i < n; i++) {
    order[i] = (order[i >> 1] >> 1) | ((i & 1) * bins);
    win[i] = (.5 - .5 * Math.cos(2 * Math.PI * i / n)) / n;
    if (i < bins) {
      sin[i] = -Math.sin(2 * Math.PI * i / n);
      cos[i] = Math.cos(2 * Math.PI * i / n);
      const hz = i * sr / n;
      band[i] = hz < 150 ? 0 : hz < 375 ? 1 : hz < 900 ? 2 : hz < 2600 ? 3 : 4;
    }
  }
  const power = Array.from({length: 5}, () => array(frames));
  const flux = Array.from({length: 5}, () => array(frames));
  // Keep a sparse view of ringing partials, with the 4 strongest bins per frame.
  const ridge = new Uint16Array(frames * 4), level = array(frames * 4);
  const amp = array(bins), previous = array(bins), older = array(bins);
  for (let f = 0; f < frames; f++) {
    const pos = Math.round(f * sr / 100) - bins;
    for (let i = 0; i < n; i++) {
      const j = pos + i;
      re[order[i]] = j < 0 || j >= mono.length ? 0 : mono[j] * win[i];
    }
    im.fill(0);
    for (let half = 1; half < n; half *= 2) {
      const step = bins / half;
      for (let s = 0; s < n; s += half * 2) for (let i = s, h = 0; i < s + half; i++, h += step) {
        const j = i + half, x = cos[h] * re[j] - sin[h] * im[j], y = sin[h] * re[j] + cos[h] * im[j];
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
    for (let i = 1; i < bins; i++) {
      const b = band[i], p = re[i] * re[i] + im[i] * im[i];
      power[b][f] += p;
      amp[i] = Math.sqrt(p);
      // Root compression keeps soft, pitched attacks audible beside percussion.
      const growth = Math.sqrt(amp[i]) - Math.sqrt(older[i]);
      if (growth > 0) flux[b][f] += growth * growth;
      older[i] = previous[i]; previous[i] = amp[i];
    }
    const base = 4 * f;
    for (let i = 3; i < bins - 1 && band[i] < 4; i++) {
      if (amp[i] < .00005 || amp[i] < amp[i - 1] || amp[i] <= amp[i + 1]) continue;
      let j = base + 3;
      if (amp[i] <= level[j]) continue;
      while (j > base && amp[i] > level[j - 1]) {
        level[j] = level[j - 1]; ridge[j] = ridge[j - 1]; j--;
      }
      level[j] = amp[i]; ridge[j] = i;
    }
  }

  const loud = array(frames), mid = array(frames), attack = array(frames);
  for (let i = 0; i < frames; i++) {
    mid[i] = power[1][i] + power[2][i] + power[3][i];
    loud[i] = power[0][i] + mid[i] + power[4][i];
  }
  const reference = Math.max(quantile(loud, .98), quantile(loud, .998) * .1);
  if (!(reference > 1e-8) || quantile(loud, .1) > .90 * reference) unreliable();
  function envelope(values) {
    const out = [];
    let smoothed = 0;
    const peak = Math.max(quantile(values, .96), quantile(values, .998) * .2, reference * .0001);
    const floor = Math.sqrt(quantile(values, .08) / peak) * .6;
    for (let i = 0; i < frames; i += 4) {
      const v = Math.max(values[i], values[i + 1] || 0, values[i + 2] || 0, values[i + 3] || 0);
      const raw = clamp((Math.sqrt(v / peak) - floor) / (1 - floor));
      smoothed = Math.max(raw, smoothed * .70);
      out.push(round(smoothed));
    }
    return out;
  }
  const env = {rate: 25, bass: envelope(power[0]), mid: envelope(mid), high: envelope(power[4]), loud: envelope(loud)};
  const scales = flux.map(v => Math.max(quantile(v, .98), .25 * quantile(v, .998), Math.sqrt(reference) * .003));
  for (let i = 0; i < frames; i++) {
    let max = 0, total = 0;
    for (let b = 0; b < 5; b++) {
      const x = Math.min(3, flux[b][i] / scales[b]);
      total += x; max = Math.max(max, x);
    }
    attack[i] = max * .42 + total * .2;
  }

  // A peak must rise above its own neighborhood. Use the measured attack time
  // for every playable note, even when the beat estimate drifts in a bridge.
  const peaks = [], cum = new Float64Array(frames + 1);
  for (let i = 0; i < frames; i++) cum[i + 1] = cum[i] + attack[i];
  for (let i = 0; i < frames - 2; i++) {
    if (attack[i] < .034 || loud[i] < reference * .0001) continue;
    if (i && attack[i] < attack[i - 1] || attack[i] <= attack[i + 1]) continue;
    const l = Math.max(0, i - 23), r = Math.min(frames, i + 24), base = (cum[r] - cum[l]) / (r - l);
    const height = attack[i] - 1.14 * base;
    if (height < .032) continue;
    const last = peaks[peaks.length - 1];
    if (last && i - last.i < 5) {
      if (height < last.height) continue;
      peaks.pop();
    }
    peaks.push({i, height});
  }
  if (peaks.length < seconds * .6) unreliable();
  const peakRef = quantile(peaks.map(x => x.height), .95);
  const kicks = [], hits = [];
  for (const p of peaks) {
    const i = p.i, left = attack[i - 1] || 0, right = attack[i + 1];
    const shift = .5 * (right - left) / Math.max(1e-7, 2 * attack[i] - left - right);
    const t = round(Math.max(0, (i + shift - .78) / 100));
    const strength = clamp(Math.sqrt(p.height / peakRef));
    const bass = clamp(flux[0][i] / scales[0]);
    p.t = t;
    if (bass > .23 && power[0][i] > reference * .003 && (!kicks.length || t - kicks[kicks.length - 1] > .11)) kicks.push(t);
    let best = 0, b = 0;
    for (let j = 0; j < 5; j++) {
      const x = flux[j][i] / scales[j];
      if (x > best) { b = j; best = x; }
    }
    // Follow only a partial that appeared at this attack. A sustained chord
    // beneath later drum hits must not generate another hold on each hit.
    let hold = 0;
    const from = Math.min(i + 4, frames - 1);
    for (let j = from * 4; j < from * 4 + 3; j++) {
      const hzBin = ridge[j], amp0 = level[j];
      if (hzBin < 4 || amp0 < Math.sqrt(reference) * .025 || amp0 < Math.sqrt(loud[from]) * .085) continue;
      let was = 0;
      for (let k = Math.max(0, i - 4) * 4; k < Math.max(0, i - 3) * 4; k++)
        if (Math.abs(ridge[k] - hzBin) <= 1) was = Math.max(was, level[k]);
      if (was > amp0 * .5) continue;
      let end = from;
      for (let f = from + 1; f < frames && f - end < 5 && f < i + 300; f++) {
        for (let k = f * 4; k < f * 4 + 4; k++) if (Math.abs(ridge[k] - hzBin) <= 1 && level[k] > .42 * amp0) {
          end = f; break;
        }
      }
      if (end - i >= 35 && (end - i) / 100 > hold) { hold = (end - i) / 100; b = band[hzBin]; }
    }
    hits.push({t, strength: round(strength), band: b, hold});
  }

  // ------------------------------------------------------------ tempo, beats, bars and gates

  // Two curves of attacks: everything, and only the low drums. What is usual around a moment is taken away.
  const lift = (v, wide) => { const c = new Float64Array(frames + 1), out = array(frames); for (let i = 0; i < frames; i++) c[i + 1] = c[i] + v[i]; for (let i = 0; i < frames; i++) { const l = Math.max(0, i - wide), r = Math.min(frames, i + wide + 1); out[i] = Math.max(0, v[i] - (c[r] - c[l]) / (r - l)); } return out; };
  const low = array(frames); for (let i = 0; i < frames; i++) low[i] = Math.min(3, flux[0][i] / scales[0]);
  const all = lift(attack, 40), drum = lift(low, 40), both = array(frames); { const A = Math.max(1e-6, quantile(all, .97)), D = Math.max(1e-6, quantile(drum, .97)); for (let i = 0; i < frames; i++) both[i] = Math.min(1.6, all[i] / A) + .9 * Math.min(1.6, drum[i] / D); }
  const mean = both.reduce((s, x) => s + x, 0) / frames;

  // How much the song repeats itself after a number of frames. A tempo is right when its beat, its bar and its two bars all repeat.
  const farthest = Math.min(frames >> 1, 2100), again = array(farthest + 2); let own = 0; for (let i = 0; i < frames; i++) own += (both[i] - mean) ** 2;
  for (let lag = 20; lag <= farthest; lag++) { let s = 0; for (let i = lag; i < frames; i++) s += (both[i] - mean) * (both[i - lag] - mean); again[lag] = s / own * frames / (frames - lag); }
  const at = lag => { if (lag > farthest - 1) return 0; const i = Math.floor(lag), f = lag - i; return again[i] * (1 - f) + again[i + 1] * f; }, near = lag => Math.max(at(lag - .6), at(lag), at(lag + .6));
  // Both halves and doubles of the right tempo repeat too, so they speak for each other. Three notes in the time of two can fool a count
  // that only looks at one beat. In a waltz it is the third beat that comes back, not the second and the fourth.
  const count4 = p => near(p) + .8 * near(2 * p) + 1.3 * near(4 * p) + 1.1 * near(8 * p) + .25 * near(p / 2) + .6 * near(16 * p), count3 = p => near(p) + .8 * near(3 * p) + 1.3 * near(6 * p) + 1.1 * near(12 * p) + .25 * near(p / 2) + .6 * near(24 * p);
  const search = repeats => { let found = [0, 120]; for (let k = 700; k <= 1900; k += 2) { const rate = k / 10, p = 6000 / rate, s = (repeats(p) + .5 * Math.max(repeats(p / 2), repeats(2 * p))) * Math.exp(-.5 * (Math.log2(rate / 118) / 1.3) ** 2); if (s > found[0]) found = [s, rate]; } return found; };
  const four = search(count4), three = search(count3), inBar = three[0] > 1.15 * four[0] ? 3 : 4, taste = rate => Math.exp(-.5 * (Math.log2(rate / 122) / .62) ** 2);
  let bpm = 120, best = -Infinity; for (const rate of [.5, 1, 2].map(x => x * (inBar === 3 ? three : four)[1])) { const score = rate < 68 || rate > 192 ? 0 : (inBar === 3 ? count3 : count4)(6000 / rate) * taste(rate); if (score > best) { best = score; bpm = rate; } }
  if (!(best > .18)) unreliable();

  // Most recordings keep one tempo. Look for the exact one, and for where its beats fall, over the whole song at once.
  const comb = (rate, from, to) => { const p = 6000 / rate, slots = Math.max(8, Math.round(p)), h = new Float64Array(slots); for (let i = from; i < to; i++) if (both[i] > mean) { const x = i / p, k = (x - Math.floor(x)) * slots, j = Math.floor(k); h[j % slots] += (both[i] - mean) * (1 - k + j); h[(j + 1) % slots] += (both[i] - mean) * (k - j); } let top = 0, where = 0; for (let j = 0; j < slots; j++) { const s = h[(j + slots - 2) % slots] * .35 + h[(j + slots - 1) % slots] * .8 + h[j] + h[(j + 1) % slots] * .8 + h[(j + 2) % slots] * .35; if (s > top) { top = s; where = j / slots; } } return [top, where]; };
  { let top = 0, found = bpm; for (const [wide, step] of [[1.6, .05], [.06, .004]]) { const middle = found; for (let d = -wide; d <= wide; d += step) { const [s] = comb(middle + d, 0, frames); if (s > top) { top = s; found = middle + d; } } } bpm = round(found); }
  const period = 6000 / bpm;

  // Then walk through the song beat by beat. Every step should be close to the tempo and land on an attack. This follows a band that
  // speeds up or slows down. `pulse` is a little wider than one attack, so a beat can be found from both sides.
  const pulse = array(frames); for (let i = 2; i < frames - 2; i++) pulse[i] = .2 * both[i - 2] + .6 * both[i - 1] + both[i] + .6 * both[i + 1] + .2 * both[i + 2];
  const sum = new Float64Array(frames), back = new Int32Array(frames).fill(-1), lo = Math.round(period * .88), hi = Math.round(period * 1.12);
  for (let i = 0; i < frames; i++) { let top = 0, from = -1; for (let lag = lo; lag <= hi && lag <= i; lag++) { const s = sum[i - lag] - 260 * Math.log(lag / period) ** 2; if (s > top) { top = s; from = i - lag; } } sum[i] = top + pulse[i]; back[i] = from; }
  let end = frames - 1; for (let i = Math.max(0, frames - Math.ceil(period)); i < frames; i++) if (sum[i] > sum[end]) end = i;
  const walk = []; for (let i = end; i >= 0; i = back[i]) walk.push(i); walk.reverse(); while (walk[0] - period > -2) walk.unshift(Math.round(walk[0] - period)); if (walk.length < 16) unreliable();

  // A steady recording gets a steady grid: the straight line through all beats, as long as no beat is far from it.
  const line = (from, to) => { let n2 = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (let k = from; k < to; k++) { const w = .05 + pulse[walk[k]] || .05; n2 += w; sx += w * k; sy += w * walk[k]; sxx += w * k * k; sxy += w * k * walk[k]; } const b = (n2 * sxy - sx * sy) / (n2 * sxx - sx * sx); return [(sy - b * sx) / n2, b]; };
  const [start, pace] = line(0, walk.length), off = quantile(walk.map((t, k) => Math.abs(t - start - pace * k)), .9), steady = off < 4.5; let grid;
  if (steady) { bpm = round(6000 / pace); const first = Math.ceil(-start / pace - .02); grid = []; for (let k = first; start + pace * k < frames - 1; k++) grid.push(start + pace * k); }
  else grid = walk.map((t, k) => { const a = Math.max(0, k - 4), b = Math.min(walk.length, k + 5), [s, p] = line(a, b); return .5 * t + .5 * (s + p * k); });
  // The attacks are found a moment before their loudest point. Every beat gets the same small correction as the notes.
  const beats = grid.map(t => round(Math.max(0, (t - .78) / 100))), places = grid.map(t => Math.min(frames - 1, Math.max(0, Math.round(t)))), count = beats.length;

  // What changes at a beat: the chord, the loudness, the color of the sound. Two beats before against two beats after.
  const chroma = Array.from({ length: count }, () => array(12)), tone = Array.from({ length: count }, () => array(5)), hz = k => k * sr / n;
  for (let k = 0; k < count; k++) { const a = places[k], b = k + 1 < count ? places[k + 1] : Math.min(frames, a + Math.round(period)); for (let f = a + 2; f < b - 1; f++) { for (let j = f * 4; j < f * 4 + 4; j++) if (ridge[j] > 3) chroma[k][((Math.round(12 * Math.log2(hz(ridge[j]) / 55)) % 12) + 12) % 12] += Math.sqrt(level[j]); for (let c = 0; c < 5; c++) tone[k][c] += power[c][f]; } for (let c = 0; c < 5; c++) tone[k][c] = Math.log10(tone[k][c] / Math.max(1, b - a) / reference + 1e-5); }
  const apart = (list, k, wide) => { const a = new Float64Array(list[0].length), b = new Float64Array(list[0].length); for (let i = 1; i <= wide; i++) for (let c = 0; c < a.length; c++) { a[c] += list[Math.max(0, k - i)][c]; b[c] += list[Math.min(count - 1, k + i - 1)][c]; } let dot = 0, x = 0, y = 0; for (let c = 0; c < a.length; c++) { dot += a[c] * b[c]; x += a[c] ** 2; y += b[c] ** 2; } return x && y ? 1 - dot / Math.sqrt(x * y) : 0; };
  const rise = (k, wide) => { let d = 0; for (let c = 0; c < 5; c++) for (let i = 1; i <= wide; i++) d += tone[Math.min(count - 1, k + i - 1)][c] - tone[Math.max(0, k - i)][c]; return d / wide / 5; }, shift = (k, wide) => { let d = 0; for (let c = 0; c < 5; c++) { let s = 0; for (let i = 1; i <= wide; i++) s += tone[Math.min(count - 1, k + i - 1)][c] - tone[Math.max(0, k - i)][c]; d += Math.abs(s / wide); } return d / 5; };
  const chord = Array.from({ length: count }, (_, k) => apart(chroma, k, 2)), kickAt = places.map(p => Math.max(drum[p - 1] || 0, drum[p], drum[p + 1] || 0, drum[p + 2] || 0)), crash = places.map(p => { let s = 0; for (let i = p; i < Math.min(frames, p + 3); i++) s = Math.max(s, flux[4][i] / scales[4]); return Math.min(3, s); });
  const change = Array.from({ length: count }, (_, k) => k < 4 || k > count - 4 ? 0 : shift(k, 8) * 1.4 + Math.max(0, rise(k, 8)) * 1.2 + apart(chroma, k, 8) * .8);
  // How hard the music hits at a beat: a step in loudness in every part of the sound, over two beats and over a third of a second.
  const loudness = power.map(v => { const c = new Float64Array(frames + 1), usual = Math.max(1e-12, quantile(v, .95)); for (let i = 0; i < frames; i++) c[i + 1] = c[i] + Math.log10(v[i] / usual + 1e-3); return c; }), step = (i, wide) => { let s = 0; for (const c of loudness) { const a = Math.max(0, i - wide), b = Math.min(frames, i + wide); if (i - a > 4 && b - i > 4) s += Math.max(-.2, Math.min(1.2, (c[b] - c[i]) / (b - i) - (c[i] - c[a]) / (i - a))); } return s; };
  const force = places.map(p => { let top = -9; for (let j = -4; j <= 4; j++) if (p + j > 30 && p + j < frames - 30) top = Math.max(top, step(p + j, Math.round(2 * period)) + .6 * step(p + j, 30)); return Math.max(0, top); });
  // Bars: the first beat is where chords change, where the low drum is strongest and where new parts of the song begin. A band may
  // leave out a beat or add one, so the count can start again, but only when many bars in a row say so.
  const scale = v => { const s = Math.max(1e-6, quantile(v, .9)); return v.map(x => Math.min(1.5, x / s)); }, [C, K, H, G] = [chord, kickAt, crash, change].map(scale), vote = C.map((c, k) => 1.5 * c + .45 * K[k] + .4 * H[k] * K[k] + .5 * G[k] + .22 * Math.min(4, force[k])), usual = vote.reduce((a, b) => a + b, 0) / count;
  let sums = Array(inBar).fill(0); const came = []; for (let k = 0; k < count; k++) { const top = Math.max(...sums), from = sums.indexOf(top), next = [], row = []; for (let q = 0; q < inBar; q++) { const before = (q + inBar - 1) % inBar, stays = sums[before] >= top - 7.5; row.push(stays ? before : from); next.push((stays ? sums[before] : top - 7.5) + (q ? 0 : vote[k] - usual)); } came.push(row); sums = next; }
  const downs = []; for (let k = count - 1, q = sums.indexOf(Math.max(...sums)); k >= 0; k--) { if (!q) downs.unshift(k); q = came[k][q]; } const bars = downs.map(k => beats[k]), place = new Map(downs.map((k, i) => [k, i]));

  // Gates open where the music hits hardest, mostly on the first beat of a new part, and not too close to each other. New parts mostly
  // start every four or eight bars, so those places count more.
  const eight = [0, 0, 0, 0, 0, 0, 0, 0]; downs.forEach((k, i) => { eight[i % 8] += G[k] ** 2 + .1 * force[k]; }); const top8 = Math.max(...eight, 1e-6), choices = [];
  for (let k = 5; k < count - 8; k++) { const t = beats[k], i = place.get(k); if (t < 11 || t > seconds - 11) continue; choices.push({ t, k, weight: .9 * G[k] + .55 * Math.min(6, force[k]) + (i === undefined ? 0 : 1.1 + .5 * (eight[i % 8] + eight[(i + 4) % 8] * .7) / top8) }); }
  const want = Math.min(8, Math.max(2, Math.round(seconds / 23))), ideal = seconds / (want + 1), least = Math.max(11, ideal * .5); let path = [], before = [];
  for (let n3 = 1; n3 <= want; n3++) { const next = []; let from = n3 === 1 ? { score: 0, times: [] } : null, k = 0; for (let j = 0; j < choices.length; j++) { const c = choices[j]; for (; n3 > 1 && k < j && c.t - choices[k].t >= least; k++) if (before[k] && (!from || before[k].score > from.score)) from = before[k]; if (from) next[j] = { score: from.score + c.weight - 1.3 * ((c.t - n3 * ideal) / ideal) ** 2, times: [...from.times, c] }; } const won = next.reduce((a, b) => b && (!a || b.score > a.score) ? b : a, null); if (!won) break; path = won.times; before = next; }
  if (path.length < 2) unreliable();
  // A band sometimes hits a beat before or after the bar. The gate goes with the hit.
  path = path.map((c, i) => { let k = c.k; for (const j of [-2, -1, 1, 2]) if (force[c.k + j] > force[k] + 1.3 && c.k + j > 4 && !path.some((o, m) => m !== i && Math.abs(beats[c.k + j] - o.t) < 10)) k = c.k + j; return { ...c, k, t: beats[k] }; });
  // The hold starts four beats before the gate.
  const drops = path.map(c => ({ start: beats[c.k - 4], t: c.t }));
  return {seconds: round(seconds), bpm, beats, bars, kicks, drops, env, hits};
}
