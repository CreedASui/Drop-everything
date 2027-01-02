// Can you see the notes? Compares every far-away note with the road right behind it, in the colors a person sees.
// 0 means invisible, about 25 is easy to see. Far notes matter most, because they are what you read.
//   node tests/browser/clear.mjs 44,52,103.5,109          add `hard-song=glass-cathedral` for another song
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';
const [times = '5,20,30,45', flags = ''] = process.argv.slice(2), W = 960, H = 540, LIMIT = 30;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, flags); let bad = 0;
for (const t of times.split(',').map(Number)) {
  const r = await page.evaluate(({ t, W, H }) => {
    const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, 'hard'), a = new Autoplay(j), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; s.scale = 1; s.reset(); s.resize(); const blit = Object.getPrototypeOf(s).blit;
    for (let now = Math.max(-1, t - 9); now <= t; now += 1 / 30) { window.wild(j, now); a.run(now); j.advance(now); for (const e of j.events.splice(0)) if (e.type === 'hit') s.hit(e.lane, now, 1); } let stop = 0; while (song.stops[stop + 1]?.t <= t) stop++; s.jump(stop); s.flipAt = song.stops[stop].t; s.life = 1; s.color = 1; s.notes.bursts.length = s.hits.length = 0;      // without the light of the player's own hits
    const shot = () => { s.render({ now: t, dt: 0, judge: j, wall: t + 3 }); g.drawImage(s.canvas, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }, lab = (d, i) => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, R = f(d[i]), G = f(d[i + 1]), B = f(d[i + 2]), k = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116, x = k((.4124 * R + .3576 * G + .1805 * B) / .9505), y = k(.2126 * R + .7152 * G + .0722 * B), z = k((.0193 * R + .1192 * G + .9505 * B) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
    const all = shot(), notes = j.notes; j.notes = []; const none = shot(); j.notes = notes; s.blit = function (m, target) { if (m === s.grade) { s.gl.setRenderTarget(target); s.gl.setClearColor(0, 1); s.gl.clear(true, true, false); } else blit.call(s, m, target); }; const only = shot(); j.notes = []; const bare = shot(); /* lanes, and the road in the sky */ j.notes = notes; s.blit = blit;
    const line = s.lineAt() * H, out = []; let light = 0, n = 0; for (let y = 0; y < line - H * .22; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.max(only[i], only[i + 1], only[i + 2]) < 190 || Math.max(bare[i], bare[i + 1], bare[i + 2]) > 90) continue; /* the note itself, not its glow */ const p = lab(all, i), q = lab(none, i); out.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); light += q[0]; n++; }
    out.sort((a, b) => a - b); return { world: song.stops[stop].world, palette: song.stops[stop].palette, n, low: out[Math.floor(n * .2)] || 0, mid: out[n >> 1] || 0, light: light / n };
  }, { t, W, H }), ok = !r.n || r.low >= LIMIT; if (!ok) bad++;
  console.log(`${ok ? 'ok    ' : 'HARD  '} ${String(t).padStart(6)}s  ${(r.world + ' ' + r.palette).padEnd(13)} difference ${r.mid.toFixed(0).padStart(3)}, weakest fifth ${r.low.toFixed(0).padStart(3)}   road behind the notes ${r.light.toFixed(0)}% bright   ${r.n} points`);
}
await browser.close(); console.log(bad ? `${bad} places where the notes are hard to see` : 'the notes are easy to see everywhere'); process.exit(bad ? 1 : 0);
