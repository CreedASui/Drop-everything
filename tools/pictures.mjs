// Takes the picture that stands behind the song lists in the menu, one for every song. Build first.
//   node tools/pictures.mjs                       all songs, at the times in pictures/times.json
//   node tools/pictures.mjs ash-circuit=52.3      one song at another time, which is then remembered
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from '../tests/browser/pick.mjs';
const file = 'pictures/times.json', times = JSON.parse(readFileSync(file, 'utf8')), asked = process.argv.slice(2).map(a => a.split('=')); for (const [name, t] of asked) if (t) times[name] = +t;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 });
for (const name of asked.length ? asked.map(a => a[0]) : Object.keys(times)) {
  await pick(page, `-song=${name}`);
  const url = await page.evaluate(t => {
    const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, 'normal'), a = new Autoplay(j); s.scale = s.most = 1.5; s.reset(); s.jump(0); s.resize();
    for (let now = -1; now <= t; now += 1 / 60) { a.run(now); j.advance(now); s.drop.age += 1 / 60; for (const e of j.events.splice(0)) if (e.type === 'drop' && e.result !== 'miss') { s.drop = { age: 0, good: true }; s.go(e.index + 1, now); } if (s.next >= 0 && now - s.flipAt > .72) { s.at = s.next; s.next = -1; } s.sense(now, 1 / 60, j, true); }
    s.life = .8; s.color = 1; s.tension = 0; s.render({ now: t, dt: 0, judge: new Judge({ ...song, drops: [], charts: { none: [] } }, 'none'), live: false, wall: t + 3 }); const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s.canvas, 0, 0, 1280, 720); return c.toDataURL('image/webp', .8);
  }, times[name]);
  const bytes = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`pictures/${name}.webp`, bytes); console.log(name, times[name] + ' s', Math.round(bytes.length / 1024) + ' KB');
}
await browser.close(); writeFileSync(file, JSON.stringify(times, null, 2) + '\n');
