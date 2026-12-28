// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reads a file to import, of either kind: what a Web Worker does (R-DATA-46).

import { readCalendarFile } from './calendar-file.js';
import { readContactFile } from './contact-file.js';
import { decodeFile, type DecodedFile } from './decode.js';
import { DEFAULT_IMPORT_LIMITS, ImportError, type ImportFile, type ImportOptions } from './item.js';

export interface ReadFile extends ImportFile, Pick<DecodedFile, 'encoding'> {
  /** When the encoding is a guess (R-DATA-42): some of what was read that way, for the user to judge. */
  readonly samples: readonly string[];
}

/** What is not ASCII. */
const FOREIGN = /[^\0-\x7f]/u;
const SAMPLES = 5;
/** Characters of a sample on either side of the first that the encoding decides. */
const AROUND = 30;

/** Some of the values that another encoding would give otherwise. */
export function samplesOf(text: string): string[] {
  const samples = new Set<string>();
  for (const line of text.split(/[\r\n]+/u)) {
    if (!FOREIGN.test(line)) continue;
    const value = line.slice(line.indexOf(':') + 1).trim();
    const at = value.search(FOREIGN);
    if (at === -1) continue;
    const from = Math.max(0, at - AROUND);
    const to = at + AROUND;
    samples.add(`${from > 0 ? '...' : ''}${value.slice(from, to).trim()}${to < value.length ? '...' : ''}`);
    if (samples.size === SAMPLES) break;
  }
  return [...samples];
}

/** What the file holds, told by its first BEGIN: neither its name nor its media type can be relied on. */
export function kindOfFile(text: string): ImportFile['kind'] | undefined {
  const [, name] = /^[ \t]*BEGIN:[ \t]*(VCALENDAR|VEVENT|VCARD)[ \t]*$/imu.exec(text) ?? [];
  return name === undefined ? undefined : name.toUpperCase() === 'VCARD' ? 'addressbook' : 'calendar';
}

/**
 * Reads the bytes of a file.
 *
 * @throws ImportError when it is over the limits, or holds neither events nor contacts
 */
export function readImportFile(bytes: Uint8Array, options: ImportOptions): ReadFile {
  const { bytes: limit } = options.limits ?? DEFAULT_IMPORT_LIMITS;
  if (bytes.length > limit) throw new ImportError('too-large', `The file is larger than ${String(limit)} bytes`);
  const { text, encoding } = decodeFile(bytes, options.charset);
  const kind = kindOfFile(text);
  if (kind === undefined) throw new ImportError('nothing', 'The file holds neither a calendar nor a contact');
  const samples = encoding === 'windows-1252' ? samplesOf(text) : [];
  return { ...(kind === 'calendar' ? readCalendarFile(text, options) : readContactFile(text, options)), encoding, samples };
}
