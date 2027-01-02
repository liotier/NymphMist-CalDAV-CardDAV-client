// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** A name for a file, from that of a calendar, an event or a contact: without what some system refuses in one. */
export function fileNameOf(title: string, extension: '.ics' | '.vcf', fallback: string): string {
  const words = title
    .normalize('NFC')
    .split(/[\p{Cc}\p{Cf}\s/\\:*?"<>|]+/u)
    .filter((word) => word !== '');
  const characters = Array.from(words.join(' ')).slice(0, 80);
  // Points and spaces at either end are hidden on some systems, refused on others.
  const kept = (character: string): boolean => character !== '.' && character !== ' ';
  const name = characters.slice(Math.max(0, characters.findIndex(kept)), characters.findLastIndex(kept) + 1).join('');
  return `${name === '' ? fallback : name}${extension}`;
}
