// Ties everything together: screens, the main loop, and who hears about what.
import './page.js';
import song from '../songs/sol-de-janeiro.json';
import { Judge } from './judge.js';
import { SongClock } from './clock.js';
import { Sound } from './audio.js';
import { Stage } from './stage.js';
import { Input } from './input.js';
import { Autoplay } from './autoplay.js';
import { Hud } from './hud.js';
import { rehearse } from './rehearse.js';
import { countIn } from './cue.js';
import { isFull, goFull, toggleFull } from './fullscreen.js';

const $ = id => document.getElementById(id), LEAD = 2.8, BACK = 3;     // seconds of quiet before a song, and how far a pause takes you back
const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', touch);
const saved = (() => { try { return JSON.parse(localStorage.getItem('drop-everything') || '{}'); } catch { return {}; } })();
const set = { level: 'normal', shift: 0, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, ...saved };
const keep = () => { try { localStorage.setItem('drop-everything', JSON.stringify(set)); } catch { } };

const stage = new Stage($('view'), song, { phone: touch }), hud = new Hud(), quiet = { ...song, drops: [], charts: { none: [] } };
let sound = null, clock = null, judge = new Judge(quiet, 'none'), auto = null, mode = 'title', last = performance.now(), waiting = null, shown = 0, from = -LEAD;
const counts = song.drops.map(d => countIn(song, d));
stage.jump(3);

function screen(name) { mode = name; for (const id of ['press', 'title', 'loading', 'paused', 'done']) $(id).hidden = id !== name; hud.show(name === 'playing' || name === 'loading'); $('hud').classList.toggle('loading', name === 'loading'); $('go').hidden = !(touch && name === 'playing'); }

// Get the song and every world ready. This starts behind the title, so there's little left to do when someone presses Play.
let loaded = null; const load = () => loaded ||= (async () => { await stage.prepare(); sound ||= new Sound(); if (!sound.buffer) { const name = song.audio.replace('.mp3', ''); await window.DROP.file(`songs/${name}.js`); await sound.load(window.SONGS[name]); delete window.SONGS[name]; } })();
// The loading screen plays through the one big move of the game. It also draws every big word once, which takes a moment the first time.
let aim = 0, seen = 0, arrived = null;
function wait(last) {
  if (mode !== 'loading') return; const t = performance.now(); seen = Math.min(aim, seen + (t - last) / 1300); const p = seen;
  $('bar').style.transform = `scaleX(${p})`; hud.load(p); if (p >= 1) arrived?.(); else requestAnimationFrame(() => wait(t));
}

async function start(watch) {
  if (mode === 'loading') return; aim = seen = 0; screen('loading'); wait(performance.now()); const there = new Promise(ok => { arrived = ok; });
  try {
    sound ||= new Sound(); const awake = sound.ctx.resume(); sound.stop(); let busy = true; const tell = () => { if (busy) { aim = (stage.done || 0) * .5; setTimeout(tell, 50); } }; tell();
    await Promise.all([load(), awake]); busy = false; await rehearse(stage, song, set.level, p => { aim = .5 + .5 * p; }); await there;
    judge = new Judge(song, set.level); auto = watch ? new Autoplay(judge) : null; stage.reset(); stage.jump(0); waiting = null; hud.shown = 0; hud.hinted = -9; hitches.length = 0; from = -LEAD;
    clock = new SongClock(() => sound.read()); clock.offset = set.shift / 1000; clock.start(sound.play(LEAD)); sound.open(0); sound.volume(1); input.clear(); hud.say('DROP', 'drop', from); screen('playing');
  } catch (e) { console.error(e); loaded = null; screen('title'); }
}
function pause() {
  if (mode === 'resuming') { sound.ctx.suspend(); screen('paused'); return; }      // another window took over before play started again
  if (mode !== 'playing') return; clock.pause(performance.now()); sound.ctx.suspend(); sound.hush(); judge.letGo(clock.last); input.clear(); screen('paused');
}
// Coming back starts three seconds earlier, so there's time to find your place.
async function resume() {
  if (mode !== 'paused') return; const to = Math.max(-1, clock.last - BACK); mode = 'resuming'; await sound.ctx.resume(); if (mode !== 'resuming') { if (mode === 'paused') sound.ctx.suspend(); return; }
  from = to - .15; judge.rewind(to); stage.rewind(); if (auto) auto = new Autoplay(judge, to); clock.start(sound.play(.15 + Math.max(0, -to), Math.max(0, to)), performance.now()); input.clear(); screen('playing');
}
function leave() { sound?.stop(); sound?.ctx.suspend(); judge = new Judge(quiet, 'none'); auto = null; stage.reset(); stage.jump(3); screen('title'); }
function finish() {
  const g = judge.grade(), s = judge.state; sound.stop(); $('letter').textContent = g.letter; $('letter').style.color = { S: 'var(--c)', A: 'var(--d)', B: 'var(--b)', C: 'var(--a)', D: '#8b90ab' }[g.letter];
  $('f1').textContent = s.score.toLocaleString('en-US'); $('f2').textContent = `${s.dropsHit} of ${judge.drops.length}`; $('f3').textContent = s.best; $('f4').textContent = Math.round(g.accuracy * 100) + '%'; screen('done');
}

