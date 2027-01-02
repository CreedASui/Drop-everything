// Films a perfect run of a song, frame by frame, with its music. For looking at how things move, and later for the trailer.
//   node tests/browser/film.mjs out.mp4 sol-de-janeiro 45,57 [normal] [960x540] [30 frames a second]
// With `hud` in the flags, as in `normal-hud-speed=28`, the words and the numbers are in the picture too.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { pick } from './pick.mjs';
import { countIn } from '../../src/cue.js';

const [out = 'film.mp4', name = 'sol-de-janeiro', span = '45,57', flags = 'normal', size = '960x540', rate = '30'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), [from, to] = span.split(',').map(Number), fps = +rate, words = flags.includes('hud'), song = JSON.parse(readFileSync(`songs/${name}.json`)), counts = song.drops.map(d => countIn(song, d));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 600))); page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 800)); }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200, timeout: 90000 }); await pick(page, `${flags}-song=${name}`);
const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-ss', String(from), '-t', String(to - from), '-i', `songs/${name}.mp3`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'fast', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
// The run up to the start is only reckoned, not drawn.
await page.evaluate(({ from, flags, words, counts }) => {
  const song = window.picked, { stage: s, Judge, Autoplay } = window.game, j = new Judge(song, /easy|hard|expert/.exec(flags)?.[0] || 'normal'), a = new Autoplay(j), calm = flags.includes('calm'); s.scale = 1; s.reset(); s.jump(0); s.resize();
  // The words move with the song here, not with the clock on the wall.
  const { hud } = window.game, moving = []; if (words) { s.aim(0, calm); for (const x of document.getAnimations()) if (!x.animationName) x.cancel(); for (const e of document.querySelectorAll('section')) e.hidden = true; hud.show(true); hud.label(['D', 'F', 'J', 'K'], 'Space', j.rows); const real = Element.prototype.animate; Element.prototype.animate = function (...a) { const x = real.apply(this, a); x.pause(); moving.push([x, hud.now]); return x; }; }
  const say = now => { if (!words) return; hud.now = now; hud.place(s); hud.update(now, j, calm, counts); };
  const dress = async now => { for (const m of moving) m[0].currentTime = (now - m[1]) * 1000; while (moving.length && now - moving[0][1] > 6) moving.shift()[0].cancel(); for (const x of document.getAnimations()) if (x.animationName) { x.pause(); x.currentTime = now * 1000 % 6000; } const img = document.querySelector('#scene img'); img.src = s.canvas.toDataURL('image/jpeg', .95); img.style.cssText = 'opacity:1;transition:none'; await img.decode(); };
  const live = (now, dt) => { window.wild(j, now); a.run(now); j.advance(now); for (const e of j.events.splice(0)) { if (e.type === 'hit' || e.type === 'held') s.hit(e.lane, now, 1); if (e.type === 'drop') { s.drop = { age: 0, good: e.result !== 'miss' }; if (s.drop.good) { s.go(e.index + 1, now); if (words) hud.say('DROP', 'drop', now); } } } };
  for (let now = -1; now < from; now += 1 / 60) { live(now, 1 / 60); s.drop.age += 1 / 60; if (s.next >= 0 && now - s.flipAt > .72) { s.at = s.next; s.next = -1; } s.sense(now, 1 / 60, j, true); if (now > from - 3) say(now); }
  window.frame = async (now, dt) => { live(now, dt); say(now); s.render({ now, dt, judge: j, calm, wall: now + 3 }); if (words) return dress(now); return s.canvas.toDataURL('image/jpeg', .93); };
}, { from, flags, words, counts });
const began = Date.now(), n = Math.round((to - from) * fps); for (let i = 0; i < n; i++) { const url = await page.evaluate(([now, dt]) => window.frame(now, dt), [from + i / fps, 1 / fps]); if (!film.stdin.write(words ? await page.screenshot({ type: 'jpeg', quality: 92 }) : Buffer.from(url.split(',')[1], 'base64'))) await new Promise(r => film.stdin.once('drain', r)); }
film.stdin.end(); await new Promise(r => film.on('close', r)); await browser.close(); console.log(out, n, 'pictures in', Math.round((Date.now() - began) / 1000), 's');
