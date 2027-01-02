// Read only the supplied view. A song may be one slice of a larger buffer.
export function bytes(input) {
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array();
}

export const MAX_TAG = 16 * 1024 * 1024, MAX_TEXT = 512 * 1024;
export const be = (b, i) => b[i] * 16777216 + b[i+1] * 65536 + b[i+2] * 256 + b[i+3];
export const le = (b, i) => b[i] + b[i+1] * 256 + b[i+2] * 65536 + b[i+3] * 16777216;
export const id = (b, i, length = 4) => String.fromCharCode(...b.subarray(i, i + length));

const utf8 = new TextDecoder('utf-8', { fatal: true });
const utf16le = new TextDecoder('utf-16le', { fatal: true });
const utf16be = new TextDecoder('utf-16be', { fatal: true });

export function decode(b, encoding = 'utf8') {
  if (b.length > MAX_TEXT) return '';
  if (encoding === 'latin1') {
    // Browser TextDecoder maps "latin1" to Windows-1252 instead of ISO-8859-1.
    let out = '';
    for (let i = 0; i < b.length; i += 4096) out += id(b, i, 4096);
    return out;
  }
  if (b[0] === 255 && b[1] === 254) encoding = 'le';
  if (b[0] === 254 && b[1] === 255) encoding = 'be';
  const decoder = encoding === 'le' ? utf16le : encoding === 'be' ? utf16be : utf8;
  try { return decoder.decode(b); } catch { return ''; }
}
