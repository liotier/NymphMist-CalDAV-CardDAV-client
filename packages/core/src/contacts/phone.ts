// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Telephone numbers compared as people write them (R-DATA-73): without a
// numbering plan, which would be a large table that ages, and by their digits
// alone.

/** The fewest digits that make a number somebody's: an extension or a short code is shared by many. */
export const TELLING_DIGITS = 7;

export interface Dialled {
  /** What is dialled: digits, and the `*` and `#` of service codes. */
  readonly digits: string;
  /** It begins with the country code. */
  readonly international: boolean;
}

/** What a number dials: `+33 (0)1 00 00 00 06`, `0033 1 00 00 00 06` and `tel:+33-1-00-00-00-06` are one. */
export function dialled(number: string): Dialled {
  const text = number.trim().replace(/^tel:/iu, '');
  // "(0)" is said to those who dial within the country, and dialled by nobody from outside.
  const plus = text.startsWith('+');
  const digits = (plus ? text.replace(/\(0\)/u, '') : text).replace(/[^\d*#]/gu, '');
  if (plus) return { digits, international: true };
  return digits.startsWith('00') ? { digits: digits.slice(2), international: true } : { digits, international: false };
}

/** An international number, and a national one that ends likewise once its trunk prefix, 0, is left out. */
function sameSubscriber(abroad: string, national: string): boolean {
  const subscriber = national.startsWith('0') ? national.slice(1) : national;
  return subscriber.length >= TELLING_DIGITS && abroad.endsWith(subscriber) && abroad.length - subscriber.length <= 3;
}

/** Whether two numbers reach the same telephone, as far as their digits tell. */
export function samePhone(a: string, b: string): boolean {
  const [one, other] = [dialled(a), dialled(b)];
  if (one.digits === '' || other.digits === '') return false;
  if (one.international === other.international) return one.digits === other.digits;
  return one.international ? sameSubscriber(one.digits, other.digits) : sameSubscriber(other.digits, one.digits);
}
