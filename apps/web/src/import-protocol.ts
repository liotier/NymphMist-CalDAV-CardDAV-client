// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the page and the worker of the imports say to each other.

import { ImportError, type ImportOptions, type ReadFile, readImportFile } from '@nymphmist/core';

export interface ImportRequest {
  readonly file: Blob;
  readonly options: ImportOptions;
}

/** An error does not cross as itself: the structured clone knows only the built-in ones. */
export type ImportAnswer =
  | { readonly status: 'read'; readonly file: ReadFile }
  | { readonly status: 'refused'; readonly kind: ImportError['kind']; readonly message: string }
  | { readonly status: 'failed'; readonly message: string };

/** Reads the file, in the worker. */
export async function answerImport({ file, options }: ImportRequest): Promise<ImportAnswer> {
  try {
    return { status: 'read', file: readImportFile(new Uint8Array(await file.arrayBuffer()), options) };
  } catch (error) {
    return error instanceof ImportError ? { status: 'refused', kind: error.kind, message: error.message } : { status: 'failed', message: String(error) };
  }
}
