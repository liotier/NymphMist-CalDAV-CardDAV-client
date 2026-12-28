// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The text of an imported file (R-DATA-42): UTF-8, or UTF-16 announced by
// its byte-order mark; failing both, what whoever gave the file says that it
// is, or else Windows-1252, which gives a character to nearly every byte and
// so can be wrong without anyone noticing: the user is asked.

import { sanitiseInput } from '../model/text.js';

export interface DecodedFile {
  readonly text: string;
  /** `declared`: the one that whoever gave the file named. `windows-1252` is a guess, for the user to confirm. */
  readonly encoding: 'utf-8' | 'utf-16' | 'declared' | 'windows-1252';
}

const CR = 13;
const LF = 10;
const SPACE = 32;
const TAB = 9;

/** Whether a byte continues a UTF-8 character that began before it. */
function continues(byte: number | undefined): boolean {
  return byte !== undefined && byte >= 0x80 && byte < 0xc0;
}

/**
 * Removes the folds that cut a character in two: a producer that counts 75
 * octets without looking puts a line break and a space between the bytes of
 * one character (RFC 5545 section 3.1 warns of it).
 */
function joinCutCharacters(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  let length = 0;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    if (byte === CR || byte === LF) {
      const next = byte === CR && bytes[i + 1] === LF ? i + 2 : i + 1;
      if ((bytes[next] === SPACE || bytes[next] === TAB) && continues(bytes[next + 1])) {
        i = next;
        continue;
      }
    }
    out[length++] = byte;
  }
  return out.subarray(0, length);
}

/** Without the characters that no object may hold, one of which would make every report that carries it unreadable (R-DATA-8). */
function clean(text: string): string {
  // Most files have none, and are large.
  // eslint-disable-next-line no-control-regex -- these are what is looked for
  return text.isWellFormed() && !/[\0-\x08\v\f\x0e-\x1f\x7f\ufffe\uffff]/u.test(text) ? text : sanitiseInput(text);
}

/** What reads a charset; `undefined` for a name that means nothing here (https://encoding.spec.whatwg.org/#names-and-labels). */
function decoderOf(charset: string): TextDecoder | undefined {
  try {
    return new TextDecoder(charset);
  } catch {
    return undefined;
  }
}

/**
 * The text of a file. `charset` is what whoever gives it says of it: often
 * the setting of a whole web server, and less to be believed than bytes that
 * read as UTF-8, which others hardly ever do.
 */
export function decodeFile(bytes: Uint8Array, charset?: string): DecodedFile {
  const [first, second] = bytes;
  if ((first === 0xff && second === 0xfe) || (first === 0xfe && second === 0xff)) {
    return { text: clean(new TextDecoder(first === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes)), encoding: 'utf-16' };
  }
  for (const read of [() => bytes, () => joinCutCharacters(bytes)]) {
    try {
      return { text: clean(new TextDecoder('utf-8', { fatal: true }).decode(read())), encoding: 'utf-8' };
    } catch {
      // Not UTF-8, or not yet.
    }
  }
  const declared = charset === undefined ? undefined : decoderOf(charset);
  // It is not UTF-8, whoever says so.
  if (declared !== undefined && declared.encoding !== 'utf-8') return { text: clean(declared.decode(bytes)), encoding: 'declared' };
  return { text: clean(new TextDecoder('windows-1252').decode(bytes)), encoding: 'windows-1252' };
}
