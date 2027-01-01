// Lists what every object in a world costs: triangles in one copy, copies, and triangles together.
//   node tests/browser/cost.mjs cathedral song=glass-cathedral
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pick } from './pick.mjs';
const [only, ...rest] = process.argv.slice(2), browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window'); await page.waitForFunction(() => window.game, null, { polling: 200 }); await pick(page, rest.join(' '));
const all = await page.evaluate(() => Object.entries(window.game.stage.worlds).map(([name, w]) => [name, w.scene.children.map(o => { const g = o.geometry, n = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3); return [n, g.instanceCount === Infinity || g.instanceCount === undefined ? 1 : g.instanceCount]; })]));
for (const [name, list] of all) if (!only || only === name) { console.log(`${name}: ${list.length} objects, ${list.reduce((a, [n, c]) => a + n * c, 0).toLocaleString('en-US')} triangles`); list.forEach(([n, c], i) => console.log(`  ${String(i).padStart(2)}  ${String(n).padStart(5)} x ${String(c).padStart(3)} = ${n * c}`)); }
await browser.close();
