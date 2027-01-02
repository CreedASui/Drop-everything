// Counts flashes the way the web accessibility rules do: a flash is a pair of opposite changes in brightness of at
// least 10%, where the darker side is below 80%. More than three in a second over a quarter of the picture fails.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';
const parts = (process.argv[2] || '11.8,45,61,88,101').split(',').map(Number), FPS = 30, SECONDS = 2.4, W = 320, H = 180, GX = 16, GY = 9;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, process.argv[3]);
let bad = 0;
for (const calm of [false, true]) for (const from of parts) {
  const grid = await page.evaluate(({ from, calm, FPS, SECONDS, W, H, GX, GY }) => {
    const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, 'hard'), a = new Autoplay(j), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; s.scale = s.most = 1; s.reset(); s.jump(0); s.resize();
    const step = (now, dt) => { window.wild(j, now); a.run(now); j.advance(now); for (const e of j.events.splice(0)) { if (e.type === 'hit') s.hit(e.lane, now, 1); if (e.type === 'drop' && e.result !== 'miss') { s.drop = { age: 0, good: true }; s.go(e.index + 1, now); } } };
    let now = -1; for (; now < from; now += 1 / 60) { step(now); s.drop.age += 1 / 60; if (s.next >= 0 && now - s.flipAt > .72) { s.at = s.next; s.next = -1; } s.sense(now, 1 / 60, j, true, calm); }
    const lin = Array.from({ length: 256 }, (_, v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), out = [];
    for (let f = 0; f < FPS * SECONDS; f++, now += 1 / FPS) { step(now); s.render({ now, dt: 1 / FPS, judge: j, calm, wall: now + 3 }); g.drawImage(s.canvas, 0, 0); const d = g.getImageData(0, 0, W, H).data, sum = new Float64Array(GX * GY), n = W * H / (GX * GY); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; sum[(y * GY / H | 0) * GX + (x * GX / W | 0)] += (.2126 * lin[d[i]] + .7152 * lin[d[i + 1]] + .0722 * lin[d[i + 2]]) / n; } out.push(Array.from(sum)); }
    return out;
  }, { from, calm, FPS, SECONDS, W, H, GX, GY });
  // Turning points of at least 10%, then flashes in every one-second window.
  const flips = Array.from({ length: GX * GY }, (_, b) => { const turns = []; let low = grid[0][b], high = low, dir = 0; grid.forEach((row, f) => { const v = row[b]; if (dir >= 0) high = Math.max(high, v); if (dir <= 0) low = Math.min(low, v); if (dir <= 0 && v - low >= .1 && low < .8) { turns.push(f); dir = 1; high = v; } else if (dir >= 0 && high - v >= .1 && v < .8) { turns.push(f); dir = -1; low = v; } }); return turns; });
  let worst = 0; for (let f = 0; f + FPS <= grid.length; f++) worst = Math.max(worst, flips.filter(t => t.filter(x => x >= f && x < f + FPS).length / 2 > 3).length / (GX * GY));
  const most = Math.max(...flips.map(t => t.length / 2 / SECONDS)); if (worst >= .25) bad++; console.log(`${calm ? 'fewer flashes' : 'normal       '} from ${String(from).padStart(5)}s  busiest spot ${most.toFixed(1)} a second  picture over the limit ${(worst * 100).toFixed(0)}%${worst >= .25 ? '  TOO MUCH' : ''}`);
  if (worst > .15) for (let y = 0; y < GY; y++) console.log('    ' + flips.slice(y * GX, y * GX + GX).map(t => (t.length / 2 / SECONDS).toFixed(1).replace('0.0', ' . ')).join(' '));      // where on the picture, in flashes a second
}
await browser.close(); process.exit(bad ? 1 : 0);
