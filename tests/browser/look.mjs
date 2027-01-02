// Saves stills of a perfect run at chosen song times, for looking at the art.
//   node tests/browser/look.mjs out-folder 1280x720 5,12.3,12.6,20 hard
// Add `-only=13,14` to draw just those objects, counted in the order the world's file adds them (the sky is last), `-flip=glass` to try another song's flip,
// or `-song=glass-cathedral` to look at a song that isn't on the setlist yet.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';

const [out = 'stills', size = '1280x720', times = '5,20,35,50', flags = ''] = process.argv.slice(2), [width, height] = size.split('x').map(Number); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width, height }, hasTouch: flags.includes('touch') }); let bad = 0;
page.on('console', m => { if (['error', 'warning'].includes(m.type()) && bad++ < 6) console.log(m.type().toUpperCase(), m.text().slice(0, 1500)); }); page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 600)));
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, flags);
for (const t of times.split(',').map(Number)) {
  const shot = await page.evaluate(({ t, flags }) => {
    const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, /easy|hard|expert/.exec(flags)?.[0] || 'normal'), a = new Autoplay(j), calm = flags.includes('calm'); const style = /flip=(\w+)/.exec(flags); if (style) s.flipTo(style[1]); s.notes.glow = flags.includes('guitar'); s.notes.wave = flags.includes('wave') ? 1 : 0; s.scale = 1; s.reset(); s.jump(0); s.resize();
    const dt = 1 / 60; for (let now = Math.max(-1, flags.includes('cold') ? t - 2 : -1); now <= t; now += dt) {
      window.wild(j, now); if (!flags.includes('idle')) a.run(now); j.advance(now); s.drop.age += dt;
      for (const e of j.events.splice(0)) { if (e.type === 'hit') s.hit(e.lane, now, 1); if (e.type === 'drop') { s.drop = { age: 0, good: e.result !== 'miss' }; if (s.drop.good) s.go(e.index + 1, now); } }
      if (s.next >= 0 && now - s.flipAt > .72) { s.at = s.next; s.next = -1; } s.sense(now, dt, j, true);
    }
    const only = /only=([\d,]+)/.exec(flags)?.[1].split(',').map(Number), kids = s.worlds[song.stops[s.at].world].scene.children.filter(m => m.name !== 'ribbon'); kids.forEach((m, i) => { m.visible = !only || only.includes(i) || i === kids.length - 1; });
    const began = performance.now(); s.render({ now: t, dt: 0, judge: j, calm, wall: t + 3 }); const i = s.gl.info.render;
    return { url: s.canvas.toDataURL('image/jpeg', .88), calls: i.calls, triangles: i.triangles, ms: Math.round(performance.now() - began), streak: j.state.streak };
  }, { t, flags });
  writeFileSync(`${out}/${String(t).padStart(6, '0')}.jpg`, Buffer.from(shot.url.split(',')[1], 'base64')); console.log(t, 'calls', shot.calls, 'triangles', shot.triangles, 'streak', shot.streak, shot.ms + 'ms');
}
await browser.close();
