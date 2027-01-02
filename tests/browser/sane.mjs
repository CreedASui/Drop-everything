// No object may paint a color below black, a color that isn't a number, or one that is absurdly bright. One such pixel turns into
// a blazing white cloud on a real graphics card, even when the software renderer used for tests shows nothing wrong.
//   node tests/browser/sane.mjs [times] [-song=glass-cathedral]
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';
const words = process.argv.slice(2), flags = words.find(w => /song=/.test(w)) || '', asked = words.find(w => /^\d/.test(w)) || '', browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, flags);
const stops = await page.evaluate(() => window.picked.stops.map((s, i, a) => [s.t, a[i + 1]?.t ?? window.picked.seconds])), times = asked && !asked.startsWith('-') ? asked.split(',').map(Number) : stops.flatMap(([a, b]) => [.12, .5, .88].map(k => +(a + (b - a) * k).toFixed(1))); let bad = 0;
for (const t of times) {
  const r = await page.evaluate(({ t }) => {
    const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, 'hard'), a = new Autoplay(j), half = h => { const e = (h >> 10) & 31, f = h & 1023, sign = h & 32768 ? -1 : 1; return e === 31 ? (f ? NaN : sign * Infinity) : sign * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };
    s.scale = 1; s.reset(); s.resize(); for (let now = Math.max(-1, t - 6); now <= t; now += 1 / 30) { window.wild(j, now); a.run(now); j.advance(now); for (const e of j.events.splice(0)) if (e.type === 'hit') s.hit(e.lane, now, 1); } let stop = 0; while (song.stops[stop + 1]?.t <= t) stop++; s.jump(stop); s.flipAt = song.stops[stop].t; s.color = 1;
    const look = life => { s.life = life; s.render({ now: t, dt: 0, judge: j, wall: t + 3 }); const d = new Uint16Array(s.W * s.H * 4); s.gl.readRenderTargetPixels(s.a, 0, 0, s.W, s.H, d); const out = { below: 0, broken: 0, glaring: 0, low: 0, high: 0 }; for (let i = 0; i < d.length; i++) { if (i % 4 === 3) continue; const v = half(d[i]); if (Number.isNaN(v)) out.broken++; else { if (v < -.002) out.below++; if (v > 16) out.glaring++; if (v < out.low) out.low = v; if (v > out.high) out.high = v; } } return out; };
    const kids = s.worlds[song.stops[stop].world].scene.children, whole = [0, 1].map(look), wrong = o => o.below + o.broken + o.glaring, guilty = []; if (whole.some(wrong)) kids.forEach((m, i) => { if (i === kids.length - 1) return; kids.forEach((k, n) => { k.visible = n === i || n === kids.length - 1; }); if ([0, 1].map(look).some(wrong)) guilty.push(i); }); kids.forEach(k => { k.visible = true; });
    return { world: `${song.stops[stop].world} ${song.stops[stop].palette}`, whole, guilty, wrong: whole.reduce((n, o) => n + wrong(o), 0) };
  }, { t }); if (r.wrong) bad++;
  const { whole: [calm, wild] } = r; console.log(`${r.wrong ? 'BAD   ' : 'ok    '} ${String(t).padStart(6)}s  ${r.world.padEnd(13)} darkest ${Math.min(calm.low, wild.low).toFixed(2)}, brightest ${Math.max(calm.high, wild.high).toFixed(1)}` + (r.wrong ? `   below black ${calm.below + wild.below}, not a number ${calm.broken + wild.broken}, glaring ${calm.glaring + wild.glaring}. Objects: ${r.guilty.join(', ')}` : ''));
}
await browser.close(); console.log(bad ? `${bad} bad pictures` : 'every color is a real color'); process.exit(bad ? 1 : 0);
