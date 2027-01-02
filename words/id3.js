import { MAX_TAG, MAX_TEXT, be, decode, id } from './bytes.js';
import { parseText, syncedText } from './text.js';

function syncsafe(b, i) {
  if ((b[i] | b[i+1] | b[i+2] | b[i+3]) & 128) return NaN;
  return b[i] * 2097152 + b[i+1] * 16384 + b[i+2] * 128 + b[i+3];
}

function unstuff(b) {
  // Undo ID3 unsynchronisation without modifying the song buffer.
  const out = new Uint8Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    out[n++] = b[i];
    if (b[i] === 255 && b[i+1] === 0) i++;
  }
  return out.subarray(0, n);
}

// SYLT format 1 counts MPEG frames, not samples. Use the first audio header
// after the tag. Without one, fall back to other tags instead of guessing.
function frameMillis(file, index) {
  const limit = Math.min(index + 4096, file.length);
  while (index < limit && file[index] === 0) index++;
  if (index+4 > file.length || file[index] !== 255 || (file[index+1] & 224) !== 224) return NaN;
  const version = (file[index+1] >> 3) & 3, layer = (file[index+1] >> 1) & 3;
  const rate = [44100, 48000, 32000][(file[index+2] >> 2) & 3] / [4, NaN, 2, 1][version];
  const samples = [NaN, version === 3 ? 1152 : 576, 1152, 384][layer];
  return samples * 1000 / rate;
}

function readFrame(b, synced, file, after) {
  const encoding = b[0];
  if (encoding > 3 || (synced && b[5] > 1)) return null;
  const width = encoding === 1 || encoding === 2 ? 2 : 1;
  let codec = ['latin1', 'le', 'be', 'utf8'][encoding];
  let cursor = synced ? 6 : 4; // encoding, language, [time format, content type]
  function string(terminated) {
    const start = cursor;
    let end = b.length;
    if (terminated) {
      end = start;
      while (end + width <= b.length && (b[end] || (width === 2 && b[end+1]))) end += width;
      if (end + width > b.length) return null;
    }
    cursor = end + width;
    // Some encoders set byte order on the description only.
    if (encoding === 1 && end - start >= 2) {
      if (b[start] === 254 && b[start+1] === 255) codec = 'be';
      if (b[start] === 255 && b[start+1] === 254) codec = 'le';
    }
    return decode(b.subarray(start, end), codec);
  }
  if (string(true) === null) return null; // content descriptor
  if (!synced) return parseText(string(false));

  const unit = b[4] === 1 ? frameMillis(file, after) : b[4] === 2 ? 1 : NaN;
  if (!Number.isFinite(unit)) return null;
  const entries = [];
  while (cursor < b.length) {
    const text = string(true);
    if (text === null || cursor + 4 > b.length || entries.length >= 32768) return null;
    const ms = Math.round(be(b, cursor) * unit);
    if (entries.length && ms < entries.at(-1)[1]) return null;
    entries.push([text, ms]);
    cursor += 4;
  }
  return syncedText(entries);
}

export function readID3(file) {
  const v = file[3], flags = file[5], size = syncsafe(file, 6);
  if (![2, 3, 4].includes(v) || !(size <= MAX_TAG && size+10 <= file.length)) return null;
  if (v === 2 && (flags & 64)) return null; // compressed tag
  const after = 10 + size + (v === 4 && (flags & 16) ? 10 : 0);
  let tag = file.subarray(10, 10 + size);
  if (v < 4 && (flags & 128)) tag = unstuff(tag);
  let pos = 0;
  if (flags & 64) {
    pos = v === 4 ? syncsafe(tag, 0) : 4 + be(tag, 0);
    if (!(pos >= 6 && pos <= tag.length)) return null;
  }
  const width = v === 2 ? 6 : 10;
  let best = null;
  for (let n = 0; n < 4096 && pos + width <= tag.length && tag[pos]; n++) {
    const name = id(tag, pos, v === 2 ? 3 : 4);
    const length = v === 2 ? be(tag, pos + 2) & 0xffffff
                 : v === 3 ? be(tag, pos + 4) : syncsafe(tag, pos + 4);
    const format = v === 2 ? 0 : tag[pos + 9];
    const start = pos + width;
    pos = start + length;
    if (!(pos <= tag.length)) break;
    const synced = name === 'SYLT' || name === 'SLT';
    if (!synced && name !== 'USLT' && name !== 'ULT') continue;
    if (length > MAX_TEXT || (format & (v === 4 ? 12 : 192))) continue; // compressed or encrypted
    let body = tag.subarray(start, pos);
    if (v === 4 && ((flags & 128) || (format & 2))) body = unstuff(body);
    if (format & (v === 4 ? 64 : 32)) body = body.subarray(1); // grouping identity
    if (v === 4 && (format & 1)) body = body.subarray(4); // data length indicator
    const result = readFrame(body, synced, file, after);
    if (!result) continue;
    if (result.timed === 'words') return result;
    if (!best || (result.timed === 'lines' && best.timed === 'no')) best = result;
  }
  return best;
}
