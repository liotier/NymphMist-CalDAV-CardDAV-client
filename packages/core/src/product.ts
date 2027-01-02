// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** Semantic version, without build metadata. Linear: no nested quantifiers. */
const VERSION = /^\d+\.\d+\.\d+(?:-[\d.a-z-]+)?$/i;

/**
 * The PRODID written into every object NymphMist serialises (R-DATA-6).
 *
 * @param version - the application version, for example "1.2.0"
 * @throws RangeError if the version is not a semantic version, which would
 *   let arbitrary text into a property value
 */
export function productId(version: string): string {
  if (!VERSION.test(version)) {
    throw new RangeError(`Not a semantic version: ${JSON.stringify(version)}`);
  }
  return `-//NymphMist//NymphMist ${version}//EN`;
}

/** What a write stamps on an object (R-DATA-6, R-DATA-9). */
export interface WriteStamp {
  readonly now: Date;
  /** The PRODID value, from `productId()`. */
  readonly product: string;
}
