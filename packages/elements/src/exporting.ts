// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Exports (R-DATA-50 to R-DATA-52): the file that the session makes is given
// to the browser to save, and the user is told what came of it.

import { type CollectionKind, type ExportedFile, fileNameOf } from '@nymphmist/core';
import type { Notice } from './operation.js';
import { saveFile } from './platform/save-file.js';

/** Saves an export under a name made from `title`; without anything in it, says so instead. */
export function saveExport({ text, items, left }: ExportedFile, kind: CollectionKind, title: string): Notice {
  if (items === 0) return left === 0 ? { message: 'export.empty', args: { name: title }, alert: false } : { message: 'export.unreadable', alert: true };
  const calendar = kind === 'calendar';
  const file = fileNameOf(title, calendar ? '.ics' : '.vcf', calendar ? 'calendar' : 'contacts');
  saveFile(text, file, calendar ? 'text/calendar' : 'text/vcard');
  return left === 0 ? { message: 'export.done', args: { file }, alert: false } : { message: 'export.left', args: { file, count: left }, alert: true };
}
