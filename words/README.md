# Words for imported songs

```js
import { readWords } from './words/index.js';
const result = readWords(songBytes, { text: optionalLrcOrPlainText });
```

This synchronous reader needs only the browser's standard typed arrays and
`TextDecoder`. Pass an ArrayBuffer or byte view. A nonempty player text wins.
It can be a string, UTF-8 bytes or UTF-16 bytes with a byte-order mark.
Either input can be omitted. Nothing is uploaded or written to disk.

The result is `null` if there is no usable text. Otherwise each entry in
`result.lines` has `{ t, text, words }`. All times are seconds on the song clock.

- `timed: 'no'` means plain lines with `t: null` and `words: []`. The game handles alignment.
- `timed: 'lines'` means each line has a start time and an empty word list.
- `timed: 'words'` means at least one line has `[text, from, to]` cues.
  A cue follows the supplied boundaries, which may mark syllables or phrases.
  Its end is the next stamp, including an explicit empty stamp, or the next
  line start. The last cue with no known end gets half a second.

LRC supports repeated leading timestamps, enhanced angle markers, inline
square markers and global millisecond offsets. Positive offsets advance cues.
Lines without timestamps are ignored if there are timed lyrics. Embedded
plain text and embedded LRC use the same reader.

The reader recognizes ID3v2.2–2.4 SLT/SYLT and ULT/USLT in Latin-1, UTF-16
with byte-order marks, UTF-16BE and UTF-8. MPEG frame-count timestamps require
an audio header after the tag. It skips encrypted or compressed frames.
It also reads FLAC, Ogg Vorbis and Opus LYRICS comments and M4A ©lyr data.
It reads tags only and does no speech recognition.

Limits include 512 KiB per lyric field or 524,288 code units of supplied text,
16 MiB for ID3 and comment scans, 8,192 lines and a 32,768 cue expansion budget.
Run `node --test words/*.test.js` from the repository root.
