// Ties everything together: the screens, the main loop, and who hears about what.
import './page.js';
import { SONGS } from './songs.js';
import { GENRES, byTitle, inGenre, following } from './genres.js';
import { WORLDS } from './worlds/index.js';
import { Judge } from './judge.js';
import { Guitar } from '../guitar/guitar.js';
import { SongClock } from './clock.js';
import { Sound } from './audio.js';
import { Stage } from './stage.js';
import { SPEED, setSpeed, shared } from './shaders.js';
import { Controls, DEFAULTS, isSony } from './controls.js';
import { Keyboard } from './keyboard.js';
import { Autoplay } from './autoplay.js';
import { Hud } from './hud.js';
import { Menu, el, icon } from './menu.js';
import { menuLoop } from './menu-loop.js';
import { previews, taste } from './preview.js';
import { rehearse } from './rehearse.js';
import { countIn } from './cue.js';
import { isFull, goFull, toggleFull } from './fullscreen.js';
import { LANES, NAMES, setRows } from './lanes.js';
import { rowsFor } from './rows.js';
import { library } from './mysongs/store.js';

const $ = id => document.getElementById(id), LEAD = 2.8, BACK = 3;     // seconds of quiet before a song, and how far a pause takes you back
const app = window.chrome?.webview, copy = o => JSON.parse(JSON.stringify(o));
const saved = (() => { try { return JSON.parse(localStorage.getItem('drop-everything') || '{}'); } catch { return {}; } })();
const set = { level: 'normal', shift: 0, pace: 100, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, music: 10, effects: 10, rumble: true, lounge: true, control: 'keys', song: '', genre: '', keys: copy(DEFAULTS.keys), pad: copy(DEFAULTS.pad), custom: {}, best: {}, ...saved };
const keep = () => { try { localStorage.setItem('drop-everything', JSON.stringify(set)); } catch { } };

// How fast the board comes at the player. Slower boards leave more time to read the notes.
const SPEEDS = { easy: 22, normal: 28, hard: 35, expert: 42 }, speed = () => SPEEDS[set.level] * set.pace / 100;
setSpeed(speed()); setRows(shared.uRows.value = rowsFor(set.level));

let song = SONGS.find(s => s.title === set.song) || SONGS[0], counts = song.drops.map(d => countIn(song, d));
const stage = new Stage($('view'), song), hud = new Hud(), menu = new Menu($('menu')), quiet = () => new Judge({ ...song, drops: [], charts: { none: [] } }, 'none');
let sound = null, clock = null, judge = quiet(), guitar = new Guitar(judge), auto = null, mode = 'menu', last = performance.now(), waiting = null, shown = 0, from = -LEAD, tier = 1, buzzed = -9;      // the multiplier and the last shake of the controller
const hitches = [];      // every moment of play that took longer than two normal frames
const rest = () => { stage.reset(); stage.jump(Math.min(3, song.stops.length - 1)); };      // what the menu shows behind it
rest();

// 'press', 'menu', 'loading', 'playing', 'paused', 'resuming' or 'done'
function go(name) {
  mode = name; $('press').hidden = name !== 'press'; $('loading').hidden = name !== 'loading'; hud.show(name === 'playing' || name === 'loading'); $('hud').classList.toggle('loading', name === 'loading'); document.body.style.cursor = name === 'playing' || name === 'loading' ? 'none' : '';
  if (!['menu', 'paused', 'done'].includes(name)) menu.close(); music(['press', 'menu', 'done'].includes(name));
}

// ---------------------------------------------------------------- loading

// Get the song and every world ready. This starts behind the title, so there's little left to do when someone presses Play.
let loaded = null;
const load = () => loaded ||= (async () => { const mine = song, turn = stage.turn; await stage.prepare(); const buffer = sound.of === mine ? sound.buffer : await unpack(mine); if (mine === song) { sound.buffer = buffer; sound.of = mine; if (turn === stage.turn) $('view').classList.add('on'); } })();
// Songs that came with the game, and songs the player added from this computer.
const MINE = 'My songs', lib = library(() => sound.ctx, SONGS.map(s => ({ name: s.title, worlds: [...new Set(s.stops.map(x => x.world))], flip: s.flip || 'hex' }))), unpack = s => s.localId ? lib.decode(s) : sound.fetch(s.audio.replace('.mp3', ''));
const alphabetical = byTitle(SONGS);
const mark = s => s.localId || s.title, tag = s => s.scoreTag || s.title, group = name => name === MINE ? lib.songs() : inGenre(alphabetical, name);
// Pick another song, or the same one in other worlds. The picture goes dark until its worlds are ready.
function choose(next, again = false) {
  if (next === song && !again) return; song = next; set.song = mark(song); keep(); counts = song.drops.map(d => countIn(song, d)); $('view').classList.remove('on'); sound.buffer = sound.of = null; judge = quiet(); guitar = new Guitar(judge); stage.change(song); rest(); loaded = null; load().catch(e => console.error(e));
}
// Behind the lists of songs stands a picture of the highlighted song, so it always fits the music. The real world takes over when it's ready.
let behind = '', front = 0; window.DROP?.file('songs/pictures.js').catch(() => { });
function backdrop(name) { if (name === behind || name && !window.PICTURES) return; behind = name; const all = $('scene').children; all[front].classList.remove('on'); if (!name) return; front = 1 - front; all[front].src = window.PICTURES[name] || ''; all[front].classList.toggle('on', !!window.PICTURES[name]); }
const slug = s => (s.localId ? SONGS.find(x => x.title === lib.themeOf(s)) || SONGS[0] : s).audio.replace('.mp3', ''), faceOf = name => { const songs = group(name); return songs.includes(song) ? song : songs[0]; };
// Codex's "Low Orbit" plays behind the menu. It keeps going from page to page and fades away before a song.
let lounge = null; const LOUNGE = { seconds: 69.8181875, beats: 128, gain: .36 };
function music(on) { if (!sound) return; lounge ||= menuLoop(sound.ctx, sound.level, () => sound.fetch('low-orbit'), LOUNGE); if (on && set.lounge && !tasting) { volume(); lounge.show(); } else lounge.hide(); }