const at = stamp => clock.at(stamp > 0 ? stamp : performance.now());
const mine = () => mode === 'playing' && !auto;
const input = new Input($('view'), {
  down: (lane, t) => { if (mine()) { const s = at(t); judge.advance(s); judge.down(lane, s); } }, up: (lane, t) => { if (mode === 'playing' && !auto) judge.up(lane, at(t)); },
  fire: t => { if (mine()) judge.fire(at(t)); }, pause: () => mode === 'playing' ? pause() : mode === 'paused' ? resume() : 0, ready: mine, lost: () => pause(),
  wide: () => { const d = judge.drops[judge.nextDrop]; return !!d && clock.last > d.start - .3; },
});

// What everyone does when something happens.
function hear(e, now) {
  if (e.type === 'hit') { stage.hit(e.lane, now, e.perfect ? 1 : .55); sound.tick(e.perfect); if (!e.perfect) hud.hint(e.off < 0 ? 'early' : 'late', now); }
  else if (e.type === 'held') stage.hit(e.lane, now, .8);
  else if (e.type === 'miss' || e.type === 'stray') sound.dip();
  else if (e.type === 'slip') sound.slip();
  else if (e.type === 'fire') { stage.drop = { age: .25, good: true }; }
  else if (e.type === 'drop') {
    if (e.result === 'miss') { stage.drop = { age: 0, good: false }; sound.drop(false); hud.say(judge.keys.some(k => k !== null) ? 'Too late' : 'Missed', 'miss', now); }
    else waiting = e;      // let go a little early? The world still flips exactly with the music.
  }
}

function frame(wall) {
  requestAnimationFrame(frame); const ms = wall - last, dt = Math.min(.05, ms / 1000); last = wall; input.poll(wall); stage.resize();
  let now = 41 + wall / 1000 % 900;
  if (mode === 'title' || mode === 'press') {     // the title breathes in and lets go, and every third time the world flips
    const beat = wall / 2180, p = beat % 1, n = Math.floor(beat); if (!set.calm) $('t1').style.fontStretch = $('t3').style.fontStretch = (p < .08 ? 150 : p < .93 ? 150 - 96 * ((p - .08) / .85) ** 1.6 : 54 + 96 * ((p - .93) / .07) ** 2) + '%';
    if (n !== shown) { shown = n; if (n % 3 === 0 && !set.calm && stage.ready) { const stop = 1 + (n / 3) % (song.stops.length - 1); if (song.stops[stop].world !== song.stops[stage.at].world) { stage.go(stop, now); stage.drop = { age: 0, good: true }; } } }
  }
  if (mode === 'loading' || !stage.ready) return;
  if (clock && mode !== 'title' && mode !== 'press') {
    clock.sync(performance.now()); now = clock.frame(wall); if (now === -Infinity) now = from;
    if (mode === 'playing') {
      auto?.run(now); judge.advance(now); const b = judge.state.build; if (b?.held) sound.build(b.t - now); for (const e of judge.events.splice(0)) hear(e, now);
      if (waiting && now >= waiting.at - .004) { stage.drop = { age: 0, good: true }; stage.go(waiting.index + 1, now); sound.drop(true); hud.say('DROP', 'drop', now); navigator.vibrate?.(60); waiting = null; }
      sound.open(stage.color); if (now > song.seconds - .15) finish();
    }
    hud.place(stage); hud.update(now, judge, set.calm, counts);
  }
  const free = !judge.state.build && stage.next < 0 && stage.drop.age > 1.5;
  stage.render({ now, dt: mode === 'paused' || mode === 'resuming' ? 0 : dt, judge, live: mode !== 'title' && mode !== 'press', calm: set.calm, wall: wall / 1000 });
  if (mode === 'playing') { stage.pace(ms, free); if (ms > 34 && now > .5) hitches.push([+now.toFixed(2), Math.round(ms)]); }
}
const hitches = [];      // every moment of play that took longer than two normal frames

const refresh = () => { document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === set.level)); document.querySelectorAll('output').forEach(o => o.textContent = `${set.shift > 0 ? '+' : ''}${set.shift} ms`); $('calm').setAttribute('aria-pressed', set.calm); };
document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { set.level = b.dataset.level; keep(); refresh(); });
document.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => { set.shift = Math.max(-300, Math.min(400, set.shift + +b.dataset.shift)); if (clock) clock.offset = set.shift / 1000; keep(); refresh(); });
$('calm').onclick = () => { set.calm = !set.calm; keep(); refresh(); };
$('full').onclick = toggleFull; document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
$('play').onclick = () => start(false); $('watch').onclick = () => start(true); $('resume').onclick = resume; $('again').onclick = $('replay').onclick = () => start(!!auto); $('quit').onclick = $('home').onclick = leave; $('go').onclick = () => mine() && judge.fire(at(performance.now()));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => { if (!auto) pause(); });
refresh(); requestAnimationFrame(frame);
if (isFull()) screen('title'); else { screen('press'); const begin = () => { removeEventListener('keydown', begin); removeEventListener('pointerdown', begin); goFull(); screen('title'); }; addEventListener('keydown', begin); addEventListener('pointerdown', begin); }
window.game = { get judge() { return judge; }, get mode() { return mode; }, get clock() { return clock; }, stage, song, set, Judge, Autoplay, start, pause, resume, hitches };
load().then(() => $('view').classList.add('on')).catch(e => console.error(e));
