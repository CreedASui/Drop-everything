// DROPPC04 records keep their URL and length framing. Only exact build.mjs
// song wrappers may trade their base64 for this tag and the original bytes.
// A leading NUL distinguishes a binary record from an ordinary JS file.
const tag = Buffer.from('\0DROPAUD1');
export const supportsPackedSongs = stub => stub.includes(tag);
const wrapper = '(window.SONGS||={})["';
const header = name => wrapper + name.slice(6, -3) + '"]="';
const song = /^songs\/[a-zA-Z0-9_-]{1,151}\.js$/;

export function packSong(name, script) {
  if (!song.test(name)) return script;
  if (script.subarray(0, tag.length).equals(tag)) throw new Error('Reserved binary song tag in ' + name);
  const prefix = Buffer.from(header(name));
  if (!script.subarray(0, prefix.length).equals(prefix) || script.at(-1) !== 34) return script;
  const body = script.toString('latin1', prefix.length, script.length - 1);
  const bytes = Buffer.from(body, 'base64');
  // Node accepts noncanonical padding, whitespace and URL-safe characters.
  // Refuse to change even one byte of such a file when it reaches WebView2.
  if (!bytes.length || bytes.toString('base64') !== body) return script;
  return Buffer.concat([tag, bytes]);
}

// Node-side equivalent of GamePack::read for the release and browser checks.
export function expandSongs(files) {
  for (const [name, data] of Object.entries(files)) {
    if (!song.test(name) || !data.subarray(0, tag.length).equals(tag)) continue;
    if (data.length === tag.length) throw new Error('Empty packed song ' + name);
    files[name] = Buffer.from(header(name) + data.toString('base64', tag.length) + '"');
  }
  return files;
}
