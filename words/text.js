import { MAX_TEXT } from './bytes.js';

// Work in milliseconds until the last step. Empty stamps end a word or line
// without adding a word for the singer. No timing is estimated for plain text.
const MAX_LINES = 8192, MAX_WORDS = 32768;
const clean = s => s.replace(/\s+/gu, ' ').trim();
const seconds = ms => Math.max(0, ms) / 1000;

function finish(rows) {
  rows.sort((a, b) => a.ms - b.ms);
  const lines = [];
  let timed = 'lines';
  for (let i = 0; i < rows.length; i++) {
    const { ms, text, parts } = rows[i];
    if (!text) continue;
    const words = [];
    for (let j = 0; j < parts.length; j++) {
      const [word, start] = parts[j];
      if (!word) continue;
      const end = parts[j + 1]?.[1] ?? rows[i + 1]?.ms ?? start + 500;
      if (end > Math.max(start, 0)) words.push([word, seconds(start), seconds(end)]);
    }
    if (words.length) timed = 'words';
    lines.push({ t: seconds(ms), text, words });
  }
  return lines.length ? { timed, lines } : null;
}

// ID3 writers use line breaks at the start, end or in a separate entry.
// A file containing one whole phrase per timestamp is a line-timed file.
export function syncedText(entries) {
  const hasBreaks = entries.some(([s]) => /[\r\n]/.test(s));
  if (!hasBreaks && entries.every(([s]) => !s.trim() || /\s/.test(s.trim()))) {
    return finish(entries.map(([s, ms]) => ({ ms, text: clean(s), parts: [] })));
  }
  const rows = [];
  let parts = [], text = '', previous = '';
  function endLine() {
    if (parts.length) rows.push({ ms: parts[0][1], text: clean(text), parts });
    parts = [];
    text = '';
    previous = '';
  }
  // Preserve syllable joins when the file supplies spaces. Some writers
  // instead supply standalone words with no delimiters.
  const separate = !entries.some(([s]) => /[ \t]/.test(s));
  for (const [s, ms] of entries) {
    const chunks = s.split(/\r\n?|\n/);
    for (let i = 0; i < chunks.length; i++) {
      if (i) {
        if (parts.length && !chunks[i-1] && parts.at(-1)[1] < ms) parts.push(['', ms]);
        endLine();
      }
      const chunk = chunks[i];
      if (!chunk && chunks.length > 1) continue;
      if (separate && /[\p{Script=Latin}\d]$/u.test(previous) && /^[\p{Script=Latin}\d]/u.test(chunk)) text += ' ';
      text += chunk;
      previous = chunk;
      if (chunk.trim() || parts.length) parts.push([clean(chunk), ms]);
      if (rows.length > MAX_LINES || parts.length > MAX_WORDS) return null;
    }
  }
  endLine();
  return finish(rows);
}

// Standard LRC [mm:ss.xx], enhanced <mm:ss.xxx> and inline square stamps.
// A leading hour can be included when seconds have a fractional part.
const stamp = /(\[|<)(?:(\d{1,2}):(?=\d\d:\d\d[.,]))?(\d{1,4}):([0-5]?\d)(?:[.,:](\d{1,3}))?(\]|>)/g;
const metadata = /^\[(?:ar|al|ti|au|by|length|re|tool|ve|la|id|offset):.*\]$/i;
function markers(line) {
  const result = [];
  for (const [tag, open, h = '0', m, s, f = '', close] of line.matchAll(stamp)) {
    if ((open === '[') !== (close === ']')) continue;
    const ms = ((+h * 60 + +m) * 60 + +s) * 1000 + +f.padEnd(3, '0');
    result.push({ tag, open, ms });
  }
  return result;
}

export function parseText(value) {
  if (!value || value.length > MAX_TEXT || /[\x01-\x08\x0b\x0c\x0e-\x1f]/.test(value)) return null;
  let offset = 0, count = 0;
  const rows = [], plain = [];
  for (let line of value.split(/[\r\n\0]+/)) {
    line = line.trim();
    if (!line) continue;
    const shift = line.match(/^\[offset:\s*([+-]?\d{1,9})\s*\]$/i);
    if (shift) offset = +shift[1];
    if (metadata.test(line)) continue;
    const tags = markers(line);
    if (!tags.length || !line.startsWith(tags[0].tag)) {
      if (plain.length >= MAX_LINES) return null;
      plain.push({ t: null, text: line, words: [] });
      continue;
    }
    const starts = [];
    let i = 0;
    while (tags[i]?.open === '[' && line.startsWith(tags[i].tag)) {
      starts.push(tags[i].ms);
      line = line.slice(tags[i++].tag.length).trimStart();
    }
    if (!starts.length) starts.push(tags[0].ms);
    // Bound repeated-line expansion before allocating any extra word lists.
    count += (tags.length - i + 1) * starts.length;
    if (rows.length + starts.length > MAX_LINES || count > MAX_WORDS) return null;
    const parts = [];
    let text = '', start = starts[0], valid = true;
    for (; i < tags.length; i++) {
      const { tag, ms } = tags[i];
      const index = line.indexOf(tag);
      const chunk = line.slice(0, index);
      text += chunk;
      if (chunk.trim()) parts.push([clean(chunk), start]);
      if (ms < start) valid = false;
      start = ms;
      line = line.slice(index + tag.length);
    }
    text = clean(text + line);
    if (valid && (parts.length || start !== starts[0] || tags.at(-1).open === '<')) {
      parts.push([clean(line), start]);
    } else {
      parts.length = 0;
    }
    for (const ms of starts) {
      rows.push({ ms, text, parts: parts.map(([s, t]) => [s, t + ms - starts[0]]) });
    }
  }
  // An LRC offset of +100 advances all cues by 100 milliseconds.
  for (const row of rows) {
    row.ms -= offset;
    for (const part of row.parts) part[1] -= offset;
  }
  return finish(rows) || (plain.length ? { timed: 'no', lines: plain } : null);
}
