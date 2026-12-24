// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The Web Worker that reads files to import (R-DATA-46): it takes one file,
// answers, and is ended by the page.

import { answerImport, type ImportRequest } from './import-protocol.js';

/** What this script uses of its global scope, whose types and those of a page exclude each other. */
interface WorkerScope {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<ImportRequest>) => void): void;
}
const scope = globalThis as unknown as WorkerScope;

scope.addEventListener('message', (event) => {
  void answerImport(event.data).then((answer) => {
    scope.postMessage(answer);
  });
});
