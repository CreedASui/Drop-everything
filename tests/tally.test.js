// The ring of lights next to the board.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lights } from '../src/tally.js';

test('every note lights one of ten, a new multiplier starts a new ring, and the last ring stays full', () => {
  const on = streak => lights({ streak, mult: streak >= 30 ? 4 : streak >= 20 ? 3 : streak >= 10 ? 2 : 1 }); assert.deepEqual([0, 1, 9, 10, 11, 19, 20, 29, 30, 200].map(on), [0, 1, 9, 0, 1, 9, 0, 9, 10, 10]);
});
