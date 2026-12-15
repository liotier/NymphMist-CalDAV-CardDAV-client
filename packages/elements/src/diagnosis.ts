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
  readonly explanation: MessageKey;
}

type Topic = 'unauthorized' | 'forbidden' | 'cors' | 'network' | 'timeout' | 'no-service' | 'unexpected' | 'server-error' | 'refused' | 'other';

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
      return error.kind;
    case 'not-found':
    case 'not-supported':
      return 'no-service';
    case 'unexpected-response':
    case 'unexpected-status':
      return 'unexpected';
    default:
      return 'other';
  }
}

/** The diagnosis of a failed sign-in, one per row of the table of 7.4. */
export function diagnose(error: DavError): Diagnosis {
  const topic = topicOf(error);
  return {
    message: `diagnosis.${topic}`,
    advice: `diagnosis.${topic}.advice`,
    // A wrong password needs no explanation for an administrator.
    explanation: topic === 'unauthorized' ? 'diagnosis.unauthorized.advice' : `diagnosis.${topic}.explanation`,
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
