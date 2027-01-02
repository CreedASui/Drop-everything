import test from 'node:test';
import assert from 'node:assert/strict';
import { readWords } from './index.js';

// Synthetic, in-memory tags only. No songs, network, browser or filesystem.
const u8 = s => Buffer.from(s);
const join = (...parts) => Buffer.concat(parts.map(x => Buffer.from(x)));
const int = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const le = n => int(n).reverse();
const safe = n => [n >>> 21, n >>> 14 & 127, n >>> 7 & 127, n & 127];
const title = (text, t = null, words = []) => ({ text, t, words });
const plain = (...texts) => ({ timed: 'no', lines: texts.map(s => title(s)) });
const lines = (...items) => ({ timed: 'lines', lines: items });
const words = (...items) => ({ timed: 'words', lines: items });
const player = text => readWords(null, { text });

test('plain text stays untimed, preserving Unicode, punctuation and line boundaries', () => {
  const input = '\ufeffΔαχτυλίδι\r\n\r\n  灯 雨 ✨\r  Path A · 3';
  assert.deepEqual(player(input), plain('Δαχτυλίδι', '灯 雨 ✨', 'Path A · 3'));
  for (const b of [u8(input), Buffer.from(input, 'utf16le'), Buffer.from(input, 'utf16le').swap16()]) {
    assert.deepEqual(player(b), player(input));
  }
  for (const text of [null, '', '  \n\r\0', {}, '[ar:Z]\n[ti:Q]\n[offset:-400]', '[00:00]']) {
    assert.equal(player(text), null);
  }
});

test('LRC sorts repeated cues, handles metadata, hours, tenths, hundredths, milliseconds and global offsets', () => {
  const text = '[ar:Spec]\n[00:03.14][01:00:30.500]  Slate\n[0:01.2]Tilt\n[00:01.189]Glow\n[offset:+200]';
  assert.deepEqual(player(text), lines(title('Glow', .989), title('Tilt', 1), title('Slate', 2.94), title('Slate', 3630.3)));
  assert.deepEqual(player('[offset:-40]\n[00:01]Pip'), lines(title('Pip', 1.04)));
  assert.deepEqual(player('[00:00]Hot\n[offset:+500]'), lines(title('Hot', 0)));
});

test('enhanced LRC handles word stamps, repeats, an explicit stop and a line-only cue', () => {
  const text = '[00:04.2][00:09.2]<00:04.3>Black <00:04.7>pearl<00:05>\n[00:11]Dust\n[offset:+100]';
  assert.deepEqual(player(text), words(
    title('Black pearl', 4.1, [['Black', 4.2, 4.6], ['pearl', 4.6, 4.9]]),
    title('Black pearl', 9.1, [['Black', 9.2, 9.6], ['pearl', 9.6, 9.9]]),
    title('Dust', 10.9)
  ));
});

test('inline stamps accept square markers, standalone angles and a final empty line', () => {
  const text = '[00:01]Ink [00:02]cloud\n<00:03.20>滝<00:03.50>壺\n[00:04]';
  assert.deepEqual(player(text), words(
    title('Ink cloud', 1, [['Ink', 1, 2], ['cloud', 2, 3.2]]),
    title('滝壺', 3.2, [['滝', 3.2, 3.5], ['壺', 3.5, 4]])
  ));
  assert.deepEqual(player('[00:01]A <00:00.5>B'), lines(title('A B', 1)));
});

function lyricBody(encoding, payload, { bigEndian = false, unit = 2, kind = 1 } = {}) {
  const synced = Array.isArray(payload);
  const big = bigEndian || encoding === 2;
  const encode = s => {
    if (encoding === 0) return Buffer.from(s, 'latin1');
    if (encoding === 3) return u8(s);
    const b = Buffer.from(s, 'utf16le');
    return big ? b.swap16() : b;
  };
  const desc = encode((encoding === 1 ? '\ufeff' : '') + 'Map\0');
  return join([encoding], 'eng', synced ? [unit, kind] : [], desc,
    synced ? Buffer.concat(payload.map(([s, t]) => join(encode(s + '\0'), int(t)))) : encode(payload));
}
function frame(v, name, body, format = 0) {
  return v === 2 ? join(name, int(body.length).slice(1), body)
    : join(name, v === 3 ? int(body.length) : safe(body.length), [0, format], body);
}
const id3 = (v, frames, flags = 0) => join('ID3', [v, 0, flags], safe(frames.length), frames);
const uslt = s => id3(4, frame(4, 'USLT', lyricBody(3, s)));

