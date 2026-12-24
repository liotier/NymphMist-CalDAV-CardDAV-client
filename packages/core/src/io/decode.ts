// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The text of an imported file (R-DATA-42): UTF-8, or UTF-16 announced by
// its byte-order mark; failing both, Windows-1252, which gives a character
// to nearly every byte and so can be wrong without anyone noticing: the user
// is asked.

import { sanitiseInput } from '../model/text.js';

export interface DecodedFile {
  readonly text: string;
  /** `windows-1252` is a guess, for the user to confirm. */
  readonly encoding: 'utf-8' | 'utf-16' | 'windows-1252';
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

export function decodeFile(bytes: Uint8Array): DecodedFile {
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
  return { text: clean(new TextDecoder('windows-1252').decode(bytes)), encoding: 'windows-1252' };
}
