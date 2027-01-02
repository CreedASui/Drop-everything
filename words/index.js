import { bytes, decode, id } from './bytes.js';
import { readID3 } from './id3.js';
import { readFLAC, readM4A, readOgg } from './containers.js';
import { parseText } from './text.js';

// An explicit player-supplied text overrides embedded lyrics. Times are in
// seconds on the song clock, with null for lines awaiting alignment.
export function readWords(input, options) {
  const text = options?.text;
  if (text != null) {
    const result = parseText(typeof text === 'string' ? text : decode(bytes(text)));
    if (result) return result;
  }
  const b = bytes(input);
  if (id(b, 0, 3) === 'ID3') return readID3(b);
  switch (id(b, 0)) {
    case 'fLaC': return readFLAC(b);
    case 'OggS': return readOgg(b);
    default: return readM4A(b);
  }
}
