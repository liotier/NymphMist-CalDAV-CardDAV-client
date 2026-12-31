// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the contacts and the calendar say of an operation on the server: its
// progress after a while, how it ended (5.4, 7.4), and what takes it back
// (R-UX-8).

import { DavError, type Session, type UndoableChange } from '@nymphmist/core';
import { css, html, nothing, type ReactiveController, type TemplateResult } from 'lit';
import { controlStyles } from './control-styles.js';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import { icon } from './icons.js';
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
  /** The change it reports, when it can be taken back (R-UX-8). */
  readonly undo?: UndoableChange | undefined;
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

type UndoHost = Operating & HTMLElement & { readonly session: Session | undefined };

/** What has an undo of its own, of the text typed in it. */
const TYPED_IN = 'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable]';

/**
 * Takes back the change that the notice reports (R-UX-8): by the button of
 * `noticePanel`, or by Ctrl+Z, Cmd+Z on a Mac, from anywhere in the element
 * but a field or a dialog.
 */
export class UndoController implements ReactiveController {
  readonly #host: UndoHost;
  readonly #ended: (change: UndoableChange, undone: boolean) => void | Promise<void>;

  /** @param ended gives the focus to what the user will want to go on with (R-UX-15); `undone` is true of a part too */
  constructor(host: UndoHost, ended: (change: UndoableChange, undone: boolean) => void | Promise<void>) {
    this.#host = host;
    this.#ended = ended;
    host.addController(this);
  }

  hostConnected(): void {
    this.#host.addEventListener('keydown', this.#keyed);
  }

  hostDisconnected(): void {
    this.#host.removeEventListener('keydown', this.#keyed);
  }

  readonly #keyed = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.shiftKey || event.ctrlKey === event.metaKey || event.key.toLowerCase() !== 'z') return;
    const [target] = event.composedPath();
    if (target instanceof Element && target.closest(`dialog, ${TYPED_IN}`) !== null) return;
    if (this.#host.notice?.undo === undefined) return;
    event.preventDefault();
    void this.run();
  };

  readonly run = async (): Promise<void> => {
    const host = this.#host;
    const { session } = host;
    const undo = host.notice?.undo;
    if (session === undefined || undo === undefined || host.working !== 'no') return;
    let undone = false;
    await operate(
      host,
      async () => {
        const outcome = await session.undo(undo);
        undone = outcome !== 'changed';
        host.notice = outcome === 'undone' ? { message: 'common.undone', alert: false } : { message: `common.undo.${outcome}`, alert: true };
      },
      // Not undone, it can still be.
      (failure) => ({ message: diagnose(failure).message, error: failure, alert: true, undo }),
    );
    await this.#ended(undo, undone);
  };
}

/** The styles of `noticePanel`. */
export const noticeStyles = css`
  ${alertStyles}
  ${controlStyles}
  .notice p {
    margin-block: 0 0.5rem;
  }
  /* Under what it speaks of, which nothing covers; at the foot of the window where that is taller. */
  .notice[data-said] {
    position: sticky;
    inset-block-end: 0;
    z-index: 5;
    margin-block-start: 0.5rem;
    border: 1px solid var(--_edge);
    border-radius: var(--_radius);
    padding: 0.5rem 0.75rem 0;
    background: Canvas;
  }
  .notice[data-alert] {
    border-color: var(--_error);
    border-inline-start-width: 0.25rem;
  }
  .notice .alert {
    border: 0;
    padding: 0;
  }
  /* What takes the change back stands on the first line of the message, which wraps beside it. */
  .notice .outcome {
    display: flex;
    column-gap: 0.25rem;
    align-items: start;
  }
  .notice .outcome:has(.undo) > div {
    padding-block-start: calc((var(--_control) - 1lh) / 2);
  }
  .notice .undo {
    flex: none;
    margin-block-end: 0.5rem;
  }
`;

/** The notice and the progress of the operation, both read out (R-UX-14), what takes it back, and the details of a failure. */
export function noticePanel(t: Messages, { notice, working }: Pick<Operating, 'notice' | 'working'>, undo?: UndoController): TemplateResult {
  const { error, alert = false, advice = true } = notice ?? {};
  const text =
    notice === undefined
      ? undefined
      : html`<p>${t.format(notice.message, notice.args ?? {})}</p>
          ${error === undefined || !advice ? nothing : html`<p>${t.format(diagnose(error).advice)}</p>`}`;
  return html`<div class="notice" ?data-said=${text !== undefined || working === 'shown'} ?data-alert=${alert}>
    <div class="outcome">
      <div>
        ${alerting(alert ? text : undefined)}
        ${telling(html`${alert || text === undefined ? nothing : text}${working === 'shown' ? html`<p>${t.format('common.working')}</p>` : nothing}`)}
      </div>
      ${undo === undefined || notice?.undo === undefined
        ? nothing
        : html`<button type="button" class="undo quiet" aria-keyshortcuts="Control+Z Meta+Z" aria-disabled=${working === 'no' ? 'false' : 'true'} @click=${undo.run}>
            ${icon('undo')}${t.format('common.undo')}
          </button>`}
    </div>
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
