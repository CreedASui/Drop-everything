// Runs after the regular game build on Linux or Windows. The one output
// file is the native x64 app, including the complete offline game.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync, lstatSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { packSong, supportsPackedSongs } from './song-assets.mjs';
const windows = dirname(fileURLToPath(import.meta.url));
const [source = 'dist/Drop Everything', target = 'dist/live/DropEverything.exe',
  launcher = join(windows,'bin','DropEverything.exe'), deps = 'node_modules'] = process.argv.slice(2);
const requireOk = (ok, error) => { if (!ok) throw new Error(error); };
const safeRead = path => {
  const s = lstatSync(path);
  requireOk(s.isFile() && s.size > 0 && s.size <= 128*1024*1024,'Missing or invalid asset ' + path);
  return readFileSync(path);
};
const stub = safeRead(launcher);
requireOk(stub.subarray(0,2).toString()==='MZ' && stub.includes(Buffer.from('DROPPC04')) &&
  stub.subarray(-8).toString()!=='DROPPC04','Use the unpackaged Windows PC host');
requireOk(resolve(target)!==resolve(launcher),'Refusing to overwrite the original native host');
const licenses = join(dirname(launcher),'licenses');
const notices = [
  ['Three.js',join(deps,'three','LICENSE')],
  ['Anybody',join(deps,'@fontsource-variable','anybody','LICENSE')],
  ...['Microsoft.GameInput','Microsoft.Web.WebView2'].flatMap(pkg =>
    ['LICENSE','NOTICE'].map(kind=>[pkg+' '+kind,join(licenses,pkg+'-'+kind+'.txt')]))
].map(([title,path])=>title+'\n\n'+safeRead(path).toString('utf8')).join('\n\n\n');
const tools = safeRead(join(windows,'pc-tools.js')).toString('utf8');
const shell = safeRead(join(source,'Drop Everything.html')).toString('utf8');
const head = /<\/head>/i;
requireOk(head.test(shell) && shell.includes('window.DROP'), 'Unexpected game bootstrap');
const panel = '<script>\n('+tools+'\n)(' + JSON.stringify(notices).replaceAll('<','\\u003c') + ');\n</script>';
const entries = [['boot',Buffer.from(shell.replace(head,()=>panel+'</head>'))],
  ['game.js',safeRead(join(source,'game.js'))]];
const songs=join(source,'songs');
requireOk(lstatSync(songs).isDirectory(),'Invalid songs directory');
for(const name of readdirSync(songs).sort()) {
  if (!name.endsWith('.js')) continue;
  requireOk(/^[a-zA-Z0-9_-]{1,151}\.js$/.test(name), 'Invalid song file name');
  entries.push(['songs/'+name,safeRead(join(songs,name))]);
}
requireOk(entries.length>=3 && entries.length<=2048,'No songs or too many files');
const sha = data=>createHash('sha256').update(data).digest('hex');
for (const [name,data] of entries.slice(1)) {
  requireOk(shell.includes(JSON.stringify(name)+':"'+sha(data)+'"'), 'Game manifest mismatch for '+name);
}
const expected=[...shell.matchAll(/"(game\.js|songs\/[a-zA-Z0-9_-]+\.js)"\s*:\s*"[a-f0-9]{64}"/g)];
requireOk(entries.length===expected.length+1,'Incomplete or mismatched game files');
const word = n=>{ const b=Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const blocks=[stub,Buffer.from('DROPGAME'),word(entries.length)];
// An older custom launcher can still build a plain, backwards-compatible pack.
const compact = supportsPackedSongs(stub);
if (!compact) console.warn('Legacy host. Keeping song scripts uncompressed.');
let saved = 0;
for (const [name,script] of entries) {
  const bytes = compact ? packSong(name,script) : script;
  saved += script.length - bytes.length;
  blocks.push(word(name.length),word(bytes.length),Buffer.from(name),bytes);
}
if (saved) console.log('Packed original audio, saved',saved,'bytes');
blocks.push(word(stub.length),Buffer.from('DROPPC04'));
requireOk(blocks.reduce((n,b)=>n+b.length,0)<=0x7fffffff,'Game exceeds pack limit');
const output = Buffer.concat(blocks);
mkdirSync(dirname(target),{recursive:true});
const temp = target+'.'+process.pid+'.part';
requireOk(!existsSync(temp),'Temporary build file already exists');
writeFileSync(temp,output,{flag:'wx'});
renameSync(temp,target);
console.log('PC game ready',target,output.length,'bytes, SHA256',sha(output));
