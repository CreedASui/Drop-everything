// Builds the game.
//   node build.mjs         makes DropEverything.exe, the one file players download, and the files that keep it up to date
//   node build.mjs --jam   makes the version for the jam, which never changes after it's made
//   node build.mjs --quick makes only the unpacked game, for looking at changes. With WORLDS=hellStage,dragonPass in front, every song plays in those maps
//
// dist/Drop Everything/    the unpacked game. Only for tests, players never see it
// dist/live/               goes online: DropEverything.exe, latest.json, and every game file under its fingerprint
// dist/Drop-Everything-jam.zip   the jam version: DropEverything.exe and nothing else
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const jam = process.argv.includes('--jam'), LIVE = jam ? '' : 'https://raw.githubusercontent.com/CreedASui/Drop-everything/live/';
const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', loader: { '.html': 'text', '.woff2': 'base64' }, legalComments: 'none', charset: 'utf8', define: { LIVE_URL: JSON.stringify(LIVE), TRY_WORLDS: JSON.stringify(process.argv.includes('--quick') && process.env.WORLDS || '') } });
const files = { 'game.js': out.outputFiles[0].text };
const list = readFileSync('src/songs.js', 'utf8');      // a song is only packed once it's on the setlist
for (const from of ['songs', 'music']) for (const file of readdirSync(from).filter(f => f.endsWith('.mp3') && (from === 'music' || list.includes(f.replace('.mp3', '.json'))))) { const name = file.replace('.mp3', ''); files[`songs/${name}.js`] = `(window.SONGS||={})[${JSON.stringify(name)}]="${readFileSync(`${from}/${file}`).toString('base64')}"`; }     // songs are played, music is only for the menu

// One picture of every song, for the background of the song lists.
files['songs/pictures.js'] = `window.PICTURES=${JSON.stringify(Object.fromEntries(readdirSync('pictures').filter(f => f.endsWith('.webp') && list.includes(f.replace('.webp', '.json'))).map(f => [f.replace('.webp', ''), 'data:image/webp;base64,' + readFileSync(`pictures/${f}`).toString('base64')])))};`;
const mark = text => createHash('sha256').update(text).digest('hex'), here = { version: +new Date().toISOString().replace(/\D/g, '').slice(0, 14), files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, mark(v)])), sizes: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, Buffer.byteLength(v)])) };      // the sizes are for the progress bar
const start = readFileSync('src/shell/start.js', 'utf8').replace('__HERE__', () => JSON.stringify(here)).replace('__LIVE__', () => JSON.stringify(LIVE));
const shell = readFileSync('src/shell/shell.html', 'utf8').replace('/*START*/', () => start), folder = 'dist/Drop Everything';

// Only the unpacked game, for looking at changes. Takes two seconds instead of ten.
if (process.argv.includes('--quick')) {
  mkdirSync(folder + '/songs', { recursive: true }); writeFileSync(folder + '/Drop Everything.html', shell); let kept = {}; try { kept = JSON.parse(readFileSync('dist/quick.json', 'utf8')); } catch { }
  for (const [name, text] of Object.entries(files)) if (kept[name] !== here.files[name] || !existsSync(`${folder}/${name}`)) writeFileSync(`${folder}/${name}`, text);
  writeFileSync('dist/quick.json', JSON.stringify(here.files)); console.log(`version ${here.version}, quick: game ${(files['game.js'].length / 1048576).toFixed(1)} MB`); process.exit(0);
}
rmSync('dist', { recursive: true, force: true }); mkdirSync(folder + '/songs', { recursive: true }); mkdirSync('dist/live');
writeFileSync(folder + '/Drop Everything.html', shell);
for (const [name, text] of Object.entries(files)) { writeFileSync(`${folder}/${name}`, text); if (!jam) writeFileSync(`dist/live/${mark(text)}.js`, text); }
if (!jam) writeFileSync('dist/live/latest.json', JSON.stringify(here));
// Codex's packer puts the whole game and every license inside his Windows app.
const exe = jam ? 'dist/DropEverything.exe' : 'dist/live/DropEverything.exe'; execFileSync(process.execPath, ['windows/package-pc.mjs', folder, exe]);
const app = /"FileVersion", "([\d.]+)/.exec(readFileSync('windows/Bundle.rc', 'utf8'))[1]; if (!jam) copyFileSync(exe, `dist/live/DropEverything-${app}.exe`);      // the same file under its version, so nobody tests an old download by mistake
if (jam) { execFileSync('zip', ['-9', '-q', '-X', 'Drop-Everything-jam.zip', 'DropEverything.exe'], { cwd: 'dist' }); rmSync(exe); }
const mb = n => (n / 1048576).toFixed(1) + ' MB'; console.log(`version ${here.version}${jam ? ' for the jam' : ''}: game ${mb(files['game.js'].length)}, songs ${mb(Object.entries(files).reduce((n, [k, v]) => n + (k === 'game.js' ? 0 : v.length), 0))}${jam ? '' : `, DropEverything.exe ${app} ${mb(readFileSync(exe).length)}`}`);
