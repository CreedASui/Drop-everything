// What the player sees at the end of every stay in a song, from just before the gate until a second later. The gate stays shut.
//   node tests/browser/missed.mjs out.jpg the-ninth-toll [normal] [times after the gate] [hit] [gate]
// With `hit` the gate opens, and the sheet shows the change from one map to the next. With the number of a gate (1 is the first) it shows only that one, with
// as many moments as you like, six in a row.
import { chromium } from 'playwright'; import { writeFileSync, readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const [out = 'missed.jpg', name = 'the-ninth-toll', level = 'normal', list = '-.15,.1,.3,.45,.6,.8', ...more] = process.argv.slice(2), speed = { easy: 22, normal: 28, hard: 35, expert: 42 }[level], times = list.split(',').map(Number), hit = more.includes('hit'), only = +more.find(x => /^\d+$/.test(x)) || 0, calm = more.includes('calm');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] }), page = await browser.newPage({ viewport: only ? { width: 480, height: 270 } : { width: 400, height: 225 } }); page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300))); page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); });
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 });
const song = JSON.parse(readFileSync(`songs/${name}.json`)), maps = process.env.WORLDS?.split(','); if (maps) song.stops.forEach((s, i) => { s.world = maps[i % maps.length]; s.palette = Math.floor(i / maps.length) % 2; });
const url = await page.evaluate(async ({ song, times, level, speed, hit, only, calm }) => {
  const { stage: s, Judge } = window.game; s.change(song); s.board(speed, speed > 30 ? 5 : 4); s.scale = 1; s.resize(); const W = s.canvas.width, H = s.canvas.height, sheet = document.createElement('canvas'), c = sheet.getContext('2d'), row = only ? 6 : times.length; sheet.width = W * row; sheet.height = H * (only ? Math.ceil(times.length / row) : song.drops.length);
  song.drops.forEach((d, i) => {
    if (only && i !== only - 1) return;
    const j = new Judge(song, level); j.state.color = 1; j.opened = true; s.reset(); s.jump(i); s.flipAt = song.stops[i].t; s.life = .5; s.color = 1; let gone = false;
    for (let now = d.t - 1.4; now <= d.t + Math.max(...times) + .001; now += 1 / 60) {
      if (now < d.t) { j.state.color = 1; if (now > d.t - 1.2) { j.state.build = { ...d, held: true }; } } else { j.state.build = null; j.state.color = hit ? 1 : 0; }
      if (!gone && now >= d.t) { gone = true; s.drop = { age: 0, good: hit }; if (hit) s.go(i + 1, d.t); } const k = times.findIndex(t => Math.abs(d.t + t - now) <= 1 / 120 + 1e-6);
      if (k >= 0) { s.render({ now, dt: 1 / 60, judge: j, wall: now + 3, calm }); c.drawImage(s.canvas, k % row * W, (only ? Math.floor(k / row) : i) * H); if (only) { c.fillStyle = '#fff'; c.font = '13px sans-serif'; c.fillText(times[k].toFixed(2), k % row * W + 6, Math.floor(k / row) * H + 15); } } else { s.sense(now, 1 / 60, j, true); s.drop.age += 1 / 60; if (s.next >= 0 && now - s.flipAt > 1.4) { s.at = s.next; s.next = -1; } }
    }
    c.fillStyle = '#fff'; c.font = '13px sans-serif'; c.fillText(`${song.stops[i].world}${hit ? ' > ' + song.stops[i + 1].world : ''}  ${d.t.toFixed(1)}`, only ? 60 : 6, (only ? 0 : i) * H + 15);
  }); return sheet.toDataURL('image/jpeg', .86);
}, { song, times, level, speed, hit, only, calm }); writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out, song.drops.length, 'gates, seconds after the gate:', times.join(' ')); await browser.close();
