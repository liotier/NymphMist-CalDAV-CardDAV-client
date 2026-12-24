// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reads a file to import, of either kind: what a Web Worker does (R-DATA-46).

import { readCalendarFile } from './calendar-file.js';
import { readContactFile } from './contact-file.js';
import { decodeFile, type DecodedFile } from './decode.js';
import { DEFAULT_IMPORT_LIMITS, ImportError, type ImportFile, type ImportOptions } from './item.js';

export type ReadFile = ImportFile & Pick<DecodedFile, 'encoding'>;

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
  const { text, encoding } = decodeFile(bytes);
  const kind = kindOfFile(text);
  if (kind === undefined) throw new ImportError('nothing', 'The file holds neither a calendar nor a contact');
  return { ...(kind === 'calendar' ? readCalendarFile(text, options) : readContactFile(text, options)), encoding };
}
