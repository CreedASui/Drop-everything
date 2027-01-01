// After the loading screen, nothing may be prepared in the middle of a song: no shaders, no pictures, no shapes.
// Preparing them on the spot is what froze the game at the first drop into each world.
//   npm run build && node tests/browser/ready.mjs [part of a song's title]
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(280000);
await page.addInitScript(() => { const next = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => next(t => window.hold ? 0 : f(t)); });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game);
const names = await page.evaluate(() => game.SONGS.map(s => s.title)), only = new RegExp(process.argv[2] || '', 'i'); let bad = 0;
for (let n = 0; n < names.length; n++) {
  if (!only.test(names[n])) continue;
  await page.evaluate(n => { window.hold = false; const s = game.stage; s.scale = s.most = .5; game.choose(game.SONGS[n]); s.resize(); game.start(false); }, n); await page.waitForFunction(() => game.mode === 'playing', null, { polling: 200 });
  const r = await page.evaluate(async () => {
    window.hold = true; await new Promise(f => setTimeout(f, 300)); const { stage: s, song, Judge, Autoplay } = game, gl = s.gl.getContext(), made = window.made = {}, when = [], start = s.gl.info.programs.length; let now = 0; window.noted = k => { made[k] = (made[k] || 0) + 1; when.push(now.toFixed(1) + ' ' + k); };
    if (!window.watching) { window.watching = true; for (const k of ['compileShader', 'linkProgram', 'createTexture', 'texStorage2D', 'texImage2D', 'createFramebuffer', 'renderbufferStorageMultisample', 'createBuffer', 'bufferData', 'createVertexArray']) { const real = gl[k].bind(gl); gl[k] = (...a) => { window.noted(k); return real(...a); }; } }
    const j = new Judge(song, 'normal'), a = new Autoplay(j), all = song.drops.flatMap(d => [-9, -2, -1, -.1, .05, .2, .5, .9, 3].map(x => d.t + x)).sort((x, y) => x - y); s.reset(); s.jump(0);
    for (now of all) { a.run(now); j.advance(now); for (const e of j.events.splice(0)) { if (e.type === 'hit' || e.type === 'held') s.hit(e.lane, e.t, 1); if (e.type === 'drop') { s.drop = { age: 0, good: true }; s.go(e.index + 1, e.at); } } s.render({ now, dt: 1 / 30, judge: j, wall: now + 3 }); }
    window.noted = () => { }; game.home(); return { made, when: when.slice(0, 12), start, end: s.gl.info.programs.length };
  });
  console.log(`${names[n]}: ${r.start} shader programs ready before the music, ${r.end} after the whole song`);
  try { assert.deepEqual(r.made, {}); console.log('ok     nothing is prepared during the song'); } catch { bad++; console.log('NOT OK prepared during the song:', JSON.stringify(r.made), r.when.join(', ')); }
}
await browser.close(); process.exit(bad ? 1 : 0);
