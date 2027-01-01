// Plays the real page in a real browser. Takes about two minutes.
//   npm run build && npm run test:play
//   ONLY='controller|window' npm run test:play      runs only the tests whose names match
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const url = pathToFileURL(resolve('dist/Drop Everything/Drop Everything.html')).href + '#live=&window', save = process.argv[2]; if (save) mkdirSync(save, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function open(opts = {}, before) {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 }, ...opts }); page.setDefaultTimeout(+process.env.WAIT || 200000);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  if (before) await page.addInitScript(before); await page.goto(url); await page.waitForFunction(() => window.game); await page.evaluate(() => { game.stage.scale = game.stage.most = .5; game.stage.resize(); const gl = game.stage.gl; window.draw = gl.render.bind(gl); gl.render = () => { }; }); return page;   // these tests are about timing, and drawing without a graphics card is too slow for that
}
const tests = {
  async 'a perfect run hits every note, lands every drop and ends with an S'() {
    const page = await open();
    await page.evaluate(() => {      // keep a copy of what comes out of the speakers
      const real = AudioNode.prototype.connect; window.heard = []; AudioNode.prototype.connect = function (to, ...rest) {
        if (to instanceof AudioDestinationNode && !window.tap) { const C = to.context, p = window.tap = C.createScriptProcessor(4096, 2, 2); p.onaudioprocess = e => { const a = e.inputBuffer.getChannelData(0), b = new Int16Array(a.length); for (let i = 0; i < a.length; i++) b[i] = Math.max(-1, Math.min(1, a[i])) * 32767; window.heard.push([e.playbackTime, b]); }; real.call(this, p); real.call(p, to); window.rate = C.sampleRate; }
        return real.call(this, to, ...rest); };
      window.flips = []; const go = game.stage.go.bind(game.stage); game.stage.go = (s, t) => { if (game.mode === 'playing') window.flips.push([s, t, game.clock.begin]); go(s, t); };
    });
    await page.evaluate(() => { game.start(true); }); await page.waitForFunction(() => game.mode === 'playing'); await page.evaluate(() => { window.flips.length = 0; }); await page.waitForFunction(() => game.mode === 'done');
    const r = await page.evaluate(() => ({ s: game.judge.state, g: game.judge.grade(), notes: game.judge.notes.length, flips: window.flips, drops: game.song.drops, letter: document.getElementById('letter').textContent }));
    if (save) { const pcm = await page.evaluate(() => { const n = window.heard.reduce((k, h) => k + h[1].length, 0), all = new Int16Array(n); let o = 0; for (const h of window.heard) { all.set(h[1], o); o += h[1].length; } let s = ''; const b = new Uint8Array(all.buffer); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return { data: btoa(s), first: window.heard[0][0], begin: window.flips[0][2], rate: window.rate }; });
      writeFileSync(`${save}/heard.raw`, Buffer.from(pcm.data, 'base64')); writeFileSync(`${save}/heard.json`, JSON.stringify({ first: pcm.first, begin: pcm.begin, rate: pcm.rate, drops: r.drops })); await page.evaluate(() => { game.stage.gl.render = window.draw; game.stage.scale = game.stage.most = 1; }); await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(1200); await page.screenshot({ path: `${save}/done.jpg`, type: 'jpeg', quality: 85 }); }
    assert.equal(r.s.missed, 0); assert.equal(r.s.perfect, r.notes); assert.equal(r.s.dropsHit, 6); assert.equal(r.letter, 'S'); assert.equal(r.flips.length, 6);
    r.flips.forEach(([, t], i) => assert.ok(t - r.drops[i].t > -.01 && t - r.drops[i].t < .06, `flip ${i} was ${t - r.drops[i].t}s from the music`));
  },
  async 'doing nothing still reaches the end'() {
    const page = await open(); await page.evaluate(() => { game.start(false); }); await page.waitForFunction(() => game.mode === 'done'); const s = await page.evaluate(() => ({ ...game.judge.state, letter: game.judge.grade().letter, notes: game.judge.notes.length }));
    assert.equal(s.score, 0); assert.equal(s.missed, s.notes); assert.equal(s.letter, 'D');
  },
  async 'hiding the tab pauses, and nothing is missed while away'() {
    const page = await open(); await page.evaluate(() => { game.start(false); }); await page.waitForFunction(() => game.clock?.last > 4);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); const a = await page.evaluate(() => [game.mode, game.clock.last, game.judge.state.missed]);
    await page.waitForTimeout(4000); const b = await page.evaluate(() => [game.mode, game.clock.last, game.judge.state.missed]); assert.equal(a[0], 'paused'); assert.deepEqual(b, a);
    await page.evaluate(() => Object.defineProperty(document, 'hidden', { value: false, configurable: true })); await page.evaluate(() => { game.resume(); }); await page.waitForFunction(() => game.mode === 'playing' && Number.isFinite(game.clock.last)); const back = await page.evaluate(() => game.clock.last); await page.waitForFunction(t => game.clock.last > t + .5, a[1]);
    const c = await page.evaluate(() => [game.clock.last, game.judge.state.missed]); assert.ok(back < a[1] - 2 && back > a[1] - 4, `came back at ${back}, paused at ${a[1]}`); assert.ok(c[1] >= a[2] && c[1] <= a[2] + 3, 'notes before the pause were judged again');
  },
  async 'another window taking over while you hold everything never scores a drop'() {
    const page = await open(); await page.evaluate(() => game.start(false)); await page.waitForFunction(() => game.clock?.last > game.song.drops[0].start + .2);
    const r = await page.evaluate(() => new Promise(done => { const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })), codes = ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK'], d = game.song.drops[0]; for (const c of codes) key('keydown', c);
      const run = () => { if (game.clock.at(performance.now()) < d.t - .03) return setTimeout(run, 2); const held = game.judge.state.build?.held, before = game.judge.state.score; dispatchEvent(new Event('blur')); setTimeout(() => done({ held, before, after: game.judge.state.score, drops: game.judge.state.dropsHit, mode: game.mode, keys: game.judge.keys }), 250); }; run(); }));
    assert.equal(r.held, true); assert.deepEqual([r.after, r.drops, r.mode], [r.before, 0, 'paused']); assert.deepEqual(r.keys, [null, null, null, null, null]);
    await page.evaluate(() => { game.resume(); dispatchEvent(new Event('blur')); }); await page.waitForTimeout(2600); assert.equal(await page.evaluate(() => game.mode), 'paused', 'play started again behind another window');
  },
  async 'unplugging a controller lets go of its buttons and pauses'() {
    const page = await open(); await page.evaluate(() => { window.pad = { index: 0, connected: true, mapping: 'standard', id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) }; navigator.getGamepads = () => [window.pad]; game.start(false); });
    await page.waitForFunction(() => game.clock?.last > 1); await page.evaluate(() => { window.pad.buttons[6].value = 1; }); await page.waitForFunction(() => game.judge.keys[0] !== null);
    await page.evaluate(() => { window.pad = null; }); await page.waitForFunction(() => game.mode === 'paused'); assert.deepEqual(await page.evaluate(() => game.judge.keys), [null, null, null, null, null]);
    await page.evaluate(() => game.resume()); await page.waitForFunction(() => game.mode === 'playing'); const k = await page.evaluate(() => { const key = type => dispatchEvent(new KeyboardEvent(type, { code: 'KeyS', bubbles: true })); key('keydown'); const down = game.judge.keys[0] !== null; key('keyup'); return [down, game.judge.keys[0]]; }); assert.deepEqual(k, [true, null]);
  },
  async 'the keyboard plays notes and lands a drop'() {
    const page = await open(); await page.evaluate(() => { game.start(false); });
    const s = await page.evaluate(() => new Promise(done => { const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })), codes = ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK'], acts = [];
      for (const [t, lane, hold] of game.song.charts.normal.filter(n => n[0] < 11)) acts.push([t, 'keydown', codes[lane]], [t + (hold || .05), 'keyup', codes[lane]]); const d = game.song.drops[0]; for (const c of codes) acts.push([d.start + .2, 'keydown', c], [d.t, 'keyup', c]); acts.sort((a, b) => a[0] - b[0]);
      const run = () => { const now = game.clock ? game.clock.at(performance.now()) : -9; while (acts.length && acts[0][0] <= now) { const [, type, code] = acts.shift(); key(type, code); } if (now > d.t + 1) return done({ ...game.judge.state, world: game.song.stops[game.stage.at].world }); setTimeout(run, 2); }; run(); }));
    assert.ok(s.perfect + s.good >= 14, `only ${s.perfect + s.good} notes`); assert.equal(s.dropsHit, 1); assert.equal(s.world, 'sea');
  },
  async 'a controller alone can go through the menu and start a song'() {
    const page = await open(); await page.evaluate(() => { window.pad = { index: 0, connected: true, mapping: 'standard', id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) }; navigator.getGamepads = () => [window.pad]; });
    const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))), tap = async b => { await page.evaluate(b => { window.pad.buttons[b].value = 1; }, b); await frames(); await page.evaluate(b => { window.pad.buttons[b].value = 0; }, b); await frames(); }, where = () => page.evaluate(() => [game.menu.page?.name, game.menu.at]);
    await page.waitForTimeout(300); await tap(13); await tap(13); assert.deepEqual(await where(), ['title', 2]); await tap(0); assert.deepEqual(await where(), ['controls', 0]); await tap(15); assert.equal(await page.evaluate(() => game.set.control), 'pad'); await tap(1); assert.deepEqual(await where(), ['title', 2]);
    await tap(12); await tap(12); await tap(0); assert.deepEqual(await where(), ['levels', 1]); await tap(0); await page.waitForFunction(() => game.clock?.last > .2); assert.equal(await page.evaluate(() => document.querySelector('#keys').textContent), 'LTLBRBRTA');
    await tap(9); assert.deepEqual(await where(), ['paused', 0]); assert.equal(await page.evaluate(() => game.mode), 'paused');
  },
  async 'menu music plays through the menu, fades before a song, and can be turned off'() {
    const page = await open(), level = () => page.evaluate(() => new Promise(done => { const a = game.sound.ctx.createAnalyser(), d = new Float32Array(2048); game.sound.level.connect(a); let top = 0, n = 0; const look = () => { a.getFloatTimeDomainData(d); for (const v of d) top = Math.max(top, Math.abs(v)); if (++n < 12) setTimeout(look, 40); else { game.sound.level.disconnect(a); done(top); } }; look(); }));
    await page.keyboard.press('ArrowDown'); await page.waitForFunction(() => game.lounge?.bar() > .2, null, { polling: 100 }); assert.ok(await level() > .02, 'silent menu'); const before = await page.evaluate(() => game.lounge.bar()); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => game.menu.page.name), 'controls'); assert.ok(await page.evaluate(() => game.lounge.bar()) > before, 'the music started over on another page');
    await page.evaluate(() => { game.set.lounge = false; game.home(); }); await page.waitForTimeout(400); assert.ok(await level() < .001, 'still playing when turned off'); await page.evaluate(() => { game.set.lounge = true; game.home(); }); await page.waitForFunction(() => game.lounge.bar() > .1, null, { polling: 100 });
    await page.evaluate(() => { game.start(false); }); await page.waitForFunction(() => game.mode === 'playing'); assert.equal(await page.evaluate(() => game.lounge.bar()), null); await page.waitForFunction(() => game.clock?.last > -1.5); assert.ok(await page.evaluate(() => game.clock.last) < 0); assert.ok(await level() < .001, 'menu music runs into the song');
    await page.evaluate(() => { game.pause(); }); assert.equal(await page.evaluate(() => game.lounge.bar()), null); await page.evaluate(() => { game.home(); }); await page.waitForFunction(() => game.lounge.bar() > .1, null, { polling: 100 });
  },
  async 'the guitar alone can start a song, play the notes and swing through the drop'() {
    // A real neck rests at about 7%, and a small lift from there has to count.
    const page = await open({}, () => { const heard = []; window.sent = []; window.chrome = Object.assign(window.chrome || {}, { webview: { addEventListener: (_, f) => heard.push(f), postMessage: m => window.sent.push(m.type) } }); window.strings = (g = {}) => heard.forEach(f => f({ data: { type: 'guitar', connected: true, frets: 0, strum: 0, tilt: 0, whammy: 0, start: false, select: false, left: false, right: false, age: 0, ...g } })); });
    const does = async g => { await page.evaluate(g => { strings(g); strings(); }, g); await page.waitForTimeout(90); }, where = () => page.evaluate(() => [game.menu.page?.name, game.menu.at]);
    assert.deepEqual(await page.evaluate(() => window.sent), ['guitar-ready', 'keyboard'], 'it asks for the guitar, and says who should have the keyboard'); await does({ strum: 1 }); await does({ strum: 1 }); assert.deepEqual(await where(), ['title', 2]); await does({ frets: 1 }); assert.deepEqual(await where(), ['controls', 0]); await does({ right: true }); await does({ right: true }); assert.equal(await page.evaluate(() => game.set.control), 'guitar'); await does({ frets: 2 }); await does({ frets: 1 }); assert.deepEqual([await where(), await page.evaluate(() => game.set.control)], [['controls', 0], 'guitar'], 'frets only light up here'); await does({ select: true }); assert.deepEqual(await where(), ['title', 2]);
    await does({ strum: -1 }); await does({ strum: -1 }); await does({ frets: 1 }); await does({ frets: 1 }); await page.waitForFunction(() => game.clock?.last > -2);
    const s = await page.evaluate(() => new Promise(done => { const d = game.song.drops[0], acts = [], chords = new Map(); for (const [t, lane] of game.song.charts.normal.filter(n => n[0] < 9.9)) chords.set(t, (chords.get(t) || 0) | 1 << lane);
      for (const [t, frets] of chords) acts.push([t - .06, { frets }], [t, { frets, strum: 1 }], [t + .04, { frets }]); acts.push([d.start + .2, { frets: 31 }], [d.t, { frets: 31, tilt: .28 }], [d.t + .1, { tilt: .28 }], [d.t + .3, {}]); acts.sort((a, b) => a[0] - b[0]); let lit = 0;
      const run = () => { const now = game.clock.at(performance.now()); while (acts.length && acts[0][0] <= now) strings({ tilt: .07, ...acts.shift()[1] }); lit = Math.max(lit, game.judge.keys.filter(k => k !== null).length); if (now > d.t - .15 && now < d.t) window.said = document.querySelector('#word').textContent; if (now > d.t + 1) return done({ ...game.judge.state, lit, notes: game.judge.notes.filter(n => n.t < 9.9).length, world: game.song.stops[game.stage.at].world, using: game.controls.using, said: window.said }); setTimeout(run, 2); }; run(); }));
    assert.ok(s.perfect + s.good >= s.notes - 1, `only ${s.perfect + s.good} of ${s.notes} notes`); assert.deepEqual([s.dropsHit, s.world, s.using, s.lit, s.said], [1, 'sea', 'guitar', 5, 'SWING']);
    await page.evaluate(() => strings({ connected: false })); assert.equal(await page.evaluate(() => game.mode), 'paused');
  },
};
let failed = 0; await Promise.all(Object.entries(tests).filter(([name]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(name)).map(async ([name, run]) => { try { await run(); console.log('ok     ' + name); } catch (e) { failed++; console.log('NOT OK ' + name + '\n       ' + e.message.split('\n').slice(0, 4).join(' ')); } }));
if (errors.length) { failed++; console.log('ERRORS', [...new Set(errors)].slice(0, 5)); } await browser.close(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
