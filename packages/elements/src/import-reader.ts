// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// How a file to import is read (R-DATA-46). The application injects a reader
// that uses a Web Worker: how a worker's script is built and found depends on
// the bundler, which the elements know nothing of.

import { DEFAULT_IMPORT_LIMITS, fileReader, ImportError, type ImportOptions, type ReadFile } from '@nymphmist/core';

/**
 * Reads a file to import.
 *
 * Rejects with an `ImportError` when the file is over the limits or holds
 * nothing to import, and with the signal's reason when it is aborted.
 */
export type ImportReader = (file: Blob, options: ImportOptions, signal: AbortSignal) => Promise<ReadFile>;

/** Refuses a file over the limit before a byte of it is read. */
export function checkSize(file: Blob, { limits = DEFAULT_IMPORT_LIMITS }: ImportOptions): void {
  if (file.size > limits.bytes) throw new ImportError('too-large', `The file is larger than ${String(limits.bytes)} bytes`);
}

/** Reads the file on the page itself, which a large one freezes for a second or more. */
export const readOnPage: ImportReader = async (file, options, signal) => {
  checkSize(file, options);
  const readImportFile = await fileReader();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  return readImportFile(bytes, options);
};
