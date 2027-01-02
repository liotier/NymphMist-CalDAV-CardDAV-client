// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Search over contacts (5.2): every term of the query must occur in the
// contact's text, ignoring case and accents, so that "emilie chatelet"
// finds "Émilie du Châtelet". Telephone numbers are also searchable by
// their digits alone.

/** Text folded for comparison: compatibility decomposition, combining marks removed, lower case. */
export function foldText(text: string): string {
  // Nothing to decompose in ASCII.
  if (/^[\0-\x7F]*$/u.test(text)) return text.toLowerCase();
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function isPhoneCharacter(code: number): boolean {
  // Digits, white space and the visual separators of RFC 3966: + - . ( ) /
  return (code >= 48 && code <= 57) || code === 32 || code === 9 || code === 43 || code === 45 || code === 46 || code === 40 || code === 41 || code === 47;
}

function isPhoneNumber(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (!isPhoneCharacter(text.charCodeAt(i))) return false;
  }
  return true;
}

/**
 * The folded terms of a query, split on white space. A query made only of
 * telephone characters, with at least three digits, is one term: its
 * digits, so that "01 00 00 00 06" is searched as a number.
 */
export function searchTerms(query: string): string[] {
  const digits = phoneDigits(query);
  if (digits.length >= 3 && isPhoneNumber(query)) {
    return [digits];
  }
  return foldText(query)
    .split(/\s+/u)
    .filter((term) => term !== '');
}

/** Whether folded text contains every term. */
export function matchesTerms(folded: string, terms: readonly string[]): boolean {
  return terms.every((term) => folded.includes(term));
}

/** Whether each term begins a word of folded text. */
export function beginsWords(folded: string, terms: readonly string[]): boolean {
  return terms.every((term) => {
    for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + 1)) {
      if (at === 0 || !/[\p{L}\p{N}]/u.test(folded.charAt(at - 1))) return true;
    }
    return false;
  });
}

/** The digits of a telephone number, so that "0600" finds "06 00 00 00 03". */
export function phoneDigits(number: string): string {
  let out = '';
  for (let i = 0; i < number.length; i++) {
    const code = number.charCodeAt(i);
    if (code >= 48 && code <= 57) out += number.charAt(i);
  }
  return out;
}

/**
 * The national form of an international number whose country code is
 * written apart: "+33 1 00 00 00 06" gives "0100000006", what a user of a
 * country with the trunk prefix 0 types. Without a separator after the
 * country code, the number cannot be split without a numbering plan, and
 * `undefined` is returned.
 */
export function nationalDigits(number: string): string | undefined {
  const text = number.trim();
  if (!text.startsWith('+')) return undefined;
  let end = 1;
  while (end < text.length && text.charCodeAt(end) >= 48 && text.charCodeAt(end) <= 57) end++;
  const country = end - 1;
  if (country < 1 || country > 3 || end === text.length) return undefined;
  const rest = phoneDigits(text.slice(end));
  return rest === '' ? undefined : `0${rest}`;
}
