// Checks that starting the game picks up a newer version, and that nothing can break the version that's already here.
//   npm run build && node tests/browser/update.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mark = text => createHash('sha256').update(text).digest('hex'), real = JSON.parse(readFileSync('dist/live/latest.json', 'utf8'));
let site = {}, mode = 'on', asked = [];
const server = createServer((q, a) => { const name = q.url.slice(1).split('?')[0]; asked.push(name); if (mode === 'stuck') return; if (mode === 'off' || !(name in site)) { a.writeHead(404, { 'access-control-allow-origin': '*' }); return a.end(); } a.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/plain' }); a.end(site[name]); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const live = `http://127.0.0.1:${server.address().port}/`;
const publish = (version, code, { damaged = false } = {}) => { const files = { ...real.files, 'game.js': mark(code) }; site = { 'latest.json': JSON.stringify({ version, files }), [mark(code) + '.js']: damaged ? code + ' ' : code }; };

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }), context = await browser.newContext();
async function start({ folder = 'dist/Drop Everything', from = live } = {}) { asked = []; const page = await context.newPage(), began = Date.now(), sites = new Set(); page.on('request', q => sites.add(new URL(q.url()).host)); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto(pathToFileURL(resolve(folder + '/Drop Everything.html')).href + (from === null ? '' : '#live=' + encodeURIComponent(from))); await page.waitForFunction(() => window.game, null, { polling: 50, timeout: 20000 }); const r = await page.evaluate(() => [window.DROP.version, window.game.made || 'real']); await page.close(); return { version: r[0], game: r[1], ms: Date.now() - began, sites }; }

const steps = {
  async 'with no newer version, the one in the folder runs'() { mode = 'off'; const r = await start(); assert.equal(r.version, real.version); assert.equal(r.game, 'real'); },
  async 'an older version is ignored'() { mode = 'on'; publish(real.version - 1, 'window.game={made:"older"}'); assert.equal((await start()).game, 'real'); },
  async 'a newer version is fetched and runs, without fetching the songs again'() { publish(real.version + 1, 'window.game={made:"new"}'); const r = await start(); assert.equal(r.game, 'new'); assert.equal(r.version, real.version + 1); assert.equal(asked.length, 2, asked.join()); },
  async 'without internet, the newest version it already has still runs'() { mode = 'off'; assert.equal((await start()).game, 'new'); },
  async 'a damaged download is thrown away'() { mode = 'on'; publish(real.version + 2, 'window.game={made:"broken"}', { damaged: true }); assert.equal((await start()).game, 'new'); },
  async 'the jam build never runs anything but itself'() {
    const jam = 'dist/jam test'; rmSync(jam, { recursive: true, force: true }); cpSync('dist/Drop Everything', jam, { recursive: true }); const page = readFileSync(jam + '/Drop Everything.html', 'utf8'), off = page.replace(/LIVE = "[^"]*"/, 'LIVE = ""'); assert.notEqual(off, page); writeFileSync(jam + '/Drop Everything.html', off);
    mode = 'on'; publish(real.version + 9, 'window.game={made:"later"}'); for (const from of [null, live]) { const r = await start({ folder: jam, from }); assert.equal(r.game, 'real', `started from ${from}`); assert.equal(asked.length, 0); } rmSync(jam, { recursive: true });
  },
  async 'a link cannot make the game load code from another website'() { const r = await start({ from: 'https://example.com/' }); assert.ok(!r.sites.has('example.com'), [...r.sites].join()); },
  async 'a server that never answers does not hold up the game'() { mode = 'stuck'; const r = await start(); assert.equal(r.game, 'new'); assert.ok(r.ms < 6000, `took ${r.ms} ms`); },
};
let failed = 0; for (const [name, run] of Object.entries(steps)) { try { await run(); console.log('ok     ' + name); } catch (e) { failed++; console.log('NOT OK ' + name + '\n       ' + e.message.split('\n').slice(0, 3).join(' ')); } }
await browser.close(); server.closeAllConnections(); server.close(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
