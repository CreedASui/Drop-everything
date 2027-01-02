// What the road does in a song, and when: one line for every stay in a world. CAPITALS are the big rides.
//   node tests/browser/rides.mjs ash-circuit [normal]
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [name = 'all', level = 'normal'] = process.argv.slice(2), speed = { easy: 22, normal: 28, hard: 35, expert: 42 }[level], browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 });
console.log(await page.evaluate(({ name, speed }) => {
  const s = game.stage, out = []; for (const song of game.SONGS.filter(x => name === 'all' || x.audio.startsWith(name))) {
    s.change(song); s.board(speed, speed > 30 ? 5 : 4); out.push('== ' + song.title); const S = speed, word = m => m.track ? m.ride.toUpperCase() : m.dive ? 'dive' : m.shake ? 'slam' : m.up ? 'up' + m.up : 'side' + m.side;
    song.stops.forEach((stop, i) => { const n = song.stops.slice(0, i).filter(x => x.world === stop.world).length; out.push(`${stop.t.toFixed(1)} ${stop.world} ${n}: ` + (s.worlds[stop.world].ride?.list || []).filter(m => m.n === n).sort((a, b) => a.from - b.from).map(m => `${word(m)} ${(m.from / S).toFixed(1)}-${(m.to / S).toFixed(1)}`).join(' | ') + (song.drops[i] ? `  [hold ${song.drops[i].start.toFixed(1)}]` : '')); });
  } return out.join('\n');
}, { name, speed })); await browser.close();
