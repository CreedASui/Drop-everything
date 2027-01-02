// Does every world of every song draw? Tiny pictures of every stay, at the speeds of Normal and Expert, and some in chaos. Anything a graphics card would complain about fails.
// Fast enough to run before every publication.   node tests/browser/shaders.mjs [song]
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const only = process.argv[2], browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: 96, height: 54 } });
let wrong = []; page.on('pageerror', e => wrong.push(e.message)); page.on('console', m => { if (m.type() === 'error') wrong.push(m.text().split('\n').filter(l => /ERROR|Error/.test(l)).slice(0, 3).join(' | ')); }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200, timeout: 90000 }); let bad = 0;
for (const name of await page.evaluate(() => window.game.SONGS.map(s => s.audio.replace(/.*\/|\..*/g, '')))) {
  if (only && name !== only) continue; wrong = []; await page.evaluate(name => {
    const { stage: s, SONGS, Judge } = window.game, song = SONGS.find(x => x.audio.includes(name)), j = new Judge(song, 'hard'); s.change(song); s.scale = 1; s.resize();
    for (const speed of [28, 42]) { s.board(speed, speed > 30 ? 5 : 4); song.stops.forEach((x, i) => { const end = song.stops[i + 1]?.t ?? song.seconds; for (const k of [.1, .5]) { const now = x.t + (end - x.t) * k; if (k > .3 && i % 3 === 0) { j.state.meter = 1; j.fire(now - 2); } s.reset(); s.jump(i); s.flipAt = x.t; s.life = k > .3 ? 1 : 0; s.render({ now, dt: 1 / 60, judge: j, wall: now + 3 }); } }); }
  }, name);
  const list = [...new Set(wrong)]; if (list.length) bad++; console.log(`${list.length ? 'BAD   ' : 'ok    '} ${name}${list.map(l => '\n         ' + l.slice(0, 400)).join('')}`);
}
await browser.close(); console.log(bad ? `${bad} songs with errors` : 'every world draws'); process.exit(bad ? 1 : 0);