// In the song list, the highlighted song plays instead.
let tasting = false; const tastes = previews(s => { const t = taste(s); volume(); return menuLoop(sound.ctx, sound.level, () => unpack(s), { seconds: t.seconds, beats: t.beats, offset: t.offset, gain: .62 }); }, on => { tasting = on; music(['menu', 'done'].includes(mode)); });

// The loading screen plays through the one big move of the game. It also draws every big word once, which takes a moment the first time.
let aim = 0, seen = 0, arrived = null;
function wait(last) {
  if (mode !== 'loading') return; const t = performance.now(); seen = Math.min(aim, seen + (t - last) / 1300); const p = seen;
  $('bar').style.transform = `scaleX(${p})`; hud.load(p); if (p >= 1) arrived?.(); else requestAnimationFrame(() => wait(t));
}

// With `watch` the game plays itself. Only tests and the trailer use that.
async function start(watch) {
  if (mode === 'loading') return; aim = seen = 0; $('song').dir = 'auto'; $('song').textContent = $('song').title = song.title; go('loading'); wait(performance.now()); const there = new Promise(ok => { arrived = ok; });
  try {
    const awake = sound.ctx.resume(); sound.stop(); let busy = true; const tell = () => { if (busy) { aim = (stage.done || 0) * .5; setTimeout(tell, 50); } }; tell();
    if (song.localId && await lib.renew(song)) { counts = song.drops.map(d => countIn(song, d)); stage.change(song); loaded = null; }      // notes from an older version of the game
    if (stage.board(speed(), rowsFor(set.level))) loaded = null;      // another difficulty, another board
    await Promise.all([load(), awake]); busy = false; await rehearse(stage, song, set.level, p => { aim = .5 + .5 * p; }); await there;
    judge = new Judge(song, set.level); guitar = new Guitar(judge); auto = watch ? new Autoplay(judge) : null; stage.reset(); stage.jump(0); waiting = null; hud.shown = 0; hud.hinted = -9; hitches.length = 0; from = -LEAD; controls.using = controls.here(set.control) ? set.control : 'keys'; label();
    clock = new SongClock(() => sound.read()); clock.offset = set.shift / 1000; clock.start(sound.play(LEAD)); sound.open(0); volume(); controls.clear(); hud.say('DROP', 'drop', from); go('playing');
  } catch (e) { console.error(e); loaded = null; home(); if (song.localId) { $('note').textContent = e.message; choose(SONGS[0]); } }
}

// ---------------------------------------------------------------- pausing and finishing

function pause() {
  if (mode === 'resuming') { sound.ctx.suspend(); go('paused'); menu.show(pausedPage); return; }      // another window took over before play started again
  if (mode !== 'playing') return; clock.pause(performance.now()); sound.ctx.suspend(); sound.hush(); guitar.letGo(clock.last); judge.letGo(clock.last); controls.clear(); go('paused'); menu.show(pausedPage);
}
// Coming back starts three seconds earlier, so there's time to find your place.
async function resume() {
  if (mode !== 'paused') return; const to = Math.max(-1, clock.last - BACK); go('resuming'); await sound.ctx.resume(); if (mode !== 'resuming') { if (mode === 'paused') sound.ctx.suspend(); return; }
  from = to - .15; judge.rewind(to); stage.rewind(); if (auto) auto = new Autoplay(judge, to); clock.offset = set.shift / 1000; clock.start(sound.play(.15 + Math.max(0, -to), Math.max(0, to)), performance.now()); volume(); controls.clear(); label(); go('playing');
}
function home() { sound?.stop(); sound?.ctx.resume(); judge = quiet(); guitar = new Guitar(judge); auto = null; rest(); go('menu'); menu.close(); menu.show(titlePage); }
function finish() {
  sound.stop(); const key = `${tag(song)} ${set.level}`, { score } = judge.state; fresh = !auto && score > 0 && score > (set.best[key] || 0); if (fresh) { set.best[key] = score; keep(); } go('done'); menu.close(); menu.show(donePage);
}
let fresh = false;
function exit() { app ? app.postMessage({ type: 'quit' }) : window.close(); setTimeout(() => { $('note').textContent = 'Press Alt + F4 to close the game.'; }, 500); }
const volume = () => { sound?.volume(set.music / 10, set.effects / 10); };

// ---------------------------------------------------------------- every screen

const big = (...words) => { const h = el('h1'); h.append(...words.map(([name, text]) => el('span', name, text))); return h; }, step = n => v => Math.max(0, Math.min(10, v + n));
const KINDS = ['keys', 'pad', 'guitar'], KIND = { keys: 'Keyboard', pad: 'Controller', guitar: 'RIFFMASTER guitar' };
const LEVELS = [['easy', 'Easy', 'Four lanes. The main beats, with time to breathe.'], ['normal', 'Normal', 'Four lanes. The tune, at a comfortable pace.'], ['hard', 'Hard', 'Five lanes. The whole melody, with chords.'], ['expert', 'Expert', 'Five lanes. Every note the lead plays.']], best = (s, level) => set.best[`${tag(s)} ${level}`] || 0;
const listed = names => names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

function howTo() {
  const kind = set.control, l = el('ol', 'steps'), say = (...parts) => { const li = el('li'); li.append(...parts.map(p => Array.isArray(p) ? el('b', '', p[0]) : p)); l.append(li); };
  if (kind === 'guitar') { say('Hold the frets and ', ['strum'], ' when the notes reach the line.'); if (controls.canTilt()) { say('At the gate, ', ['hold the frets'], '.'); say('3, 2, 1, ', ['lift the neck'], ' on the beat.'); return l; } say('At the gate, ', ['hold every fret'], '.'); } else { say('Hit the notes on the line with ', [listed(controls.labels(kind))], '.'); l.querySelector('b').classList.add('with'); say('At the gate, ', ['hold every ' + (kind === 'keys' ? 'key' : 'button')], '.'); }
  say('3, 2, 1, ', ['let go'], '.'); return l;
}