for (const [name, encoding, bigEndian] of [
  ['Latin-1', 0], ['UTF-16LE', 1], ['UTF-16BE with BOM', 1, true], ['UTF-16BE', 2], ['UTF-8', 3]
]) {
  test('USLT and SYLT with ' + name + ' and a nonempty description', () => {
    const word = encoding ? '海🎛️' : 'Òrbite';
    const body = lyricBody(encoding, 'Éclat\n' + word, { bigEndian });
    assert.deepEqual(readWords(id3(3, frame(3, 'USLT', body))), plain('Éclat', word));
    const lyrics = [['Éclat ', 250], [word, 450], ['\r\nLac', 700], ['', 1050]];
    const sync = lyricBody(encoding, lyrics, { bigEndian });
    assert.deepEqual(readWords(id3(4, frame(4, 'SYLT', sync))), words(
      title('Éclat ' + word, .25, [['Éclat', .25, .45], [word, .45, .7]]),
      title('Lac', .7, [['Lac', .7, 1.05]])
    ));
  });
}

test('player text overrides embedded text, blank player text falls back, binary views respect offsets', () => {
  const file = uslt('Violet');
  assert.deepEqual(readWords(file, { text: 'Umber' }), plain('Umber'));
  assert.deepEqual(readWords(file, { text: '[ti:Missing]' }), plain('Violet'));
  const packed = join([1,2,3], file, [9,9,9]);
  assert.deepEqual(readWords(new DataView(packed.buffer, packed.byteOffset + 3, file.length)), plain('Violet'));
  assert.deepEqual(readWords(Uint8Array.from(file).buffer), plain('Violet'));
  assert.equal(readWords(u8('Violet')), null);
});

test('v2.2, v2.3 and v2.4 sizes, repeated stamps, skipped album art and timing priority', () => {
  for (const v of [2, 3, 4]) {
    const frames = join(
      frame(v, v === 2 ? 'PIC' : 'APIC', Buffer.alloc(333, 255)),
      frame(v, v === 2 ? 'ULT' : 'USLT', lyricBody(3, 'Paper')),
      frame(v, v === 2 ? 'SLT' : 'SYLT', lyricBody(3, [['Sky', 500], ['box', 800]])));
    assert.deepEqual(readWords(id3(v, frames)), words(title('Sky box', .5, [['Sky', .5, .8], ['box', .8, 1.3]])));
  }
  assert.deepEqual(readWords(uslt('[00:01][00:02]Amber')), lines(title('Amber', 1), title('Amber', 2)));
});

test('tag-level and frame-level unsynchronisation, extended headers, grouping and data length', () => {
  const body = lyricBody(0, 'ÿà');
  const escaped = join(body.subarray(0,-1), [0, 224]);
  const v3 = join(int(6), Buffer.alloc(6), frame(3, 'USLT', body).subarray(0,10), escaped);
  const v4 = join(safe(6), [1, 0], frame(4, 'USLT', join([9], safe(body.length), escaped), 67));
  for (const file of [id3(3, v3, 192), id3(4, v4, 64)]) {
    const original = Buffer.from(file);
    assert.deepEqual(readWords(file), plain('ÿà'));
    assert.deepEqual(file, original);
  }
});

test('SYLT MPEG-frame timestamps are converted only with a valid sample rate', () => {
  const track = id3(4, join(
    frame(4, 'SYLT', lyricBody(3, [['Dot', 5], ['dash', 10]], { unit: 1 })),
    frame(4, 'USLT', lyricBody(3, 'Fallback'))));
  assert.deepEqual(readWords(track), plain('Fallback'));
  // MPEG-1 layer III, 48 kHz, 1152 samples per frame.
  assert.deepEqual(readWords(join(track, [255, 251, 148, 0])),
    words(title('Dot dash', .12, [['Dot', .12, .24], ['dash', .24, .74]])));
});

test('SYLT retains syllable joins and uses standalone newline markers as explicit ends', () => {
  const body = lyricBody(3, [['Lumi', 250], ['nous ', 500], ['ink', 750], ['\n', 1500]]);
  assert.deepEqual(readWords(id3(4, frame(4, 'SYLT', body))), words(
    title('Luminous ink', .25, [['Lumi', .25, .5], ['nous', .5, .75], ['ink', .75, 1.5]])));
});

