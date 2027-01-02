// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the session needs for files and for a merge only. No first screen has
// a use for it: it is fetched apart from the rest (9.4).

import { DavError } from '../dav/errors.js';

async function fetched<T>(part: Promise<T>): Promise<T> {
  try {
    return await part;
  } catch (error) {
    throw new DavError('network', 'A part of the program cannot be fetched', { cause: error });
  }
}

/** Import and export (R-DATA-40 to R-DATA-47, R-DATA-50 to R-DATA-52). */
export const files = () => fetched(import('../io/files.js'));

/** `readImportFile`, for a page that reads a file itself, without a worker. */
export const fileReader = async () => (await files()).readImportFile;

/** The merge of two contacts (R-DATA-74). */
export const merging = () => fetched(import('../contacts/merge.js'));

/** Fetches them, for a host whose first screen is there: they are then at hand, the network or not. */
export async function fetchRest(): Promise<void> {
  await Promise.all([files(), merging()]);
}
