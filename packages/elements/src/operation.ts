// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the contacts and the calendar say of an operation on the server: its
// progress after a while, and how it ended (5.4, 7.4).

import { DavError } from '@nymphmist/core';
import { css, html, nothing, type TemplateResult } from 'lit';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import type { MessageArguments, Messages } from './i18n/messages.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';

/** A message about the last action, read out politely, or as an alert with the failure's details. */
export interface Notice {
  readonly message: MessageKey;
  readonly args?: MessageArguments;
  readonly error?: DavError;
  readonly alert: boolean;
  /** False when the message already says what to do about the error. */
  readonly advice?: boolean;
}

/** An element that runs operations; both properties are reactive. */
export interface Operating {
  notice: Notice | undefined;
  /** An operation runs; it is shown once it has lasted (5.4). */
  working: 'no' | 'quiet' | 'shown';
}

export function asDavError(error: unknown): DavError {
  return error instanceof DavError ? error : new DavError('unexpected-response', String(error), { cause: error });
}

/**
 * Runs an operation: the progress shows after a while (5.4), and a failure
 * becomes a notice with its details (7.4); `failed` may name it better.
 */
export async function operate(host: Operating, task: () => Promise<void>, failed?: (failure: DavError) => Notice | undefined): Promise<void> {
  host.working = 'quiet';
  const timer = setTimeout(() => {
    if (host.working === 'quiet') host.working = 'shown';
  }, PROGRESS_DELAY_MS);
  try {
    await task();
  } catch (error) {
    const failure = asDavError(error);
    host.notice = failed?.(failure) ?? { message: diagnose(failure).message, error: failure, alert: true };
  } finally {
    clearTimeout(timer);
    host.working = 'no';
  }
}

/** The styles of `noticePanel`. */
export const noticeStyles = css`
  .notice p {
    margin-block: 0 0.5rem;
  }
  .notice[data-alert] {
    border: 1px solid;
    padding: 0.5rem 0.5rem 0;
    margin-block-end: 0.5rem;
  }
`;

/** The notice, in a live region that is always there, which some screen readers need to read it out. */
export function noticePanel(t: Messages, { notice, working }: Operating): TemplateResult {
  const progress = working === 'shown' ? html`<p role="status">${t.format('common.working')}</p>` : nothing;
  if (notice === undefined) return html`<div class="notice" role="status">${progress}</div>`;
  const { error, alert, advice = true } = notice;
  return html`<div class="notice" role=${alert ? 'alert' : 'status'} ?data-alert=${alert}>
    <p>${t.format(notice.message, notice.args ?? {})}</p>
    ${error === undefined
      ? nothing
      : html`${advice ? html`<p>${t.format(diagnose(error).advice)}</p>` : nothing}
          <details>
            <summary>${t.format('common.details')}</summary>
            ${technicalDetail(error, t).map((line) => html`<p>${line}</p>`)}
          </details>`}
    ${progress}
  </div>`;
}

/** The choices made so far without those on `conflicts`, which are to be made, or made anew (R-UX-4). */
export function withoutChoicesOn<Choice>(conflicts: readonly { readonly operation: number }[], choices: ReadonlyMap<number, Choice> = new Map()): ReadonlyMap<number, Choice> {
  const open = new Set(conflicts.map(({ operation }) => operation));
  return new Map([...choices].filter(([operation]) => !open.has(operation)));
}
