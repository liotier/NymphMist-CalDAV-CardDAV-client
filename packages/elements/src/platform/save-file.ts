// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** How long the browser may take to begin reading a file it was given, however slow its question to the user. */
const KEPT_MS = 10 * 60_000;

/** Gives the browser a file to save, as a download: it asks where, or puts it in the usual folder, as the user has set it. */
export function saveFile(text: string, name: string, type: 'text/calendar' | 'text/vcard'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, KEPT_MS);
}