function frets(word) {
  const tape = el('span','frets');
  tape.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++) tape.append(el('i'));
  word.append(tape);
}
frets(document.querySelector('#press .breathe'));
function logo() {
  const name = big(['breathe','DROP'],['second','EVERYTHING']);
  frets(name.firstChild); return name;
}
$('return').append(icon('prev'));
const titlePage = {
  name: 'title', head: logo, side: () => { const made = madeOn(window.DROP?.version); return made && el('p', 'version', `Build · ${made}${newer ? ' · Update ready' : ''}`); }, items: [
    { label: 'Play', note: () => SONGS.length > 1 ? `${SONGS.length} songs   ·   ${new Set(SONGS.flatMap(s => s.stops.map(x => x.world))).size} worlds` : song.title, run: () => pickSong() },
    { label: 'Controls', note: () => `Playing with ${KIND[set.control]}`, run: () => menu.open(controlsPage()) },
    { label: 'Options', note: 'Timing, audio, lighting and display.', run: () => menu.open(optionsPage) },
    { label: 'Exit', note: 'Close the game.', run: exit },
  ],
};

// Starting the game already gets the newest version. This is for a game that stays open: it looks again while nobody is playing.
const live = window.DROP?.live ?? LIVE_URL, madeOn = v => { const d = new Date(String(v || '').replace(/^(....)(..)(..)(..)(..)(..)$/, '$1-$2-$3T$4:$5:$6Z')); return isNaN(d) ? '' : d.toLocaleString('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
let newer = false;
async function look() {
  if (!live || newer || !['menu', 'done', 'paused'].includes(mode)) return;
  try { const answer = await fetch(`${live}latest.json?${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) }), next = answer.ok && await answer.json(); if (newer || !(next?.version > window.DROP.version)) return; } catch { return; }
  newer = true; titlePage.items.unshift({ label: 'Update', note: 'A new version is ready. The game gets it and starts again.', run: () => location.reload() });
  for (const was of menu.stack) if (was[0] === titlePage) was[1]++; if (menu.page === titlePage) menu.show(titlePage, menu.at + 1);
}
setInterval(look, 60000);

const places = s => { const names = [...new Set(s.stops.map(x => WORLDS[x.world].name))]; return names.length > 1 ? names[0] + ', ' + listed(names.slice(1).map(n => n.toLowerCase())) : names[0]; }, clockTime = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
// Play leads to the kinds of music, then to the songs of one kind, then to the difficulty. Every page remembers what was picked.
const KINDS_OF_MUSIC = ['', ...Object.keys(GENRES), MINE], pickSong = () => menu.open(genresPage(), Math.max(0, KINDS_OF_MUSIC.indexOf(set.genre)));
const genresPage = () => ({ name: 'genres', head: () => el('h2', '', 'Music'), refresh: () => { const s = menu.at < KINDS_OF_MUSIC.length && faceOf(KINDS_OF_MUSIC[menu.at]); if (s) backdrop(slug(s)); }, items: [...KINDS_OF_MUSIC.map(name => ({ label: name || 'All songs', value: () => group(name).length || '0', note: () => name === MINE ? group(MINE).length ? 'The songs you added from this PC.' : 'Choose Import songs to add music from this PC.' : name ? listed(group(name).map(s => s.title)) + '.' : 'Browse the full soundtrack.', run: () => { set.genre = name; keep(); const songs = group(name); menu.open(songsPage(name, songs), Math.max(0, songs.findIndex(s => mark(s) === set.song))); } })), { label: 'Import songs', note: 'Play your own music. It stays on this PC.', run: importSongs }, { label: 'Back', run: () => menu.back() }] });
const songsPage = (name, songs) => ({ name: 'songs', tracks: songs.length, imports: name === MINE ? songs : null,
  side: () => [el('div','track-info'),el('p','track-name')],
  selected: i => {
    const s = songs[i], info = $('side').firstElementChild;
    $('side').hidden = !s;
    if (!s) return;
    info.replaceChildren(icon('play'), s.localId ? MINE : Object.keys(GENRES).filter(k => GENRES[k].includes(s.title)).join('  /  '));
    const title = $('side').lastElementChild;
    title.classList.toggle('local', !!s.localId);
    title.classList.toggle('long', s.title.length > 36);
    title.dir = 'auto';
    title.textContent = title.title = s.title;
  }, head: () => el('h2', '', name || 'All songs'), refresh: () => { const s = songs[menu.at]; tastes.want(s || null); if (s) backdrop(slug(s)); }, leave: () => tastes.want(null), items: [...songs.map(s => ({ track: true, duration: clockTime(s.seconds), label: s.title, note: () => { const top = LEVELS.filter(([id]) => best(s, id)).pop(); return `${places(s)}.` + (top ? ` Your best on ${top[1]}: ${best(s, top[0]).toLocaleString('en-US')}.` : ''); }, run: () => { choose(s); menu.open(levelPage(), Math.max(0, LEVELS.findIndex(l => l[0] === set.level))); } })), ...(name === MINE ? [{ label: 'Import songs', note: 'Play your own music. It stays on this PC.', run: importSongs }] : []), { label: 'Back', run: () => menu.back() }] });
// The instructions name the keys of the highlighted difficulty: four or five.
const keysFor = () => { const b = document.querySelector('.steps .with'), names = listed(controls.labels(set.control).slice(0, rowsFor(LEVELS[menu.at]?.[0] || set.level))); if (b && b.textContent !== names) b.textContent = names; };
const levelPage = () => ({ name: song.localId ? 'mine' : 'levels', head: () => {
    const heading = el('h2', song.title.length > 24 ? 'long' : '', song.title);
    heading.dir = 'auto';
    heading.title = song.title;
    return heading;
  }, side: howTo, refresh: () => { keysFor(); backdrop(slug(song)); }, items: [...LEVELS.map(([id, label, note]) => ({ label, level: song.charts[id].length + ' notes', note: () => `${note}` + (best(song, id) ? ` Your best: ${best(song, id).toLocaleString('en-US')}.` : ''), run: () => { set.level = id; keep(); start(false); } })),
  ...(song.localId ? [{ label: 'Worlds', value: () => lib.themeOf(song), note: () => `${places(song)}.`, turn: d => { const s = song; lib.wear(s, d).catch(e => console.error(e)); if (s === song) choose(s, true); } }, { label: 'Remove', note: 'Take this song out of My songs.', run: () => menu.open(removePage()) }] : []), { label: 'Back', run: () => menu.back() }] });
// Only the copy inside the game goes away.
const removePage = () => ({ name: 'remove', head: () => el('h2', '', 'Remove this song?'), side: () => el('p', 'about', `${song.title} and its high scores leave the game. Your own file stays where it is.`), items: [{ label: 'Keep it', run: () => menu.back() }, { label: 'Remove it', run: async () => {
  const gone = song, index = group(MINE).indexOf(song); for (const [id] of LEVELS) delete set.best[`${tag(gone)} ${id}`]; await lib.remove(gone).catch(e => console.error(e)); choose(SONGS[0]); const at = menu.stack.findIndex(([p]) => p.name === 'songs'); if (at >= 0) menu.stack.length = at; else menu.stack.length = Math.min(1, menu.stack.length);
  const remaining = group(MINE);
  menu.show(songsPage(MINE, remaining), Math.max(0, Math.min(index, remaining.length - 1)));
} }] });

// ---------------------------------------------------------------- songs from this computer

// The list of files that are on their way in: { name, state, bad, part, shape }.
let coming = [], adding = null; const picker = el('input'); picker.type = 'file'; picker.multiple = true; picker.accept = 'audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aac'; picker.hidden = true; document.body.append(picker);
picker.onchange = () => { take([...picker.files]); picker.value = ''; };
// A browser opens its file window only after a key or a click, never for a controller or a guitar.
function importSongs() { if (menu.page?.name !== 'import') menu.open(importPage()); menu.page.needsKey = !navigator.userActivation?.isActive;
  if (menu.page.needsKey) menu.refresh();
  else picker.click(); }
const NO_HANDS = 'Press Enter, click Choose files, or drag music here to import it.';
const importPage = () => ({ name: 'import', head: () => el('h2', '', 'Import songs'), side: () => { const box = el('div', 'coming'); box.id = 'coming'; fill(box); return box; }, items: [
  { label: () => adding ? 'Stop' : 'Choose files', note: () => adding ? 'Songs that are ready stay in the game.' : menu.page?.needsKey ? NO_HANDS : 'MP3, WAV, FLAC, M4A or OGG, from 40 seconds to 12 minutes. You can pick many at once.', run: () => adding ? adding.abort() : importSongs() },
  { label: MINE, value: () => lib.songs().length || '0', note: 'The songs you added from this PC.', run: () => { set.genre = MINE; keep(); const at = menu.stack.findIndex(([p]) => p.name === 'genres'); if (at >= 0) { menu.stack.length = at + 1; menu.stack[at][1] = KINDS_OF_MUSIC.indexOf(MINE); } menu.show(songsPage(MINE, group(MINE)), 0); } },
  { label: 'Back', run: () => menu.back() }] });
// The sound of the file that is being read, as a row of bars. They take on the colors of the lanes as the work goes on.
const wave = el('canvas', 'wave'), BARS = 128; let drawn = 0, waving = false;
const shapeOf = buffer => { const x = buffer.getChannelData(0), out = new Float32Array(BARS), step = Math.max(1, Math.floor(x.length / 160000)); for (let i = 0; i < x.length; i += step) { const k = Math.min(BARS - 1, Math.floor(BARS * i / x.length)); out[k] = Math.max(out[k], Math.abs(x[i])); } const top = Math.max(1e-4, ...out); return out.map(v => (v / top) ** .8); };
function draw() {
  const c = coming.find(c => c.now), g = wave.getContext('2d'), ratio = Math.min(2, devicePixelRatio || 1), W = wave.width = Math.max(1, Math.round(wave.clientWidth * ratio)), H = wave.height = Math.max(1, Math.round(wave.clientHeight * ratio)); waving = !!c && wave.isConnected; if (!c) return;
  drawn += (c.part - drawn) * .12; const colors = shared.uTrue.value.map(v => `rgb(${[v.x, v.y, v.z].map(x => Math.round(255 * Math.min(1, x ** (1 / 2.2) * 1.12))).join(',')})`), step = W / BARS, t = performance.now() / 1000;
  for (let i = 0; i < BARS; i++) { const x = (i + .5) / BARS, on = x < drawn, tip = Math.max(0, 1 - Math.abs(x - drawn) * 26), h = Math.max(step * .7, H * (c.shape ? c.shape[i] * (.84 + .16 * tip) : .06 + .05 * Math.sin(i * .35 - t * 5))); g.fillStyle = on ? colors[Math.min(4, Math.floor(x * 5))] : '#4a4d6b'; g.globalAlpha = on ? 1 : .8; g.beginPath(); g.roundRect(i * step + step * .17, (H - h) / 2, step * .66, h, step * .33); g.fill(); }
  if (waving) requestAnimationFrame(draw);
}
function fill(box = $('coming')) {
  if (!box) return; if (!coming.length) { box.replaceChildren(el('p', 'about', 'Your music becomes notes, gates and worlds by itself. The game keeps a copy on this PC and sends nothing anywhere.')); return; }
  const left = coming.filter(c => c.state === 'Waiting').length, show = coming.slice(-60); box.replaceChildren(...(adding ? [wave] : []), ...show.map(c => { const d = el('div', c.bad ? 'bad' : c.state === 'Ready' ? 'good' : ''); d.append(el('b', '', c.name), el('span', '', c.now ? `${c.state} ${Math.floor(c.part * 100)}%` : c.state)); return d; })); const now = box.children[Math.max(0, show.length - left - 1 + (adding ? 1 : 0))]; now?.scrollIntoView({ block: 'nearest' }); if (adding && !waving) { waving = true; requestAnimationFrame(draw); }
}
// One file after the other. One that fails never stops the rest.
async function take(files) {
  if (!files.length) return; if (!adding) coming = []; coming.push(...files.map(file => ({ name: file.name.replace(/\.[^.]+$/, ''), state: 'Waiting', part: 0, file }))); fill(); if (adding) return; const stop = adding = new AbortController(); menu.refresh();
  for (let i = 0; i < coming.length; i++) {
    const c = coming[i]; if (stop.signal.aborted) { c.state = 'Stopped'; c.bad = true; c.file = null; continue; } c.now = true; drawn = 0;
    try { await lib.add(c.file, (text, part, buffer) => { c.state = text; c.part = Math.max(c.part, part || 0); if (buffer) c.shape = shapeOf(buffer); fill(); }, stop.signal); c.state = 'Ready'; } catch (e) { c.state = e.name === 'AbortError' ? 'Stopped' : e.name === 'QuotaExceededError' ? 'There is no room left on this PC.' : e.message; c.bad = true; }
    c.now = false; c.file = c.shape = null; fill(); menu.refresh(); if (mode === 'playing') await new Promise(r => setTimeout(r, 300));
  }
  adding = null; refreshLibrary(); fill(); const got = coming.filter(c => !c.bad).length; if (menu.page?.name === 'import') { if (got) menu.focus(1); menu.page.items[1].note = got ? `${got === 1 ? 'One song is' : got + ' songs are'} ready to play.` : 'Nothing was added.'; } menu.refresh();
}
// Music can be dropped onto the window at any time outside a song.
addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
addEventListener('drop', e => { const files = [...e.dataTransfer?.files || []]; if (!files.length) return; e.preventDefault(); if (!['menu', 'done'].includes(mode)) return; if (menu.page?.name !== 'import') menu.open(importPage()); take(files); });
// The song that was picked last time may be one of them.
// If imports finish while browsing, keep the same song (or the same action) under the cursor.
function refreshLibrary() {
  const ordered = group(MINE);
  const replace = (page, at) => {
    if (!page.imports || page.imports === ordered) return null;
    const selected = page.imports[at];
    const index = selected ? ordered.indexOf(selected) : ordered.length + at - page.imports.length;
    return [songsPage(MINE, ordered), index < 0 ? Math.min(at, ordered.length) : index];
  };
  menu.stack = menu.stack.map(pair => replace(...pair) || pair);
  if (menu.page) {
    const updated = replace(menu.page, menu.at);
    if (updated) menu.show(...updated);
    else if (menu.page.name === 'genres') menu.refresh();
  }
}
lib.ready.then(() => { refreshLibrary(); const s = lib.songs().find(s => s.localId === set.song); if (s && ['press', 'menu'].includes(mode) && song === SONGS[0] && !menu.stack.length) { const genre = set.genre; choose(s); set.genre = genre; } });

const optionsPage = {
  name: 'options', head: () => el('h2', '', 'Options'), items: [
    { label: 'Timing', repeat: true, value: () => `${set.shift > 0 ? '+' : ''}${set.shift} ms`, note: 'Raise this if you hear the music late.', turn: d => { set.shift = Math.max(-300, Math.min(400, set.shift + d * 10)); keep(); } },
    { label: 'Board speed', repeat: true, value: () => `${set.pace}%`, note: 'Adjust how fast notes approach on every difficulty.', turn: d => { set.pace = Math.max(60, Math.min(150, set.pace + d * 10)); keep(); } },
    { label: 'Music', repeat: true, value: () => set.music, turn: d => { set.music = step(d)(set.music); volume(); keep(); } },
    { label: 'Menu music', value: () => set.lounge ? 'On' : 'Off', note: 'Play Low Orbit while browsing menus.', turn: () => { set.lounge = !set.lounge; keep(); music(mode !== 'paused'); } },
    { label: 'Effects', repeat: true, value: () => set.effects, turn: d => { set.effects = step(d)(set.effects); volume(); sound?.fail(); keep(); } },
    { label: 'Fewer flashes', value: () => set.calm ? 'On' : 'Off', note: 'Reduce flashing lights and menu motion.', turn: () => { set.calm = !set.calm; $('menu').classList.toggle('calm',set.calm); keep(); } },
    { label: 'Rumble', value: () => set.rumble ? 'On' : 'Off', note: 'Feel hits, build-ups and drops through your controller.', turn: () => { set.rumble = !set.rumble; controls.buzz(.5, .7, 120); keep(); } },
    { label: 'Full screen', value: () => (app ? innerWidth >= screen.width-1 && innerHeight >= screen.height-1 : isFull()) ? 'On' : 'Off', note: 'F11 also toggles full screen.', turn: () => toggleFull() },
    { label: 'Back', run: () => menu.back() },
  ],
};
const pausedPage = {
  name: 'paused', head: () => el('h2', '', 'Paused'), back: () => resume(), items: [
    { label: 'Resume', note: 'Goes back three seconds, so you can find your place.', run: () => resume() }, { label: 'Start over', run: () => start(!!auto) },
    { label: 'Controls', note: () => `Playing with ${KIND[set.control]}`, run: () => menu.open(controlsPage()) }, { label: 'Options', run: () => menu.open(optionsPage) }, { label: 'Leave song', run: () => home() },
  ],
};
const donePage = {
  name: 'done', back: () => home(), head: () => { const g = judge.grade(), d = el('div', '', g.letter); d.id = 'letter'; d.style.color = { S: 'var(--c)', A: 'var(--a)', B: 'var(--d)', C: 'var(--e)', D: '#8b90ab' }[g.letter]; return d; },
  side: () => { const s = judge.state, dl = el('dl', 'facts'), key = `${tag(song)} ${set.level}`; for (const [k, v] of [[fresh ? 'New best score' : 'Score', s.score.toLocaleString('en-US')], ['Drops landed', `${s.dropsHit} of ${judge.drops.length}`], ['Longest streak', s.best], ['Accuracy', Math.round(judge.grade().accuracy * 100) + '%']]) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); } return dl; },
  get items() {
    const mine = lib.songs(), next = song.localId ? mine[mine.indexOf(song) + 1] : following(alphabetical, set.genre, song); return [...(next ? [{ label: 'Next song', note: `${next.title}. ${places(next)}.`, run: () => { const watch = !!auto; choose(next); start(watch); } }] : []), { label: 'Play again', run: () => start(!!auto) }, { label: 'Change difficulty', run: () => menu.open(levelPage(), LEVELS.findIndex(l => l[0] === set.level)) }, { label: 'Main menu', run: () => home() }];
  },
};

// Choose what to play with, try it out, and change its buttons.
let asking = null;       // { lane, text } while the player is picking new buttons
// On this page every button works as in any other menu. Only with `testing`, on a page of its own, the buttons light up their lanes instead.
function controlsPage(testing = false) {
  const kind = set.control, pads = () => kind === 'keys' || testing, turn = d => choose(KINDS[(KINDS.indexOf(set.control) + d + 3) % 3]), choose = k => { set.control = k; controls.use(k); keep(); menu.show(controlsPage(), 0); };
  const hosted = kind === 'guitar' && controls.host?.connected, here = () => kind === 'keys' || (kind === 'pad' ? !!controls.padHere() : controls.guitarHere()), found = here(), live = kind === 'guitar' && !!app; let asked = 0, since = 0;
  const sees = () => kind === 'keys' ? '' : `Your computer sees: ${controls.sees()}.`, about = () => asking ? asking.text : kind === 'keys' ? `Press a key to test it. ${controls.fireName('keys')} starts Chaos. Esc pauses.`
    : kind === 'pad' ? testing ? `Press every button to try it. ${controls.okName('pad').filter(Boolean).join(' or ')} ends the test.` : found ? `Your ${isSony(controls.padHere().id) ? 'PlayStation' : 'Xbox'} controller is ready. The lanes are ${listed(controls.labels('pad'))}. ${controls.fireName('pad')} starts chaos.` : 'No controller found. Plug one in and press any button on it.'
      : testing ? 'Try everything. The frets only light up here. Menu or View ends the test.' : found ? 'Your guitar is ready. In a song, hold the frets and strum. Notes with a white glow need no strum. ' + (controls.canTilt() ? 'Tilt the guitar' : `Press ${controls.fireName('guitar')}`) + ' for chaos.'
        : !app ? 'The Xbox RIFFMASTER needs DropEverything.exe. Start the game with that file, and it shows up here.' : window.dropPcReady ? controls.guitarIs() === 'silent' ? 'Windows sees the guitar or its receiver, but nothing has arrived from it yet. Turn the guitar on, then press a fret or strum.' : 'No guitar or receiver found. Plug in its USB receiver and turn the guitar on. Press F2 to see what Windows finds.' : 'This is an older DropEverything.exe. Download the new one to use the guitar.';
  // What the Windows app really gets from the guitar. Apps before 1.0.5 don't answer.
  const count = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`, news = () => {
    const d = controls.stats; if (!live) return ''; if (!d?.main) return performance.now() - since > 3000 ? 'This DropEverything.exe is older than version 1.0.5, which may be why the guitar is silent. Download the newest one.' : '';
    if (d.hostFocus === undefined && !controls.host?.connected) return 'This DropEverything.exe is older than version 1.0.7. Windows gives it only empty readings from the guitar. Download the newest one.';
    const m = d.system?.samples > d.main.samples ? d.system : d.main; if (m.distinct > 9 && !m.copied) return `The guitar is sending (${count(m.distinct, 'new reading', 'new readings')}), but Windows hands the game empty ones. F2 shows everything.`;
    if (m.distinct !== undefined && m.samples) return `From the guitar: ${count(m.distinct, 'new reading', 'new readings')}, ${count(m.payloadChanges, 'change', 'changes')} in the data, ${count(m.changes, 'change', 'changes')} on the controls. ${d.source && d.source !== 'Waiting' ? `Playing through ${d.source}.` : `Direct link: ${d.direct}.`} F2 shows everything.`;
    return m.samples ? `From the guitar: ${count(m.samples, 'reading', 'readings')}, ${m.decoded.toLocaleString('en-US')} understood, ${count(m.changes, 'change', 'changes')}. F2 shows everything.` : `From the guitar: nothing yet. Windows answers ${m.hr}${d.focused ? '' : ', and the game is not in front'}. F2 shows everything.`;
  };
  return {
    name: 'controls', kind, found, turn, head: () => { const tabs = el('div', 'tabs'); for (const k of KINDS) { const b = el('button', k === kind ? 'on' : '', KIND[k]); b.tabIndex = -1; b.setAttribute('aria-pressed', String(k === kind)); b.onclick = () => choose(k); tabs.append(b); } return [el('h2', '', 'Controls'), tabs]; },
    enter: () => { controls.trying = testing && kind !== 'keys' ? kind : null; controls.stats = null; since = performance.now(); hints(); }, leave: () => { controls.trying = null; if (live) app.postMessage({ type: 'guitar-check-off' }); hints(); },
    side: () => {
      const lanes = pads() && el('div', 'pads'), p = el('p', 'about', about()); if (lanes) for (let i = 0; i < LANES; i++) { const d = el('div'); d.append(el('i'), el('span', '', kind === 'guitar' ? '' : controls.labels(kind)[i])); lanes.append(d); } if (kind !== 'guitar') return [lanes, p, el('p', 'sees', sees())];
      const row = el('div', 'live'), bar = (name, text) => { const d = el('div', name, text), i = el('i'); i.append(el('b')); d.append(i); return d; }; row.append(el('div', 'up', 'Strum up'), el('div', 'down', 'Strum down'), bar('tilt', 'Tilt'), bar('whammy', 'Whammy')); return [lanes, lanes && row, p, el('p', 'sees', sees()), el('p', 'news', news())];
    },
    refresh: () => {
      if (here() !== found && !asking) { menu.show(controlsPage(testing && here()), testing && !here() ? 0 : menu.at); return; } const t = performance.now(), g = controls.guitarWas || {};
      if (live && t - asked > 1500 && (!asked || !controls.stats || t - (controls.stats.at ||= t) > 1500)) { asked = t; app.postMessage({ type: 'guitar-check-on' }); }      // closing F2 switches the numbers off, so ask again
      document.querySelectorAll('.pads div').forEach((d, i) => { d.classList.toggle('down', !!controls.lit[i]); d.classList.toggle('ask', asking?.lane === i); });
      for (const [name, on] of [['.up', g.strum < 0], ['.down', g.strum > 0]]) document.querySelector('.live ' + name)?.classList.toggle('on', !!on); for (const name of ['tilt', 'whammy']) { const b = document.querySelector(`.live .${name} b`); if (b) b.style.transform = `scaleX(${Math.min(1, g[name] || 0)})`; }
      for (const [name, text] of [['.about', about()], ['.sees', sees()], ['.news', news()]]) { const p = document.querySelector(name); if (p && p.textContent !== text) p.textContent = text; }
    },
    items: testing ? [{ label: 'End the test', note: 'Then the buttons move the menu again.', run: () => menu.back() }] : [{ label: 'Play with', value: KIND[kind], turn, ...(kind === 'guitar' ? { note: 'Left and right on the guitar’s D-pad change this.', run: () => { } } : {}) },
      ...(found && kind !== 'keys' && !(kind === 'guitar' && window.dropPcReady) ? [{ label: kind === 'pad' ? 'Test buttons' : 'Test frets', note: 'Every button lights up its lane.', run: () => menu.open(controlsPage(true)) }] : []), ...(kind === 'guitar' && window.dropPcReady ? [{ label: 'Test the guitar', note: 'Shows what Windows finds and what the guitar sends. F2 does the same.', run: () => dispatchEvent(new KeyboardEvent('keydown', { code: 'F2' })) }] : []), ...(found && !hosted ? [{ label: 'Change buttons', note: 'Pick your own button for every lane.', run: () => change(kind) }, { label: 'Use the usual buttons', run: () => { if (kind === 'keys') set.keys = copy(DEFAULTS.keys); else if (kind === 'pad') set.pad = copy(DEFAULTS.pad); for (const k of Object.keys(set.custom)) if (k.startsWith('guitar ') === (kind === 'guitar') && kind !== 'keys') delete set.custom[k]; keep(); menu.show(controlsPage(), menu.at); } }] : []), { label: 'Back', run: () => menu.back() }],
  };
}
async function change(kind) {
  const thing = kind === 'keys' ? 'key' : 'button', steps = [...NAMES.map((n, i) => ({ lane: i, text: `Press the ${kind === 'guitar' ? 'fret' : thing} for ${n}.` })), ...(kind === 'guitar' ? [{ text: 'Strum up.' }, { text: 'Strum down.' }, { text: 'Tilt the guitar up.' }] : [{ text: `Press the ${thing} that starts chaos.` }])], stop = kind === 'keys' ? ' Esc cancels.' : ' Esc on the keyboard cancels.';
  if (kind !== 'keys') menu.show(controlsPage(true), 0); $('menu').classList.add('binding');
  const got = await controls.pick(kind, steps.length, (i, used) => { asking = { ...steps[i], text: (used ? 'That one is taken. ' : '') + steps[i].text + stop }; }); asking = null; $('menu').classList.remove('binding');
  if (got) { const [a, b, c, d, e, ...rest] = got.codes, lanes = [a, b, c, d, e]; if (kind === 'keys') set.keys = { lanes, fire: rest[0] }; else if (kind === 'guitar') set.custom['guitar ' + got.id] = { lanes, up: rest[0], down: rest[1], tilt: rest[2], fire: 'b8' }; else if (got.standard) set.pad = { lanes, fire: rest[0] }; else set.custom[got.id] = { lanes, fire: rest[0] }; keep(); }
  if (menu.page?.name === 'controls') menu.show(controlsPage(), kind === 'keys' ? menu.at : Math.max(0, controlsPage().items.findIndex(i => i.label === 'Change buttons')));
}

// ---------------------------------------------------------------- what the player does

const at = stamp => clock.at(stamp > 0 ? stamp : performance.now()), mine = () => mode === 'playing' && !auto;
// A guitar that can feel its own tilt has to swing through the gate. Everything else lets go.
const swings = (kind = controls.using) => kind === 'guitar' && !auto && guitar.canTilt === true;
const label = () => { guitar.canTilt = controls.canTilt(); judge.tilt = swings(); hud.last = judge.tilt ? 'SWING' : 'LET GO'; hud.label(controls.labels(), controls.fireName(), judge.rows); stage.notes.glow = controls.using === 'guitar' && !auto; };
const controls = new Controls(set, {
  menuState: menu,
  playing: mine, used: () => { if (mode === 'playing') label(); },
  down: (lane, t) => { if (mine()) { const s = at(t); judge.advance(s); judge.down(lane, s); } }, up: (lane, t) => { if (mine()) judge.up(lane, at(t)); },
  guitar: (g, t) => { if (mine()) { const s = at(t); judge.advance(guitar.advance(s)); guitar.report({ ...g, frets: (g.frets || 0) & (1 << judge.rows) - 1, connected: true }, s); } },
  fire: t => { if (mine()) judge.fire(at(t)); }, lost: kind => { if (kind === 'guitar' && controls.using !== 'guitar') return; pause(); },
  menu: (move, kind) => {
    if (mode === 'press') return begin(); if (mode === 'playing') { if (move === 'back' || move === 'start') auto ? home() : pause(); return; } if (mode === 'loading' || mode === 'resuming') return;
    if (kind !== hinting) hints(kind); lounge?.unlock(); if (sound?.ctx.state === 'running') sound.tick(move === 'ok'); if (mode === 'paused' && move === 'start') resume(); else menu.press(move === 'start' ? 'ok' : move);
  },
});
menu.locked = () => !!controls.capture;
// What to press, for whatever was touched last.
let hinting = 'keys';
function hints(kind = hinting) {
  hinting = kind;
  const [ok,back] = controls.okName(kind);
  function hint(keys,verb,role) {
    const holder = el('span',role), cap = el('b');
    if(Array.isArray(keys)) { cap.setAttribute('aria-label',keys.join(' and ')); cap.append(...keys.map(icon)); }
    else cap.textContent = keys;
    holder.append(cap,verb); return holder;
  }
  const nav = kind === 'keys' ? ['up','down'] : kind === 'guitar' ? 'Strum' : 'D-pad';
  $('hints').replaceChildren(hint(nav,'Move'),hint(kind === 'keys' ? ['prev','next'] : kind === 'guitar' ? 'Left / right' : 'D-pad','Adjust','adjustment'),
    hint(ok,'Select'), ...(back ? [hint(back,'Back','cancel')] : []));
}

// What everyone does when something happens.
function hear(e, now) {
  if (e.type === 'hit') { stage.hit(e.lane, now, e.perfect ? 1 : .55); if (mine()) controls.buzz(e.perfect ? .30 : .12, e.perfect ? .55 : .30, 55); if (!e.perfect) hud.hint(e.off < 0 ? 'early' : 'late', now); }
  else if (e.type === 'held') stage.hit(e.lane, now, .8);
  else if (e.type === 'miss' || e.type === 'stray') sound.fail(e.type === 'miss' ? 1 : .8);
  else if (e.type === 'slip') sound.slip();
  else if (e.type === 'fire') { stage.drop = { age: .25, good: true }; sound.launch(); if (mine()) controls.buzz(.7, 1, 320); }
  else if (e.type === 'more') sound.lift(3);
  else if (e.type === 'over') sound.sink();
  else if (e.type === 'drop') {
    if (e.result === 'miss') { stage.drop = { age: 0, good: false }; sound.drop(false); hud.say(judge.keys.some(k => k !== null) ? 'Too late' : 'Missed', 'miss', now); }
    else waiting = e;      // let go a little early? The world still flips exactly with the music.
  }
}

// ---------------------------------------------------------------- the loop

function frame(wall) {
  requestAnimationFrame(frame); if (behind && !['genres', 'songs', 'mine', 'levels'].includes(menu.page?.name) && (mode !== 'menu' || $('view').classList.contains('on'))) backdrop(''); const ms = wall - last, dt = Math.min(.05, ms / 1000); last = wall; controls.poll(wall); keyboard.want(controls.forGuitar() && menu.page?.name !== 'import'); stage.resize(); menu.page?.refresh?.();
  let now = 41 + wall / 1000 % 900; const idle = mode === 'menu' || mode === 'press';
  if (idle) {
    const title = mode === 'press' || menu.page?.name === 'title';
    const pulse = lounge?.bar(sound.read().context);
    const hide = !title || !set.lounge || !set.music || pulse == null;
    if ($('orbit').hidden !== hide) $('orbit').hidden = hide;
    // The letters stay put. Save the moving worlds for the title, not the song list.
    const n = Math.floor((pulse ?? wall / 2180) / 4);
    if (n !== shown) {
      shown = n;
      if (title && !set.calm && stage.ready && song.stops.length > 1) {
        const stop = 1 + n % (song.stops.length - 1);
        if (song.stops[stop].world !== song.stops[stage.at].world) {
          stage.go(stop, now); stage.drop = { age: 0, good: true };
        }
      }
    }
    if (menu.page && !title && behind && $('scene').querySelector('img.on')?.naturalWidth) return;
  }
  if (mode === 'loading' || !stage.ready) return;
  if (clock && !idle) {
    clock.sync(performance.now()); now = clock.frame(wall); if (now === -Infinity) now = from;
    if (mode === 'playing') {
      auto?.run(now); judge.advance(guitar.advance(now)); const b = judge.state.build; if (b?.held) { sound.build(b.t - now); if (mine() && now > buzzed + .09) { buzzed = now; const p = (now - b.start) / (b.t - b.start); controls.buzz(.5 * p * p, .15 + .75 * p, 130); } } for (const e of judge.events.splice(0)) hear(e, now);
      if (waiting && now >= waiting.at - .004) { stage.drop = { age: 0, good: true }; stage.go(waiting.index + 1, now); sound.drop(true); if (mine()) controls.buzz(1, 1, 380); hud.say('DROP', 'drop', now); waiting = null; }
      const wave = mine() && judge.holding.some(Boolean) ? controls.whammy : 0; stage.notes.wave += (wave - stage.notes.wave) * Math.min(1, dt * 18); sound.wobble(wave); judge.shake(wave * dt);
      if (judge.state.mult > tier) sound.lift(judge.state.mult); tier = judge.state.mult; sound.open(stage.color); sound.wild(judge.onFire(now)); if (now > song.seconds - .15) finish();
    }
    hud.place(stage); hud.update(now, judge, set.calm, counts);
  }
  const free = !judge.state.build && stage.next < 0 && stage.drop.age > 1.5;
  stage.render({ now, dt: mode === 'paused' || mode === 'resuming' ? 0 : dt, judge, live: !idle, calm: set.calm, wall: wall / 1000 });
  for (const e of stage.felt.splice(0)) if (mode === 'playing') { sound.board(e.type, e.size); if (mine()) { if (e.type === 'land') controls.buzz(.35 + .4 * Math.min(1, e.size), .3, 120); else if (e.type === 'slam' || e.type === 'crash') controls.buzz(.9, .6, 260); } }
  if (mode === 'playing') { stage.pace(ms, free); if (ms > 34 && now > .5) hitches.push([+now.toFixed(2), Math.round(ms)]); }
}

// While the guitar is in use, the Windows app holds the keyboard and passes the keys on.
const keyboard = new Keyboard(app, { press: (type, code, repeat) => dispatchEvent(new KeyboardEvent(type, { code, repeat, cancelable: true })), away: () => { if (!auto) pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => { if (!auto && keyboard.lost()) pause(); }); document.addEventListener('fullscreenchange', () => menu.refresh());
addEventListener('resize', () => { if (menu.page?.name === 'options') menu.refresh(); });
function begin() { removeEventListener('keydown', begin); removeEventListener('pointerdown', begin); if (mode !== 'press') return; goFull(); go('menu'); menu.show(titlePage); }
$('menu').classList.toggle('calm',set.calm); sound = new Sound(); hints(); requestAnimationFrame(frame); if (isFull()) { go('menu'); menu.show(titlePage); } else { go('press'); addEventListener('keydown', begin); addEventListener('pointerdown', begin); }
window.game = { get judge() { return judge; }, songs: () => lib.songs(), get guitar() { return guitar; }, get mode() { return mode; }, get clock() { return clock; }, get lounge() { return lounge; }, get sound() { return sound; }, get song() { return song; }, SONGS, WORLDS, choose, levelPage, get speed() { return SPEED; }, stage, set, menu, hud, controls, Judge, Autoplay, start, pause, resume, home, hitches };
load().catch(e => console.error(e));
