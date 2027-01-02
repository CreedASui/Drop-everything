// My songs: recordings that players add from their own computer. Everything happens there. Nothing is sent anywhere, and the copies
// live in a database of their own, so updates and high scores never touch them. Made by Codex, fitted into the game by Claude.
import { byTitle } from '../genres.js';
import { analyze } from './analyze.js';
import { makeSong } from './chart.js';

const VERSION = 2;      // raise this when the analysis gets better: a song that was added before then gets new notes the first time it is played
const stopped = () => new DOMException('Stopped.', 'AbortError');
const KINDS = /\.(mp3|wav|flac|m4a|ogg|oga|aac|opus|webm)$/i, MOST = 200 * 1024 * 1024, LEVELS = ['easy', 'normal', 'hard', 'expert'];

function database() {
  return new Promise((ok, fail) => {
    const ask = indexedDB.open('drop-everything-my-songs-v1', 1); ask.onupgradeneeded = () => { ask.result.createObjectStore('charts'); ask.result.createObjectStore('audio'); };
    ask.onsuccess = () => ok(ask.result); ask.onerror = () => fail(ask.error); ask.onblocked = () => fail(Error('Close other copies of the game first.'));
  });
}
async function transact(write, work) {
  const db = await database();
  try {
    return await new Promise((ok, fail) => {
      const t = db.transaction(['charts', 'audio'], write ? 'readwrite' : 'readonly'); let asked; t.onerror = t.onabort = () => fail(t.error || Error('The library on this PC could not be opened.')); t.oncomplete = () => ok(asked?.result);
      try { asked = work(t.objectStore('charts'), t.objectStore('audio')); } catch (e) { t.abort(); fail(e); }
    });
  } finally { db.close(); }
}

// Listen to the recording on a thread of its own, so the menu keeps moving. If the browser doesn't allow one, the page does it.
function listen(signal, rate, tell, cancel) {
  return new Promise((ok, fail) => {
    let worker, timer; const here = () => { try { ok(analyze(signal, rate)); } catch (e) { fail(e); } }, stop = () => { end(); fail(stopped()); }, end = () => { clearTimeout(timer); worker?.terminate(); cancel?.removeEventListener('abort', stop); }; if (cancel?.aborted) return stop(); cancel?.addEventListener('abort', stop);
    try {
      const url = URL.createObjectURL(new Blob([`const analyze=${analyze};onmessage=({data})=>{try{postMessage({out:analyze(data.signal,data.rate,part=>postMessage({part}))})}catch(e){postMessage({error:e.message})}}`], { type: 'text/javascript' })); worker = new Worker(url); URL.revokeObjectURL(url);
    } catch { return here(); }
    worker.onmessage = ({ data }) => { if (data.part) return tell(data.part); end(); data.error ? fail(Error(data.error)) : ok(data.out); }; worker.onerror = () => { end(); here(); };
    timer = setTimeout(() => { end(); fail(Error('This took too long. Try a shorter file.')); }, 90000); worker.postMessage({ signal, rate });
  });
}
// Both sides of the recording as one, with about 24,000 values a second. That's plenty for finding notes. Where the two sides would cancel
// each other out, only the louder one counts.
function mono(buffer) {
  const hop = Math.max(1, Math.floor(buffer.sampleRate / 22050)), out = new Float32Array(Math.floor(buffer.length / hop)); let sides = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));
  if (sides[1]) { const [l, r] = sides; let sum = 0, apart = 0, left = 0, right = 0; for (let i = 0; i < l.length; i += 101) { sum += (l[i] + r[i]) ** 2; apart += (l[i] - r[i]) ** 2; left += l[i] ** 2; right += r[i] ** 2; } if (sum < .06 * apart) sides = [right > left ? r : l]; }
  for (const side of sides) for (let i = 0; i < out.length; i++) { let sum = 0; for (let j = 0; j < hop; j++) sum += side[i * hop + j]; out[i] += sum / (sides.length * hop); } return [out, buffer.sampleRate / hop];
}
const whole = (row, s) => s && row.id && s.seconds >= 40 && s.drops?.length >= 2 && s.stops?.length === s.drops.length + 1 && s.beats?.length > 8 && s.bars?.length > 2 && LEVELS.every(k => s.charts?.[k]?.length > 0);

