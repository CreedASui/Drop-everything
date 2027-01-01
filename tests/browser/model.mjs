// Looks at one object of a world from four sides, alone, for checking its shape and paint.
//   node tests/browser/model.mjs out.jpg sea 14 item=0 far=16 up=10 lift=2 side=0 stop=1 life=1 stay=5
// `side` and `lift` move the aim. `stay` is how long the player has been there, for things that come by once.
// The number is the object's place in the world's file, counting every prop, strip and sky from 0.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';

const [out, world, index, ...rest] = process.argv.slice(2), o = { item: 0, side: 0, far: 14, up: 12, lift: 0, stop: -1, life: 1, time: 3, turn: 0, all: 0, stay: -1, ...Object.fromEntries(rest.filter(a => !a.startsWith('song=')).map(a => a.split('=')).map(([k, v]) => [k, +v])) };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 900, height: 620 } }); page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 600)));
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, rest.join(' '));
const url = await page.evaluate(({ world, index, o }) => {
  const song = window.picked, { stage: s, Judge } = window.game, w = s.worlds[world], j = new Judge(song, 'easy'), kids = w.scene.children, mesh = kids[index]; s.scale = 1; s.reset(); s.resize();
  const stop = o.stop >= 0 ? o.stop : song.stops.findIndex(x => x.world === world); s.jump(stop); s.notes.scene.visible = false; s.life = o.life; s.color = 1;
  if (!o.all) kids.forEach((k, i) => { k.visible = i === +index || i === kids.length - 1; });
  const at = mesh.geometry.attributes.iA.array.slice(o.item * 4, o.item * 4 + 4), here = 14, loop = mesh.material.uniforms.uLoop.value, ahead = at[2] - 26 - here, now = o.stay >= 0 && !loop ? o.stay : (ahead > 0 ? ahead : ahead + loop) / 42 || .01, aim = s.aim, eye = s.grade.uniforms.uEye.value, sheet = document.createElement('canvas'); sheet.width = 1800; sheet.height = 1240; const c = sheet.getContext('2d');
  [20, 75, 180, 270].forEach((turn, i) => {
    s.aim = function (...a) { aim.apply(this, a); const u = this.shaky, t = (turn + o.turn) * Math.PI / 180, e = o.up * Math.PI / 180; u.fov = 40; u.updateProjectionMatrix(); const to = [at[0] + o.side, at[1] + o.lift, -here]; u.position.set(to[0] + Math.sin(t) * Math.cos(e) * o.far, to[1] + Math.sin(e) * o.far, to[2] + Math.cos(t) * Math.cos(e) * o.far); u.lookAt(...to); u.updateMatrixWorld(); eye.copy(u.position); };
    if (o.stay >= 0) s.flipAt = now - o.stay; s.life = o.life; s.color = 1; s.render({ now, dt: 0, judge: j, live: false, calm: false, wall: o.time }); c.drawImage(s.canvas, (i % 2) * 900, Math.floor(i / 2) * 620);
  }); return sheet.toDataURL('image/jpeg', .9);
}, { world, index, o });
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await browser.close();
