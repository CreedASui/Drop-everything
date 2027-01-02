import { MAX_TAG, MAX_TEXT, be, le, id, decode } from './bytes.js';
import { parseText } from './text.js';

// FLAC, Ogg Vorbis and Ogg Opus all carry little-endian Vorbis comments.
function comments(b, i) {
  i += 4 + le(b, i); // vendor string
  const count = le(b, i);
  if (!(count <= 65536)) return null;
  i += 4;
  let best = null;
  for (let j = 0; j < count; j++) {
    const start = i + 4;
    i = start + le(b, i);
    if (!(i <= b.length)) return null;
    if (i - start > MAX_TEXT) continue;
    const field = id(b, start, Math.min(i - start, 24)).match(/^(?:(?:un)?synced)?lyrics=/i);
    if (!field) continue;
    const result = parseText(decode(b.subarray(start + field[0].length, i)));
    if (!result) continue;
    if (result.timed === 'words') return result;
    if (!best || (result.timed === 'lines' && best.timed === 'no')) best = result;
  }
  return best;
}

export function readFLAC(b) {
  let pos = 4;
  for (let n = 0; n < 4096 && pos + 4 <= b.length; n++) {
    const header = b[pos], size = be(b, pos) & 0xffffff;
    pos += 4 + size;
    if (pos > b.length) return null;
    if ((header & 127) === 4) return size <= MAX_TAG ? comments(b.subarray(pos-size, pos), 0) : null;
    if (header & 128) break;
  }
  return null;
}

function oggHeader(packet) {
  if (id(packet, 0, 7) === '\x03vorbis') return 7;
  if (id(packet, 0, 8) === 'OpusTags') return 8;
  return 0;
}

export function readOgg(b) {
  // Follow packet lacing and stream IDs. A comment packet can span many
  // pages with unrelated streams interleaved. Avoid copying audio packets.
  let i = 0;
  const streams = new Map();
  for (let n = 0; n < 4096 && i + 27 <= Math.min(b.length, MAX_TAG); n++) {
    if (id(b, i) !== 'OggS' || b[i+4] !== 0) break;
    const serial = le(b, i+14), seq = le(b, i+18);
    const continued = b[i+5] & 1;
    let packet = streams.get(serial);
    if (!packet || !continued || packet.next !== seq) {
      packet = { atStart: !continued, header: 0, chunks: [], length: 0 };
    }
    packet.next = (seq+1) >>> 0;
    streams.set(serial, packet);
    const end = i + 27 + b[i+26];
    let data = end;
    for (let p = i + 27; p < end; p++) {
      const len = b[p];
      if (!(data + len <= Math.min(b.length, MAX_TAG))) return null;
      if (packet.atStart) packet.header = oggHeader(b.subarray(data, data + len));
      if (packet.header) {
        packet.chunks.push(b.subarray(data, data + len));
        packet.length += len;
        if (len < 255) {
          const joined = new Uint8Array(packet.length);
          let j = 0;
          for (const chunk of packet.chunks) { joined.set(chunk, j); j += chunk.length; }
          return comments(joined, packet.header);
        }
      }
      packet.atStart = len < 255;
      data += len;
    }
    i = data;
  }
  return null;
}

export function readM4A(file) {
  // Walk box sizes, never search media bytes for a string that looks like a tag.
  // Only open a data box beneath the iTunes lyrics atom.
  let budget = 8192;
  function boxes(i, end, depth, lyrics) {
    if (depth > 6) return null;
    while (i + 8 <= end && budget-- > 0) {
      let size = be(file, i), start = i + 8;
      const type = id(file, i + 4);
      if (!size) size = end - i;
      else if (size === 1) {
        if (start + 8 > end) return null;
        size = be(file, start) * 4294967296 + be(file, start+4);
        start += 8;
      }
      i += size;
      if (i < start || i > end) return null;
      if (lyrics && type === 'data' && start + 8 <= i && i - start <= MAX_TEXT + 8) {
        const codec = be(file, start) & 0xffffff;
        if (codec > 2) continue;
        const result = parseText(decode(file.subarray(start + 8, i), codec === 2 ? 'be' : 'utf8'));
        if (result) return result;
      } else if (['moov', 'udta', 'meta', 'ilst', '\xa9lyr'].includes(type)) {
        if (type === 'meta' && id(file, start+4) !== 'ilst') start += 4; // full-box version and flags
        const result = boxes(start, i, depth+1, type === '\xa9lyr');
        if (result) return result;
      }
    }
    return null;
  }
  return boxes(0, file.length, 0, false);
}
