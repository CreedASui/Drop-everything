// Films a perfect run of a song, frame by frame, with its music. For looking at how things move, and later for the trailer.
//   node tests/browser/film.mjs out.mp4 sol-de-janeiro 45,57 [normal] [960x540] [30 frames a second]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';

const [out = 'film.mp4', name = 'sol-de-janeiro', span = '45,57', flags = 'normal', size = '960x540', rate = '30'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), [from, to] = span.split(',').map(Number), fps = +rate;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 600))); page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 800)); }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200, timeout: 90000 }); await pick(page, `${flags}-song=${name}`);
const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-ss', String(from), '-t', String(to - from), '-i', `songs/${name}.mp3`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'fast', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
// The run up to the start is only reckoned, not drawn.
await page.evaluate(({ from, flags }) => {
  const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, /easy|hard|expert/.exec(flags)?.[0] || 'normal'), a = new Autoplay(j), calm = flags.includes('calm'); s.scale = 1; s.reset(); s.jump(0); s.resize();
  const live = (now, dt) => { window.wild(j, now); a.run(now); j.advance(now); for (const e of j.events.splice(0)) { if (e.type === 'hit' || e.type === 'held') s.hit(e.lane, now, 1); if (e.type === 'drop') { s.drop = { age: 0, good: e.result !== 'miss' }; if (s.drop.good) s.go(e.index + 1, now); } } };
  for (let now = -1; now < from; now += 1 / 60) { live(now, 1 / 60); s.drop.age += 1 / 60; if (s.next >= 0 && now - s.flipAt > .72) { s.at = s.next; s.next = -1; } s.sense(now, 1 / 60, j, true); }
  window.frame = (now, dt) => { live(now, dt); s.render({ now, dt, judge: j, calm, wall: now + 3 }); return s.canvas.toDataURL('image/jpeg', .93); };
}, { from, flags });
const began = Date.now(), n = Math.round((to - from) * fps); for (let i = 0; i < n; i++) { const url = await page.evaluate(([now, dt]) => window.frame(now, dt), [from + i / fps, 1 / fps]); if (!film.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise(r => film.stdin.once('drain', r)); }
film.stdin.end(); await new Promise(r => film.on('close', r)); await browser.close(); console.log(out, n, 'pictures in', Math.round((Date.now() - began) / 1000), 's');
