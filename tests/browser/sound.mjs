// Renders the game's own sound code into memory and measures it: how strong a hit is, how far the whammy bar bends the music, and what chaos does to it.
import { chromium } from 'playwright';
import esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
const { outputFiles: [code] } = await esbuild.build({ entryPoints: ['src/audio.js'], bundle: true, format: 'iife', globalName: 'Game', write: false }), song = readFileSync('songs/ash-circuit.mp3').toString('base64'), names = ['sol-de-janeiro', 'glass-cathedral', 'the-last-portcullis', 'furnace-saints'], songs = names.map(n => readFileSync(`songs/${n}.mp3`).toString('base64'));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--mute-audio'] }), page = await browser.newPage(); await page.goto('about:blank'); await page.addScriptTag({ content: code.text });
const r = await page.evaluate(async ([song, songs]) => {
  let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;      // the same noise every time
  const RATE = 48000, out = {}, render = async (seconds, setup, moves) => {
    const ctx = new OfflineAudioContext(2, seconds * RATE, RATE); ctx.getOutputTimestamp = () => null; window.AudioContext = function () { return ctx; }; const s = new Game.Sound(); setup?.(s, ctx);
    for (const [t, move] of moves) ctx.suspend(Math.ceil(t * RATE / 128) * 128 / RATE).then(() => { move(s, ctx); ctx.resume(); }); return (await ctx.startRendering()).getChannelData(0);
  };
  const rms = (d, a, b) => { let e = 0; for (let i = a * RATE | 0; i < (b * RATE | 0); i++) e += d[i] ** 2; return 10 * Math.log10(e / ((b - a) * RATE) + 1e-12); }, peak = d => 20 * Math.log10(d.reduce((a, x) => Math.max(a, Math.abs(x)), 1e-9));
  for (const [name, move] of [['perfect', s => s.hit(true)], ['good', s => s.hit(false)]]) { const d = await render(1, null, [[.1, move]]); out[name] = [rms(d, .1, .16), rms(d, .22, .4)]; }
  // Follow the zero crossings of a steady note to see how far it is bent, in hundredths of a half step.
  const bend = async amount => { const d = await render(3, (s, ctx) => { const o = ctx.createOscillator(); o.frequency.value = 1000; o.connect(s.thin); o.start(); }, [[.2, s => s.wobble(amount)]]), at = []; for (let i = 1.2 * RATE; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) at.push(i - d[i] / (d[i] - d[i - 1])); let most = 0; for (let i = 8; i < at.length; i++) most = Math.max(most, Math.abs(1200 * Math.log2(8 * RATE / (at[i] - at[i - 8]) / 1000))); return most; };
  out.bend = [await bend(0), await bend(1)];
  // Sixteen hits in four seconds of real music.
  const bytes = Uint8Array.from(atob(song), c => c.charCodeAt(0)), buffer = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes.buffer), play = (s, ctx) => { const b = ctx.createBufferSource(); b.buffer = buffer; b.connect(s.thin); b.start(0, 60); };
  const times = Array.from({ length: 16 }, (_, i) => .5 + i * .25), plain = await render(5, play, []), hit = await render(5, play, times.map(t => [t, s => s.hit(true)])), extra = hit.map((v, i) => v - plain[i]), mean = d => times.reduce((a, t) => a + rms(d, t, t + .06), 0) / times.length; out.music = [mean(plain), mean(extra), peak(hit)];
  // Chaos: the same four seconds of every song with it and without it, how much its bottom and its top grow, and how loud the start and the crash are.
  out.wild = []; for (const text of songs) {
    const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer), go = (s, ctx) => { const x = ctx.createBufferSource(); x.buffer = b; x.connect(s.thin); x.start(0, 60); }, band = (d, f, Q, type) => { const c = new OfflineAudioContext(1, d.length, RATE), x = c.createBufferSource(), k = c.createBiquadFilter(), y = c.createBuffer(1, d.length, RATE); y.getChannelData(0).set(d); x.buffer = y; k.type = type; k.frequency.value = f; k.Q.value = Q; x.connect(k).connect(c.destination); x.start(); return c.startRendering().then(r => r.getChannelData(0)); };
    const calm = await render(7, go, []), wild = await render(7, go, [[1, s => s.wild(true)]]), low = [await band(calm, 220, .7, 'lowpass'), await band(wild, 220, .7, 'lowpass')], top = [await band(calm, 7000, .7, 'highpass'), await band(wild, 7000, .7, 'highpass')], over = (a, b) => rms(b, 2.4, 7) - rms(a, 2.4, 7); let most = 0; for (let t = 2.4; t < 6.6; t += .4) most = Math.max(most, rms(wild, t, t + .4) - rms(calm, t, t + .4));
    const all = await render(7, go, [[1, s => { s.launch(); s.wild(true); }], [5, s => { s.sink(); s.wild(false); }], [5.4, s => s.crash()]]), part = (d, a, b) => peak(d.slice(a * RATE | 0, b * RATE | 0)); out.wild.push([over(calm, wild), most, over(...low), over(...top), part(all, .5, 7), rms(all, 5.4, 5.7) - rms(calm, 5.4, 5.7), rms(all, 1, 1.5) - rms(calm, 1, 1.5)]);
  }
  out.steady = await (async () => { const d = await render(3, (s, ctx) => { const o = ctx.createOscillator(); o.frequency.value = 1000; o.connect(s.thin); o.start(); }, [[.2, s => s.wild(true)]]), at = []; for (let i = 1.2 * RATE; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) at.push(i - d[i] / (d[i] - d[i - 1])); let most = 0; for (let i = 8; i < at.length; i++) most = Math.max(most, Math.abs(1200 * Math.log2(8 * RATE / (at[i] - at[i - 8]) / 1000))); return most; })();
  out.after = await (async () => { const a = await render(4, play, []), b = await render(4, play, [[.2, s => s.wild(true)], [1, s => s.wild(false)]]); return rms(a.map((v, i) => v - b[i]), 2.5, 4) - rms(a, 2.5, 4); })();
  return out;
}, [song, songs]); await browser.close();
let bad = 0; const ok = (good, text, more) => { if (!good) bad++; console.log(good ? 'ok    ' : 'FAILED', text, good ? '' : JSON.stringify(more)); }, show = a => a.map(x => x.toFixed(1)).join(', '); console.log('perfect', show(r.perfect), ' good', show(r.good), ' bend', show(r.bend), ' music, hits, loudest', show(r.music));
ok(r.perfect[0] > r.good[0] + 2, 'a perfect hit is stronger than a good one', r); ok(r.perfect[1] < -80, 'the sound of a hit is over at once', r.perfect);
ok(r.music[1] > r.music[0] - 6 && r.music[1] < r.music[0] + 2, 'hits are heard in the music without drowning it', r.music); ok(r.music[2] < -1, 'nothing clips', r.music);
ok(r.bend[0] < .5, 'without the whammy bar the music stays in tune', r.bend); ok(r.bend[1] > 10 && r.bend[1] < 32, 'the whammy bar bends the music a little, never more than a third of a half step', r.bend);
r.wild.forEach(([all, most, low, top, loud, crash, start], i) => { const more = `${all.toFixed(1)} dB, at most ${most.toFixed(1)}, bottom ${low.toFixed(1)}, top ${top.toFixed(1)}, loudest ${loud.toFixed(1)}, start ${start.toFixed(1)}, crash ${crash.toFixed(1)}`; console.log(`chaos in ${names[i]}: ${more}`); ok(all < 2 && all > -1 && most < 3, 'chaos makes the music bigger, not much louder', more); ok(low > 1.5 && top > .5, 'its bottom and its top grow', more); ok(loud < -.1, 'the start and the crash never clip', more); ok(crash > 2 && start > 1, 'both are heard over the music', more); });
ok(r.steady < 1.5, 'chaos does not bend the music', r.steady); ok(r.after < -40, 'afterwards the song sounds exactly as before', r.after);
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
