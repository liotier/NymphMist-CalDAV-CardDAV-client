// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { DavError } from '@nymphmist/core';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';

/**
 * What to tell the user about a failure (7.4, R-SIGN-1): what happened, what
 * can be done, and, behind a disclosure, an explanation for administrators
 * with the technical facts.
 */
export interface Diagnosis {
  readonly message: MessageKey;
  readonly advice: MessageKey;
  /** None where the message and the advice say it all, to an administrator too. */
  readonly explanation: MessageKey | undefined;
}

type Topic =
  | 'unauthorized' | 'forbidden' | 'cors' | 'network' | 'timeout' | 'no-service' | 'unexpected' | 'server-error' | 'refused' | 'moved' | 'policy'
  | 'storage' | 'not-loaded' | 'signed-out' | 'other';

/** Without a default: a kind that is new has to be given its words. */
function topicOf(error: DavError): Topic {
  switch (error.kind) {
    case 'unauthorized':
    case 'forbidden':
    case 'cors':
    case 'network':
    case 'timeout':
    case 'no-service':
    case 'server-error':
    case 'refused':
    case 'moved':
    case 'storage':
    case 'not-loaded':
    case 'signed-out':
      return error.kind;
    case 'not-found':
    case 'not-supported':
      return 'no-service';
    case 'unexpected-response':
    case 'unexpected-status':
      return 'unexpected';
    case 'conflict':
    case 'precondition-failed':
    case 'too-large':
    case 'aborted':
    case 'internal':
      return 'other';
  }
}

/** What a browser knows, or the form, that the core does not. */
export interface Circumstances {
  /** The user named the server (open mode, 7.2): the administrator of this site can do nothing about it. */
  readonly open?: boolean;
  /** The page's policy blocked a request (`connect-src`, 8.3), which the core sees as a network failure. */
  readonly blocked?: boolean;
}

/** The diagnosis of a failure, one per row of the tables of 7.4. */
export function diagnose(error: DavError, { open = false, blocked = false }: Circumstances = {}): Diagnosis {
  const topic = blocked && error.kind === 'network' ? 'policy' : topicOf(error);
  return {
    message: `diagnosis.${topic}`,
    advice: open && (topic === 'cors' || topic === 'network' || topic === 'no-service') ? `diagnosis.${topic}.advice.open` : `diagnosis.${topic}.advice`,
    // A wrong password needs none, nor does a session that has ended.
    explanation: topic === 'unauthorized' || topic === 'signed-out' ? undefined : `diagnosis.${topic}.explanation`,
  };
}

/** The technical facts of an error, one line each, for the details disclosure. */
export function technicalDetail(error: DavError, messages: Messages): string[] {
  const lines: string[] = [];
  if (error.method !== undefined && error.url !== undefined) {
    lines.push(messages.format('detail.request', { method: error.method, url: error.url }));
  }
  if (error.status !== undefined) {
    lines.push(messages.format('detail.status', { status: String(error.status) }));
  }
  if (error.contentType !== undefined && error.contentType !== null) {
    lines.push(messages.format('detail.content-type', { type: error.contentType }));
  }
  lines.push(messages.format('detail.error', { kind: error.kind, message: error.message }));
  return lines;
}
