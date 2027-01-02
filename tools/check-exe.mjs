import { expandSongs } from '../windows/song-assets.mjs';
// Opens the finished DropEverything.exe the way the app itself does, and compares it with the build. Run after `npm run build`.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const exe = readFileSync(process.argv[2] || 'dist/live/DropEverything.exe'), host = readFileSync('windows/bin/DropEverything.exe'), latest = JSON.parse(readFileSync('dist/live/latest.json', 'utf8')), mark = b => createHash('sha256').update(b).digest('hex');
const must = (ok, what) => { if (!ok) { console.error('BAD  ' + what); process.exit(1); } };
must(exe.subarray(0, host.length).equals(host), 'the app at the front is not the one Codex built'); must(exe.subarray(-8).toString() === 'DROPPC04', 'there is no game in it');
let at = exe.readUInt32LE(exe.length - 12); must(at === host.length && exe.subarray(at, at + 8).toString() === 'DROPGAME', 'the game starts in the wrong place'); const count = exe.readUInt32LE(at + 8), found = {}; at += 12;
for (let i = 0; i < count; i++) { const a = exe.readUInt32LE(at), b = exe.readUInt32LE(at + 4), name = exe.subarray(at + 8, at + 8 + a).toString(); at += 8 + a; found[name] = exe.subarray(at, at + b); at += b; } must(at === exe.length - 12, 'something is left over at the end');
expandSongs(found);
const names = Object.keys(latest.files); must(count === names.length + 1, 'the number of files is wrong'); for (const n of names) must(found[n] && mark(found[n]) === latest.files[n], n + ' is missing or different');
const page = found.boot.toString(); must(page.includes(String(latest.version)), 'the start page belongs to another version'); for (const word of ['Three.js', 'Anybody', 'GameInput', 'WebView2']) must(page.includes(word), `the ${word} license is missing`);
const named = readdirSync('dist/live').filter(f => /^DropEverything-[\d.]+\.exe$/.test(f)); must(named.length === 1 && mark(readFileSync('dist/live/' + named[0])) === mark(readFileSync('dist/live/DropEverything.exe')), 'the copy with the version in its name is missing or different');
console.log(`ok     ${named[0]} holds version ${latest.version}, ${names.length} files and every license. ${exe.length} bytes, SHA-256 ${mark(exe)}`);
