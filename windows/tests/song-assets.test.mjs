import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandSongs, packSong, supportsPackedSongs } from '../song-assets.mjs';

test('a legacy host keeps the plain format', () => {
  assert.equal(supportsPackedSongs(Buffer.from('MZ...DROPPC04')), false);
  assert.equal(supportsPackedSongs(Buffer.from('MZ...DROPPC04...\0DROPAUD1...')), true);
});

test('canonical songs store original bytes and recover exact script bytes, including all padding cases', () => {
  for (const id of ['a', 'A_123-b', 'z'.repeat(151)]) {
    const name = 'songs/' + id + '.js';
    for (const size of [1, 2, 3, 255, 256, 257, 65536]) {
      const audio = Buffer.from(Array.from({ length: size }, (_, i) => i & 255));
      const script = Buffer.from(`(window.SONGS||={})["${id}"]="${audio.toString('base64')}"`);
      const packed = packSong(name, script);
      assert.ok(packed.length < script.length);
      assert.deepEqual(packed.subarray(0, 9), Buffer.from('\0DROPAUD1'));
      assert.deepEqual(packed.subarray(9), audio);
      assert.deepEqual(expandSongs({ [name]: packed })[name], script);
    }
  }
});

test('pictures, other scripts and noncanonical song wrappers survive unchanged', () => {
  const canonical = '(window.SONGS||={})["music"]="YQ=="';
  for (const [name, text] of [
    ['game.js', canonical], ['boot', canonical], ['songs/pictures.js', 'window.PICTURES={};'],
    ['songs/../music.js', canonical], ['songs/different.js', canonical],
    ['songs/music.js', canonical + '\n'], ['songs/music.js', canonical + ';'],
    ...['', 'YQ', 'YQ===', 'Y Q==', 'YR==', 'Y\nQ==', 'Y_==', 'YQ==!'].map(body =>
      ['songs/music.js', canonical.replace('YQ==', body)]),
  ]) {
    const script = Buffer.from(text);
    assert.equal(packSong(name, script), script);
    assert.equal(expandSongs({ [name]: script })[name], script);
  }
});

test('binary marker collisions and empty packed songs fail closed', () => {
  const tag = Buffer.from('\0DROPAUD1');
  assert.throws(() => packSong('songs/song.js', tag), /Reserved/);
  assert.throws(() => expandSongs({ 'songs/song.js': tag }), /Empty/);
});
