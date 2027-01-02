// Checks that what matters can really be seen: notes, held lines, lit targets, and the wave of the whammy bar.
//   npm run build && node tests/browser/draws.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(120000);
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 100 });
await page.evaluate(() => {
  const s = game.stage; s.scale = s.most = 1; s.resize(); const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = 640; canvas.height = 360;
  // Draw one moment of a made-up song and return its pixels.
  window.draw = ({ notes = [], keys = [], wave = 0, now = 5, hits = [], cold = false, still = false }) => { const j = new game.Judge({ ...game.song, drops: [], charts: { x: notes } }, 'x'); for (const w of Object.values(s.worlds)) w.ride = null;      // the board stays on the road, so pictures can be compared
    for (const k of keys) j.down(k, now - .02); if (cold) j.holding.fill(null); s.reset(); s.jump(0); s.notes.fire.fill(0); for (const [lane, age, power] of hits) s.hit(lane, now - age, power); if (still) s.notes.bursts.length = 0; s.notes.wave = wave; s.render({ now, dt: 0, judge: j, wall: 3, live: false }); s.render({ now, dt: 1, judge: j, wall: 3, live: false }); c.drawImage(s.canvas, 0, 0); return c.getImageData(0, 0, 640, 360).data; };
  // How many pixels differ clearly between two pictures, and where their middle is.
  window.compare = (a, b) => { let n = 0, x = 0, top = 999, low = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 70) { n++; x += i / 4 % 640; top = Math.min(top, Math.floor(i / 2560)); low = Math.max(low, Math.floor(i / 2560)); } } return { n, x: n ? x / n / 640 : 0, tall: n ? low - top : 0 }; };
});
const tests = {
  async 'a note shows up in its own lane, with four lanes and with five'() { for (const rows of [4, 5]) for (let lane = 0; lane < rows; lane++) { await page.evaluate(rows => { game.stage.board(28, rows); }, rows); const r = await page.evaluate(l => [compare(draw({}), draw({ notes: [[5.02, l, 0]] })), game.stage.laneAt(l)], lane); assert.ok(r[0].n > 250, `lane ${lane}: ${r[0].n} pixels`); assert.ok(Math.abs(r[0].x - r[1]) < .06, `lane ${lane} is at ${r[1]}, the note at ${r[0].x}`); } },
  async 'a long note has a line as long as the sound'() { const [short, long] = await page.evaluate(() => { const one = draw({ notes: [[5.1, 2, 0]] }); return [compare(one, draw({ notes: [[5.1, 2, .4]] })), compare(one, draw({ notes: [[5.1, 2, 1.6]] }))]; }); assert.ok(short.n > 200, `a short line covers ${short.n} pixels`); assert.ok(long.n > short.n * 1.3 && long.tall > short.tall, `${short.n} and ${long.n} pixels`); },
  async 'the line stays visible while it is being held'() { const r = await page.evaluate(() => compare(draw({ notes: [[4.98, 2, 0]], keys: [2] }), draw({ notes: [[4.98, 2, 1.5]], keys: [2] }))); assert.ok(r.n > 600, `${r.n} pixels`); },
  async 'the whammy bar waves the line that is being held, and only that one'() { const [held, waiting] = await page.evaluate(() => { const a = { notes: [[4.98, 2, 1.5]], keys: [2] }, b = { notes: [[5.2, 2, 1.5]] }; return [compare(draw(a), draw({ ...a, wave: 1 })), compare(draw(b), draw({ ...b, wave: 1 }))]; }); assert.ok(held.n > 400, `${held.n} pixels moved`); assert.ok(waiting.n < 20, `${waiting.n} pixels of a line nobody holds`); },
  async 'a hit bursts at its own target, and a perfect one is bigger'() {
    for (const lane of [0, 2, 4]) { const [good, perfect, over, at] = await page.evaluate(l => [...[[.05, .55], [.05, 1], [1.2, 1]].map(([age, power]) => compare(draw({ hits: [[l, age, power]], still: true }), draw({ hits: [[l, age, power]] }))), game.stage.laneAt(l)], lane); assert.ok(good.n > 900 && Math.abs(good.x - at) < .06, `lane ${lane}: ${JSON.stringify(good)}`); assert.ok(perfect.n > good.n * 1.15 && perfect.tall > good.tall, `lane ${lane}: ${JSON.stringify([good, perfect])}`); assert.ok(over.n < 60, `lane ${lane}: ${over.n} pixels are still lit a second later`); }
  },
  async 'a long note burns at its target for as long as it is held'() { const [fire, waiting] = await page.evaluate(() => { const a = { notes: [[4.98, 2, 1.5]], keys: [2] }, b = { notes: [[5.2, 2, 1.5]] }; return [compare(draw({ ...a, cold: true }), draw(a)), compare(draw({ ...b, cold: true }), draw(b))]; }); assert.ok(fire.n > 300, `${fire.n} pixels`); assert.ok(waiting.n < 20, `${waiting.n} pixels burn on a line nobody holds`); },
  async 'holding a key or a fret lights its target, with four lanes and with five'() { for (const rows of [4, 5]) for (let lane = 0; lane < rows; lane++) { await page.evaluate(rows => { game.stage.board(28, rows); }, rows); const r = await page.evaluate(l => [compare(draw({}), draw({ keys: [l] })), game.stage.laneAt(l)], lane); assert.ok(r[0].n > 250 && Math.abs(r[0].x - r[1]) < .05, `lane ${lane}: ${JSON.stringify(r)}`); } },
};
let failed = 0; for (const [name, run] of Object.entries(tests)) { try { await run(); console.log('ok     ' + name); } catch (e) { failed++; console.log('NOT OK ' + name + '\n       ' + e.message.split('\n')[0]); } }
await browser.close(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