test('invalid or unsupported frames do not hide a subsequent usable tag', () => {
  const bad = [
    frame(4, 'SYLT', lyricBody(3, [['bad', 3], ['time', 2]])),
    frame(4, 'SYLT', lyricBody(3, [['event', 1]], { kind: 4 })),
    frame(4, 'USLT', lyricBody(3, 'encrypted'), 4),
    frame(4, 'USLT', lyricBody(3, 'compressed'), 8),
    frame(4, 'USLT', [8,1,2,3,0,81]),
    frame(4, 'USLT', [3,1,2,3,65]),
    frame(4, 'USLT', [3,1,2,3,0,128]),
  ];
  assert.deepEqual(readWords(id3(4, join(...bad, frame(4, 'USLT', lyricBody(3, 'Oak'))))), plain('Oak'));
});

const comments = (...fields) => join(le(3), 'Box', le(fields.length), ...fields.map(s => join(le(u8(s).length), s)));
const flac = data => join('fLaC', [0,0,0,34], Buffer.alloc(34), [132], int(data.length).slice(1), data);
function page(seq, data, segments, continued = false, stream = 1) {
  return join('OggS', [0, continued ? 1 : 0], Buffer.alloc(8), le(stream), le(seq), le(0), [segments.length], segments, data);
}
function box(name, data, wide = false) {
  data = Buffer.from(data);
  return join(int(wide ? 1 : 8 + data.length), Buffer.from(name, 'latin1'),
    wide ? [...int(0), ...int(16 + data.length)] : [], data);
}
function m4a(data, type) {
  const lyr = box('©lyr', box('data', join(int(type), int(0), data)));
  const meta = box('meta', join(int(0), box('ilst', lyr)));
  return join(box('ftyp', 'M4A '), box('mdat', '©lyr'), box('moov', box('udta', meta), true));
}

test('FLAC comment keys are case insensitive and unrelated fields stay private', () => {
  const file = flac(comments('TITLE=Example', 'lyrics=[00:02.000]Σκιά', 'ARTIST=Name'));
  assert.deepEqual(readWords(file), lines(title('Σκιά', 2)));
  assert.equal(readWords(flac(comments('ARTIST=LYRICS=hidden'))), null);
  assert.equal(readWords(flac(join(le(0), le(1), le(999999), 'LYRICS=short'))), null);
});

test('Vorbis and Opus comments span laced Ogg pages, even with a second stream between them', () => {
  for (const header of ['\x03vorbis', 'OpusTags']) {
    const packet = join(header, comments('DESC=' + 'a'.repeat(500), 'LYRICS=星⭐\nBeryl'));
    const first = page(0, join('ABCDE', packet.subarray(0,255)), [5,255]);
    const other = page(0, 'sound', [5], false, 99);
    const last = page(1, packet.subarray(255), [255, packet.length - 510], true);
    assert.deepEqual(readWords(join(first, other, last)), plain('星⭐', 'Beryl'));
    assert.equal(readWords(join(first, last.subarray(0, -1))), null);
    assert.equal(readWords(join(first, page(2, packet.subarray(255), [255, packet.length - 510], true))), null);
  }
});

test('M4A full-box metadata works with UTF-8, UTF-16 and 64-bit sizes, ignoring fake atoms in media', () => {
  const value = '[00:04.2]🌿';
  for (const file of [m4a(u8(value), 1), m4a(Buffer.from(value, 'utf16le').swap16(), 2)]) {
    assert.deepEqual(readWords(file), lines(title('🌿', 4.2)));
    assert.equal(readWords(box('mdat', file)), null);
  }
  assert.equal(readWords(m4a(u8(value), 14)), null);
});

test('missing input, absurd lengths, bad sizes and repeated-tag expansion are bounded', () => {
  for (const input of [null, undefined, 0, [], {}, '', 'url', Uint8Array.of(1), join('ID3', [4,0,0,255,0,0,0]),
    join('fLaC', [132,255,255,255]), join(int(1), 'moov', int(1), int(2))]) {
    assert.equal(readWords(input), null);
  }
  assert.equal(player('x'.repeat(524289)), null);
  assert.equal(player('[00:01]'.repeat(3000) + '<00:01>x'.repeat(3000)), null);
  assert.equal(player('x\n'.repeat(10000)), null);
});

test('all truncated fixture prefixes and deterministic byte mutations are safe', () => {
  const packet = join('OpusTags', comments('LYRICS=Amber'));
  for (const file of [uslt('Amber'), flac(comments('LYRICS=Amber')), page(0, packet, [packet.length]), m4a(u8('Amber'), 1)]) {
    for (let i = 0; i < file.length; i++) {
      assert.equal(readWords(file.subarray(0, i)), null);
      const copy = Buffer.from(file);
      copy[i] ^= 255;
      const result = readWords(copy);
      if (result) assert.ok(result.lines.every(l => l.text && (l.t === null || Number.isFinite(l.t))));
    }
  }
});
