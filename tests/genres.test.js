import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GENRES, inGenre, following } from '../src/genres.js';

// The setlist, in order, read from src/songs.js the way the build does it.
const source = readFileSync(new URL('../src/songs.js', import.meta.url), 'utf8'), files = Object.fromEntries([...source.matchAll(/^import (\w+) from '\.\.\/songs\/(.+?\.json)'/gm)].map(m => [m[1], m[2]])), order = /SONGS = \[(.+?)\]/s.exec(source)[1].split(',').map(s => s.trim());
const songs = order.map(name => ({ title: JSON.parse(readFileSync(new URL('../songs/' + files[name], import.meta.url))).title })), titles = songs.map(s => s.title);

test('every song has one or two kinds of music, and every name on the lists is a real song', () => {
  for (const t of titles) { const n = Object.values(GENRES).filter(l => l.includes(t)).length; assert.ok(n === 1 || n === 2, `${t} is in ${n}`); }
  for (const [name, list] of Object.entries(GENRES)) { assert.ok(list.length, `${name} is empty`); assert.equal(new Set(list).size, list.length, `${name} lists a song twice`); for (const t of list) assert.ok(titles.includes(t), `${name} lists "${t}", which isn't in the game`); }
});
test('a group keeps the order of the setlist', () => { for (const name of Object.keys(GENRES)) { const at = inGenre(songs, name).map(s => titles.indexOf(s.title)); assert.deepEqual(at, [...at].sort((a, b) => a - b)); assert.equal(at.length, GENRES[name].length); } });
test('all songs lists every song once', () => { assert.deepEqual(inGenre(songs, ''), songs); assert.deepEqual(inGenre(songs, 'Polka'), songs); });
test('the next song stays in the group, and the last one has none', () => {
  const rock = inGenre(songs, 'Rock & Metal'); rock.forEach((s, i) => assert.equal(following(songs, 'Rock & Metal', s), rock[i + 1])); assert.equal(following(songs, '', songs[0]), songs[1]); assert.equal(following(songs, '', songs.at(-1)), undefined);
});
test('a song from outside the group goes on with the whole setlist', () => { const outside = songs.find(s => !GENRES['Rock & Metal'].includes(s.title)); assert.equal(following(songs, 'Rock & Metal', outside), songs[songs.indexOf(outside) + 1]); });
