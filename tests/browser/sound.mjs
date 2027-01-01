// Renders the game's own sound code into memory and measures it: how strong a hit is, and how far the whammy bar bends the music.
import { chromium } from 'playwright';
import esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
const { outputFiles: [code] } = await esbuild.build({ entryPoints: ['src/audio.js'], bundle: true, format: 'iife', globalName: 'Game', write: false }), song = readFileSync('songs/ash-circuit.mp3').toString('base64');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--mute-audio'] }), page = await browser.newPage(); await page.goto('about:blank'); await page.addScriptTag({ content: code.text });
const r = await page.evaluate(async song => {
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
  return out;
}, song); await browser.close();
let bad = 0; const ok = (good, text, more) => { if (!good) bad++; console.log(good ? 'ok    ' : 'FAILED', text, good ? '' : JSON.stringify(more)); }, show = a => a.map(x => x.toFixed(1)).join(', '); console.log('perfect', show(r.perfect), ' good', show(r.good), ' bend', show(r.bend), ' music, hits, loudest', show(r.music));
ok(r.perfect[0] > r.good[0] + 2, 'a perfect hit is stronger than a good one', r); ok(r.perfect[1] < -80, 'the sound of a hit is over at once', r.perfect);
ok(r.music[1] > r.music[0] - 6 && r.music[1] < r.music[0] + 2, 'hits are heard in the music without drowning it', r.music); ok(r.music[2] < -1, 'nothing clips', r.music);
ok(r.bend[0] < .5, 'without the whammy bar the music stays in tune', r.bend); ok(r.bend[1] > 10 && r.bend[1] < 32, 'the whammy bar bends the music a little, never more than a third of a half step', r.bend);
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
