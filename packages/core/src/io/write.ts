// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Writes the items of an import one by one (R-DATA-45). A refusal concerns
// the item refused, and the next one is tried; what would refuse them all
// ends the import, and the report says how far it went.

import { asDavError, type DavErrorKind } from '../dav/errors.js';
import { putNew, putOver, type ObjectType, type WriteOptions } from '../dav/objects.js';
import type { DavTransport } from '../dav/transport.js';
import type { ImportStep } from './plan.js';

export interface ImportFailure {
  /** The item of the file. */
  readonly index: number;
  /** `precondition-failed`: somebody changed the object meanwhile, and their version stays. */
  readonly kind: DavErrorKind;
  readonly status: number | undefined;
}

export interface ImportProgress {
  readonly done: number;
  readonly total: number;
}

export interface ImportReport {
  readonly created: number;
  readonly updated: number;
  readonly failures: readonly ImportFailure[];
  /** Items not tried, because the import ended before them. */
  readonly left: number;
  /** Why it ended early: `aborted` when the user cancelled it. */
  readonly ended: DavErrorKind | undefined;
}

/** What the next item would meet as well: the server cannot be reached, or takes nothing more. */
const ENDING_KINDS: ReadonlySet<DavErrorKind> = new Set(['unauthorized', 'aborted', 'network', 'cors', 'timeout', 'refused']);
/** Too many requests, unavailable, and no space left (RFC 4918 section 11.5). */
const ENDING_STATUSES: ReadonlySet<number> = new Set([429, 503, 507]);

export interface ImportWriteOptions extends WriteOptions {
  readonly total: number;
  readonly onProgress?: (progress: ImportProgress) => void;
}

export async function writeImport(transport: DavTransport, collection: string | URL, type: ObjectType, steps: Iterable<ImportStep>, options: ImportWriteOptions): Promise<ImportReport> {
  const { total, onProgress, signal } = options;
  let created = 0;
  let updated = 0;
  const failures: ImportFailure[] = [];
  let ended: DavErrorKind | undefined;
  for (const { index, text, over } of steps) {
    if (signal?.aborted === true) {
      ended = 'aborted';
      break;
    }
    try {
      if (over === undefined) {
        await putNew(transport, collection, type, text, options);
        created++;
      } else {
        await putOver(transport, over, type, text, options);
        updated++;
      }
    } catch (error) {
      const { kind, status } = asDavError(error);
      // A request cut short may have reached the server: the item is counted as not tried, and the synchronisation tells.
      if (kind !== 'aborted') failures.push({ index, kind, status });
      if (ENDING_KINDS.has(kind) || (status !== undefined && ENDING_STATUSES.has(status))) {
        ended = kind;
        break;
      }
    }
    onProgress?.({ done: created + updated + failures.length, total });
  }
  return { created, updated, failures, left: total - created - updated - failures.length, ended };
}
