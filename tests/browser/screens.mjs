// Saves pictures of each screen in the real page, on a computer and on an upright phone.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'stills'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
for (const [name, opts] of [['desk', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const page = await browser.newPage(opts); page.on('pageerror', e => console.log(name, 'PAGE ERROR', e.message)); page.on('console', m => m.type() === 'error' && console.log(name, m.text().slice(0, 400)));
  await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game); await page.evaluate(() => { game.stage.scale = .5; game.stage.most = .5; game.stage.resize(); }); await page.waitForTimeout(2500);
  const snap = async tag => { await page.evaluate(() => { game.stage.scale = game.stage.most = 1; }); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${name}-${tag}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 }); await page.evaluate(() => { game.stage.scale = game.stage.most = .5; }); };
  await snap('1-title'); await page.evaluate(() => { const g = new game.Judge(game.song, 'normal'); }); await page.evaluate(() => game.start(true)); await page.waitForFunction(() => game.clock && game.clock.last > 10.15, null, { timeout: 60000 }); await snap('2-hold');
  await page.waitForFunction(() => game.clock.last > 19, null, { timeout: 60000 }); await snap('3-play'); await page.evaluate(() => game.pause()); await page.waitForTimeout(700); await snap('4-paused');
  console.log(name, await page.evaluate(() => ({ mode: game.mode, score: game.judge.state.score, drops: game.judge.state.dropsHit, missed: game.judge.state.missed, lanes: [0, 1, 2, 3].map(i => +game.stage.laneAt(i).toFixed(3)), line: game.stage.lineAt() }))); await page.close();
}
await browser.close();
