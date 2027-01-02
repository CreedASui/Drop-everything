// My songs: recordings that players add from their own computer. Everything happens there. Nothing is sent anywhere, and the copies
// live in a database of their own, so updates and high scores never touch them. Made by Codex, fitted into the game by Claude.
import { analyze } from './analyze.js';
import { makeSong } from './chart.js';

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
function listen(signal, rate) {
  return new Promise((ok, fail) => {
    let worker, timer; const here = () => { try { ok(analyze(signal, rate)); } catch (e) { fail(e); } }, end = () => { clearTimeout(timer); worker?.terminate(); };
    try {
      const url = URL.createObjectURL(new Blob([`const analyze=${analyze};onmessage=({data})=>{try{postMessage({out:analyze(data.signal,data.rate)})}catch(e){postMessage({error:e.message})}}`], { type: 'text/javascript' })); worker = new Worker(url); URL.revokeObjectURL(url);
    } catch { return here(); }
    worker.onmessage = ({ data }) => { end(); data.error ? fail(Error(data.error)) : ok(data.out); }; worker.onerror = () => { end(); here(); };
    timer = setTimeout(() => { end(); fail(Error('This took too long. Try a shorter file.')); }, 90000); worker.postMessage({ signal, rate });
  });
}
// Both sides of the recording as one, with about 24,000 values a second. That's plenty for finding notes.
function mono(buffer) {
  const hop = Math.max(1, Math.floor(buffer.sampleRate / 22050)), out = new Float32Array(Math.floor(buffer.length / hop)), sides = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));
  for (const side of sides) for (let i = 0; i < out.length; i++) { let sum = 0; for (let j = 0; j < hop; j++) sum += side[i * hop + j]; out[i] += sum / (sides.length * hop); } return [out, buffer.sampleRate / hop];
}
const whole = (row, s) => s && row.id && s.seconds >= 40 && s.drops?.length >= 2 && s.stops?.length === s.drops.length + 1 && s.beats?.length > 8 && s.bars?.length > 2 && LEVELS.every(k => s.charts?.[k]?.length > 0);

// themes: [{ name, worlds, flip }], the looks a song can have. context() gives the sound card.
export function library(context, themes) {
  const rows = new Map(); let last = null;
  // A song wears the worlds of one theme, one after the other. Newer versions of the game can have other themes, so this is done every time.
  const dress = (row, name) => { const k = themes.findIndex(t => t.name === name), i = k >= 0 ? k : parseInt(row.id.slice(7, 15), 16) % themes.length, t = themes[i]; row.theme = t.name; row.song.flip = t.flip; row.song.stops = row.song.stops.map((s, n) => ({ t: s.t, world: t.worlds[n % t.worlds.length], palette: Math.floor(n / t.worlds.length) % 2 })); return row; };
  const ready = transact(false, c => c.getAll()).then(list => { for (const row of list) if (whole(row, row?.song)) { row.song.localId = row.id; rows.set(row.id, dress(row, row.theme)); } return true; }).catch(() => false);

  return {
    ready, songs: () => [...rows.values()].sort((a, b) => (b.added || 0) - (a.added || 0) || a.song.title.localeCompare(b.song.title)).map(r => r.song), themeOf: song => rows.get(song.localId)?.theme,
    // tell(text) hears what is going on. Errors are sentences for the player.
    async add(file, tell = () => { }) {
      if (!await ready) throw Error('The library on this PC could not be opened.'); if (!KINDS.test(file.name)) throw Error('This is not a sound file. Try MP3, WAV or FLAC.'); if (file.size < 256) throw Error('This file is empty.'); if (file.size > MOST) throw Error('This file is over 200 MB.');
      tell('Reading'); const bytes = await file.arrayBuffer(), id = 'import-' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join(''); if (rows.has(id)) throw Error(`Already here as ${rows.get(id).song.title}.`);
      const buffer = await context().decodeAudioData(bytes.slice(0)).catch(() => null); if (!buffer) throw Error('This file can’t be played. Try MP3 or WAV.'); if (buffer.duration < 40) throw Error('This is shorter than 40 seconds.'); if (buffer.duration > 720) throw Error('This is longer than 12 minutes.');
      tell('Finding the beat'); const heard = await listen(...mono(buffer)); heard.seconds = buffer.duration; tell('Writing the notes');
      const title = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim().slice(0, 96) || 'Untitled', song = makeSong({ id, title, credit: 'Your recording', worlds: ['city'], flip: 'hex' }, heard), row = { id, name: file.name.slice(0, 220), added: Date.now(), song }; if (!whole(row, song)) throw Error('There are too few clear beats in this.');
      song.localId = id; song.scoreTag = id + ' ' + crypto.randomUUID(); dress(row); tell('Saving'); await transact(true, (c, a) => { c.add(row, id); a.add(bytes, id); }); rows.set(id, row); last = { song, buffer }; return song;
    },
    // The unpacked sound of a song. The newest one stays in memory, so picking it again takes no time.
    async decode(song) {
      if (last?.song === song) return last.buffer; const bytes = await transact(false, (c, a) => a.get(song.localId)); if (!bytes) throw Error('The copy of this song is missing. Add it again.'); const buffer = await context().decodeAudioData(bytes); if (rows.get(song.localId)?.song === song) last = { song, buffer }; return buffer;
    },
    async wear(song, step) { const row = rows.get(song.localId), at = themes.findIndex(t => t.name === row.theme); dress(row, themes[(at + step + themes.length) % themes.length].name); await transact(true, c => c.put(row, row.id)); },
    async remove(song) { await transact(true, (c, a) => { c.delete(song.localId); a.delete(song.localId); }); rows.delete(song.localId); if (last?.song === song) last = null; },
  };
}