// themes: [{ name, worlds, flip }], the looks a song can have. context() gives the sound card.
export function library(context, themes) {
  const rows = new Map(); let last = null, ordered = null;
  // Reuse the sorted view until a recording is added or removed. Never rewrite saved titles.
  const songs = () => ordered ??= Object.freeze(byTitle(Array.from(rows.values(), r => r.song)));
  // A song wears the worlds of one theme, one after the other. Newer versions of the game can have other themes, so this is done every time.
  const dress = (row, name) => { const k = themes.findIndex(t => t.name === name), i = k >= 0 ? k : parseInt(row.id.slice(7, 15), 16) % themes.length, t = themes[i]; row.theme = t.name; row.song.flip = t.flip; row.song.stops = row.song.stops.map((s, n) => ({ t: s.t, world: t.worlds[n % t.worlds.length], palette: Math.floor(n / t.worlds.length) % 2 })); return row; };
  const ready = transact(false, c => c.getAll()).then(list => { for (const row of list) if (whole(row, row?.song)) { row.song.localId = row.id; rows.set(row.id, dress(row, row.theme)); } ordered = null; return true; }).catch(() => false);

  const write = async (buffer, id, title, tell, cancel) => {
    tell('Finding the notes', .12, buffer); const heard = await listen(...mono(buffer), part => tell(part < .46 ? 'Finding the notes' : part < .76 ? 'Following the long notes' : part < .9 ? 'Finding the beat' : 'Finding the drops', .12 + .8 * part), cancel); heard.seconds = buffer.duration; tell('Writing four levels', .93);
    const song = makeSong({ id, title, credit: 'Your recording', worlds: ['city'], flip: 'hex' }, heard); song.localId = id; song.scoreTag = id + ' ' + crypto.randomUUID(); return song;
  };

  return {
    ready, songs, themeOf: song => rows.get(song.localId)?.theme,
    // tell(text, part, buffer) hears what is going on, how much is done, and the sound once it's there. `cancel` is an AbortSignal. Errors are
    // sentences for the player.
    async add(file, tell = () => { }, cancel) {
      const check = () => { if (cancel?.aborted) throw stopped(); };
      if (!await ready) throw Error('The library on this PC could not be opened.'); if (!KINDS.test(file.name)) throw Error('This is not a sound file. Try MP3, WAV or FLAC.'); if (file.size < 256) throw Error('This file is empty.'); if (file.size > MOST) throw Error('This file is over 200 MB.');
      tell('Reading', .02); const bytes = await file.arrayBuffer(), id = 'import-' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join(''); if (rows.has(id)) throw Error(`Already here as ${rows.get(id).song.title}.`);
      const buffer = await context().decodeAudioData(bytes.slice(0)).catch(() => null); if (!buffer) throw Error('This file can’t be played. Try MP3 or WAV.'); check(); if (buffer.duration < 40) throw Error('This is shorter than 40 seconds.'); if (buffer.duration > 720) throw Error('This is longer than 12 minutes.');
      const title = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim().slice(0, 96) || 'Untitled', song = await write(buffer, id, title, tell, cancel), row = { id, name: file.name.slice(0, 220), added: Date.now(), version: VERSION, song }; check(); if (!whole(row, song)) throw Error('There are too few clear beats in this.');
      dress(row); tell('Saving', .97); await transact(true, (c, a) => { c.add(row, id); a.add(bytes, id); }); rows.set(id, row); ordered = null; last = { song, buffer }; return song;
    },
    // The unpacked sound of a song. The newest one stays in memory, so picking it again takes no time.
    async decode(song) {
      if (last?.song === song) return last.buffer; const bytes = await transact(false, (c, a) => a.get(song.localId)); if (!bytes) throw Error('The copy of this song is missing. Add it again.'); const buffer = await context().decodeAudioData(bytes); if (rows.get(song.localId)?.song === song) last = { song, buffer }; return buffer;
    },
    // Notes from an older version of the analysis are written again, once. Gives back true if the song changed.
    async renew(song, tell = () => { }) {
      const row = rows.get(song.localId); if (!row || (row.version || 1) >= VERSION) return false; const fresh = await write(await this.decode(song), row.id, song.title, tell), next = { ...row, version: VERSION, song: fresh }; if (!whole(next, fresh) || rows.get(song.localId) !== row) return false;
      dress(next, row.theme); await transact(true, c => c.put(next, row.id)); Object.assign(song, fresh); row.version = VERSION; return true;
    },
    async wear(song, step) { const row = rows.get(song.localId), at = themes.findIndex(t => t.name === row.theme); dress(row, themes[(at + step + themes.length) % themes.length].name); await transact(true, c => c.put(row, row.id)); },
    async remove(song) { await transact(true, (c, a) => { c.delete(song.localId); a.delete(song.localId); }); rows.delete(song.localId); ordered = null; if (last?.song === song) last = null; },
  };
}
