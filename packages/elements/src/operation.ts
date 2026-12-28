// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the contacts and the calendar say of an operation on the server: its
// progress after a while, and how it ended (5.4, 7.4).

import { DavError } from '@nymphmist/core';
import { css, html, nothing, type TemplateResult } from 'lit';
import { controlStyles } from './control-styles.js';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import type { MessageArguments, Messages } from './i18n/messages.js';
import { alerting, alertStyles, telling } from './live-region.js';
import { pageBack, type DialogHost } from './modal-dialogs.js';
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

/** The code of an element that comes later could not be fetched (`defineLater`). */
export const NOT_FETCHED: Notice = { message: 'editor.not-fetched', alert: true };

/** An element that runs operations; both properties are reactive. */
export interface Operating extends DialogHost {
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
 * What a dialog has just asked for starts once the page is back from behind it:
 * the outcome would not be read out if it came sooner (R-UX-14).
 */
export async function operate(host: Operating, task: () => Promise<void>, failed?: (failure: DavError) => Notice | undefined): Promise<void> {
  host.working = 'quiet';
  const timer = setTimeout(() => {
    if (host.working === 'quiet') host.working = 'shown';
  }, PROGRESS_DELAY_MS);
  try {
    await pageBack(host);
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
  ${alertStyles}
  ${controlStyles}
  .notice p {
    margin-block: 0 0.5rem;
  }
  .notice[data-alert] {
    border: 1px solid var(--_error);
    border-inline-start-width: 0.25rem;
    border-radius: var(--_radius);
    padding: 0.5rem 0.75rem 0;
    margin-block-end: 0.5rem;
  }
  .notice .alert {
    border: 0;
    padding: 0;
  }
`;

/** The notice and the progress of the operation, both read out (R-UX-14), and the details of a failure. */
export function noticePanel(t: Messages, { notice, working }: Pick<Operating, 'notice' | 'working'>): TemplateResult {
  const { error, alert = false, advice = true } = notice ?? {};
  const text =
    notice === undefined
      ? undefined
      : html`<p>${t.format(notice.message, notice.args ?? {})}</p>
          ${error === undefined || !advice ? nothing : html`<p>${t.format(diagnose(error).advice)}</p>`}`;
  return html`<div class="notice" ?data-alert=${alert}>
    ${alerting(alert ? text : undefined)}
    ${telling(html`${alert || text === undefined ? nothing : text}${working === 'shown' ? html`<p>${t.format('common.working')}</p>` : nothing}`)}
    ${error === undefined
      ? nothing
      : html`<details>
          <summary>${t.format('common.details')}</summary>
          ${technicalDetail(error, t).map((line) => html`<p>${line}</p>`)}
        </details>`}
  </div>`;
}

/** The choices made so far without those on `conflicts`, which are to be made, or made anew (R-UX-4). */
export function withoutChoicesOn<Choice>(conflicts: readonly { readonly operation: number }[], choices: ReadonlyMap<number, Choice> = new Map()): ReadonlyMap<number, Choice> {
  const open = new Set(conflicts.map(({ operation }) => operation));
  return new Map([...choices].filter(([operation]) => !open.has(operation)));
}
