// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { ImportError, type ReadFile } from '@nymphmist/core';
import { checkSize, type ImportReader, readOnPage } from '@nymphmist/elements';
import type { ImportAnswer, ImportRequest } from './import-protocol.js';

/** The name of the Trusted Types policy, listed in the `trusted-types` directive (R-SEC-4). */
export const WORKER_POLICY_NAME = 'nymphmist-worker';

interface TrustedTypesLike {
  createPolicy(name: string, rules: { createScriptURL(input: string): string }): { createScriptURL(input: string): unknown };
}

/** Starts workers from one script, that of the application at `url`. */
export function workerStarter(url: string): () => Worker {
  let script: string | undefined;
  return () => {
    // The policy lets this one address through, and no other. A deployment
    // whose headers do not name it yet refuses it here, not when the
    // application starts.
    script ??= ((globalThis as { trustedTypes?: TrustedTypesLike }).trustedTypes
      ?.createPolicy(WORKER_POLICY_NAME, {
        createScriptURL: (input) => {
          if (input !== url) throw new TypeError(`Not the script of the worker: ${input}`);
          return input;
        },
      })
      .createScriptURL(url) ?? url) as string;
    return new Worker(script, { type: 'module', name: 'nymphmist-import' });
  };
}

/**
 * Reads files in a Web Worker of their own (R-DATA-46), ended with the
 * reading or when it is aborted. Where a worker cannot be started, or its
 * script cannot be had, as in a tab older than the files on the server, the
 * file is read on the page: slower for the user, but read.
 */
export function workerReader(start: () => Worker): ImportReader {
  return async (file, options, signal) => {
    signal.throwIfAborted();
    checkSize(file, options);
    let worker: Worker;
    try {
      worker = start();
    } catch {
      return readOnPage(file, options, signal);
    }
    const { promise, resolve, reject } = Promise.withResolvers<ReadFile>();
    const aborted = (): void => {
      reject(signal.reason as Error);
    };
    signal.addEventListener('abort', aborted);
    worker.addEventListener('message', ({ data }: MessageEvent<ImportAnswer>) => {
      switch (data.status) {
        case 'read':
          resolve(data.file);
          return;
        case 'refused':
          reject(new ImportError(data.kind, data.message));
          return;
        case 'failed':
          reject(new Error(data.message));
      }
    });
    worker.addEventListener('messageerror', () => {
      reject(new Error('The answer of the worker could not be read'));
    });
    worker.addEventListener('error', (event: Event & { readonly message?: string }) => {
      event.preventDefault();
      // A script that fails says how, were it with an empty message; one that could not be had is told by a plain event.
      if (event.message === undefined) resolve(readOnPage(file, options, signal));
      else reject(new Error(event.message === '' ? 'The worker failed' : event.message));
    });
    try {
      worker.postMessage({ file, options } satisfies ImportRequest);
      return await promise;
    } finally {
      worker.terminate();
      signal.removeEventListener('abort', aborted);
    }
  };
}
