// Does anything that floats in chaos come over the board? Draws a cut across the road, with only the things that are loose, and looks at the space above
// the board: as wide as the board, and as high as a house. Uses the real shaders, so it sees whatever a world does with its things. What is there without
// chaos too, such as a bird that flies over the road, doesn't count.
//   npm run build && node tests/browser/loose.mjs [world,world] [picture.png]
import { chromium } from 'playwright';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';
const ROOM = 100;      // points that may be there. That's one square unit: a leaf over the edge, or a bird that flies by
const [only = '', out = ''] = process.argv.slice(2), browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 });
let bad = 0; for (const f of readdirSync('songs').filter(f => f.endsWith('.json')).sort()) {
  const song = JSON.parse(readFileSync(`songs/${f}`)), worlds = [...new Set(process.env.WORLDS?.split(',') || song.stops.map(s => s.world))].filter(w => !only || only.split(',').includes(w)); if (!worlds.length) continue; await pick(page, `hard-speed=35-chaos=999-song=${f.replace('.json', '')}`);
  for (const name of worlds) {
    const r = await page.evaluate(({ name, picture }) => {
      const song = window.picked, { stage: s, Judge } = window.game, w = s.worlds[name], W = 480, H = 280, WIDE = 24, LOW = -6, HIGH = 22; s.scale = 1; s.reset(); s.canvas.style.cssText = `width:${W}px;height:${H}px`; s.resize(); for (const o of Object.values(s.worlds)) o.ride = null;
      const loose = w.scene.children.filter(m => m.geometry.attributes.iE?.array.some((v, i) => i % 4 === 0 && v)); for (const m of w.scene.children) m.visible = loose.includes(m);
      for (const m of loose) { const k = m.material; k.vertexShader = k.vertexShader.replace(/gl_Position=\(s<-30[\s\S]*?;\n/, `gl_Position=(iE.x==0.||s<-12.||s>200.||abs(s+99.)<.01)?vec4(2.,2.,2.,1.):vec4((A.x+q.x)/${WIDE}.,(A.y+q.y-${(LOW + HIGH) / 2}.)/${(HIGH - LOW) / 2}.,0.,1.);\n`); k.fragmentShader = 'void main(){gl_FragColor=vec4(1.);}'; k.blending = 0; k.depthTest = false; k.transparent = false; k.needsUpdate = true; }
      const look = list => { for (const m of loose) m.visible = list.includes(m); s.gl.setRenderTarget(null); s.gl.setClearColor(0, 1); s.gl.clear(true, true, false); s.gl.render(w.scene, s.camera); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(s.canvas, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; let n = 0, all = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4] > 99) { all++; const X = ((x + .5) / W * 2 - 1) * WIDE, Y = HIGH - (y + .5) / H * (HIGH - LOW); if (Math.abs(X) < 4.5 && Y > 0 && Y < 9) n++; } return { n, all, url: picture && c.toDataURL() }; };
      const stops = song.stops.map((x, i) => ({ ...x, i, end: song.stops[i + 1]?.t ?? song.seconds })).filter(x => x.world === name), worst = { n: 0, t: 0, who: [] }; let seen = 0, url = '';
      for (const x of stops) {
        const from = x.t + 2, j = new Judge(song, 'hard'); j.state.meter = 1; j.ignite ||= j.fire; j.ignite(from); s.jump(x.i); s.flipAt = x.t;
        for (const age of [.8, 1.7, 2.6, 3.9, 5.4, 7.9, 8.2]) { const t = from + age; if (t > x.end - .2) break; s.waves = [t - .1, t - .5, t - .9, t - 1.3]; s.life = 1; s.render({ now: t, dt: 0, judge: j, wall: t + 3 }); const a = look(loose); if (a.n > worst.n) { s.render({ now: t, dt: 0, judge: new Judge(song, 'hard'), wall: t + 3 }); a.n -= look(loose).n; s.render({ now: t, dt: 0, judge: j, wall: t + 3 }); } seen = Math.max(seen, a.all); if (age === 3.9 && !url) url = a.url; if (a.n > worst.n) { worst.n = a.n; worst.t = t; worst.who = loose.map((m, i) => [w.scene.children.indexOf(m), look([m]).n]).filter(p => p[1]); if (picture) url = a.url; } }
      }
      return { ...worst, seen, kinds: loose.length, url };
    }, { name, picture: !!out });
    const ok = r.n <= ROOM && r.seen > 400; if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'BAD   '} ${name.padEnd(13)} ${String(r.kinds).padStart(3)} kinds of things are loose${r.n ? `, ${r.n} points over the board at ${r.t.toFixed(1)}s: ${r.who.map(([i, n]) => `object ${i} (${n})`).join(', ')}` : ''}`); if (out && r.url) writeFileSync(out.replace('.png', `-${name}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
  }
}
await browser.close(); console.log(bad ? `${bad} worlds let something come over the board` : 'nothing comes over the board'); process.exit(bad ? 1 : 0);
