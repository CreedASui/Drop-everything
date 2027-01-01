// Ties everything together: screens, the main loop, and who hears about what.
import song from '../songs/sol-de-janeiro.json';
import audio from '../songs/sol-de-janeiro.mp3';
import { Judge } from './judge.js';
import { SongClock } from './clock.js';
import { Sound } from './audio.js';
import { Stage } from './stage.js';
import { Input } from './input.js';
import { Autoplay } from './autoplay.js';
import { Hud } from './hud.js';

const $ = id => document.getElementById(id), LEAD = 2.8;
const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', touch);
const saved = (() => { try { return JSON.parse(localStorage.getItem('drop-everything') || '{}'); } catch { return {}; } })();
const set = { level: 'normal', shift: 0, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, ...saved };
const keep = () => { try { localStorage.setItem('drop-everything', JSON.stringify(set)); } catch { } };

const stage = new Stage($('view'), song, { phone: touch }), hud = new Hud(), quiet = { ...song, drops: [], charts: { none: [] } };
let sound = null, clock = null, judge = new Judge(quiet, 'none'), auto = null, mode = 'title', last = performance.now(), waiting = null, counting = 0, shown = 0;
stage.jump(3);

function screen(name) { mode = name; for (const id of ['title', 'paused', 'done']) $(id).hidden = id !== name; hud.show(name === 'playing' || name === 'counting'); $('go').hidden = !(touch && name === 'playing'); }

async function start(watch) {
  if (mode === 'loading') return; mode = 'loading'; $('play').textContent = 'Loading';
  try {
    sound ||= new Sound(); await sound.ctx.resume(); if (!sound.buffer) await sound.load(audio);
    judge = new Judge(song, set.level); auto = watch ? new Autoplay(judge) : null; stage.reset(); stage.jump(0); waiting = null; hud.shown = 0; hud.said = { text: '', kind: '', from: 0 }; hud.hinted = -9;
    clock = new SongClock(() => sound.read()); clock.offset = set.shift / 1000; clock.start(sound.play(LEAD)); sound.open(0); sound.volume(1); input.clear(); screen('playing');
  } catch (e) { console.error(e); screen('title'); }
  $('play').textContent = 'Play';
}
function pause() { if (mode !== 'playing') return; clock.pause(performance.now()); sound.ctx.suspend(); sound.hush(); input.clear(); screen('paused'); }
function resume() {
  if (mode !== 'paused') return; screen('counting'); let n = 3; const box = $('count'); box.hidden = false; box.textContent = n; clearInterval(counting);
  counting = setInterval(() => { if (--n) { box.textContent = n; return; } clearInterval(counting); box.hidden = true; if (mode !== 'counting') return; sound.ctx.resume(); clock.resume(performance.now()); screen('playing'); }, 550);
}
function leave() { clearInterval(counting); $('count').hidden = true; sound?.stop(); sound?.ctx.suspend(); judge = new Judge(quiet, 'none'); auto = null; stage.reset(); stage.jump(3); screen('title'); }
function finish() {
  const g = judge.grade(), s = judge.state; sound.stop(); $('letter').textContent = g.letter; $('letter').style.color = { S: 'var(--c)', A: 'var(--d)', B: 'var(--b)', C: 'var(--a)', D: '#8b90ab' }[g.letter];
  $('f1').textContent = s.score.toLocaleString('en-US'); $('f2').textContent = `${s.dropsHit} of ${judge.drops.length}`; $('f3').textContent = s.best; $('f4').textContent = Math.round(g.accuracy * 100) + '%'; screen('done');
}

const at = stamp => clock.at(stamp > 0 ? stamp : performance.now());
const mine = () => mode === 'playing' && !auto;
const input = new Input($('view'), {
  down: (lane, t) => { if (mine()) { const s = at(t); judge.advance(s); judge.down(lane, s); } }, up: (lane, t) => { if (mode === 'playing' && !auto) judge.up(lane, at(t)); },
  fire: t => { if (mine()) judge.fire(at(t)); }, pause: () => mode === 'playing' ? pause() : mode === 'paused' ? resume() : 0, ready: mine,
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
  if (mode === 'title') {     // the title breathes in and lets go, and every third time the world flips
    const beat = wall / 2180, p = beat % 1, n = Math.floor(beat); if (!set.calm) $('t1').style.fontStretch = (p < .08 ? 150 : p < .93 ? 150 - 96 * ((p - .08) / .85) ** 1.6 : 54 + 96 * ((p - .93) / .07) ** 2) + '%';
    if (n !== shown) { shown = n; if (n % 3 === 0 && !set.calm) { const stop = 1 + (n / 3) % (song.stops.length - 1); if (song.stops[stop].world !== song.stops[stage.at].world) { stage.go(stop, now); stage.drop = { age: 0, good: true }; } } }
  }
  if (clock && mode !== 'title' && mode !== 'loading') {
    clock.sync(performance.now()); now = clock.frame(wall); if (now === -Infinity) now = -LEAD;
    if (mode === 'playing') {
      auto?.run(now); judge.advance(now); const b = judge.state.build; if (b?.held) sound.build(b.t - now); for (const e of judge.events.splice(0)) hear(e, now);
      if (waiting && now >= waiting.at - .004) { stage.drop = { age: 0, good: true }; stage.go(waiting.index + 1, now); sound.drop(true); hud.say('DROP', 'drop', now); navigator.vibrate?.(60); waiting = null; }
      sound.open(stage.color); if (now > song.seconds - .15) finish();
    }
    hud.place(stage); hud.update(now, judge, set.calm);
  }
  const live = mode !== 'title' && mode !== 'loading';
  stage.render({ now, dt: mode === 'paused' || mode === 'counting' ? 0 : dt, judge, live, calm: set.calm, wall: wall / 1000 }); if (mode === 'playing') stage.pace(ms);
}

const refresh = () => { document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === set.level)); document.querySelectorAll('output').forEach(o => o.textContent = `${set.shift > 0 ? '+' : ''}${set.shift} ms`); $('calm').setAttribute('aria-pressed', set.calm); };
document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { set.level = b.dataset.level; keep(); refresh(); });
document.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => { set.shift = Math.max(-300, Math.min(400, set.shift + +b.dataset.shift)); if (clock) clock.offset = set.shift / 1000; keep(); refresh(); });
$('calm').onclick = () => { set.calm = !set.calm; keep(); refresh(); };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { });
$('full').hidden = !document.fullscreenEnabled; document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
$('play').onclick = () => start(false); $('watch').onclick = () => start(true); $('resume').onclick = resume; $('again').onclick = $('replay').onclick = () => start(!!auto); $('quit').onclick = $('home').onclick = leave; $('go').onclick = () => mine() && judge.fire(at(performance.now()));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => { if (!auto) pause(); });
refresh(); screen('title'); requestAnimationFrame(frame);
window.game = { get judge() { return judge; }, get mode() { return mode; }, get clock() { return clock; }, stage, song, set, Judge, Autoplay, start, pause };
