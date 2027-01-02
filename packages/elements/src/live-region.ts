// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';

/**
 * What the interface says without being asked: that something is under way,
 * was done, or failed (WCAG 2.2, 4.1.3; R-UX-14).
 *
 * The region is always rendered, empty when there is nothing to say, and
 * only its content changes: a region that appears together with its words is
 * not one that a screen reader was listening to. It is said whole at each
 * change, which is why buttons and technical details belong beside it, and
 * nothing around it may have `aria-busy`, which would keep it silent. And
 * it has no role: Orca 46 reads out the changes of a region with
 * `aria-live`, but not those inside a `role="alert"`, and names every empty
 * `role="status"` that the user meets.
 */
export function telling(content: unknown, options: { readonly urgent?: boolean; readonly name?: string } = {}): TemplateResult {
  return html`<div class=${options.name ?? 'said'} aria-live=${options.urgent === true ? 'assertive' : 'polite'} aria-atomic="true">${typeof content === 'string' ? anew(content) : content}</div>`;
}

/**
 * Words in an element that is replaced when they change. While an option of a
 * list has the focus, Orca 46 drops a mere change of text, taking it for noise,
 * and not a new element: the number of contacts selected was never heard.
 * Of two texts that change, it says each, with all that stands around it.
 */
export function anew(text: string, content: unknown = text): unknown {
  return keyed(text, html`<div>${content}</div>`);
}

/**
 * What is to be known about a field, for its `aria-describedby`; in its place,
 * what is wrong with the value, which is said too: the focus is already there,
 * and nothing else would tell.
 */
export function aboutField(id: string, hint: string, problem: string | undefined): TemplateResult {
  return html`<div id=${id}>${problem === undefined ? html`<p class="hint">${hint}</p>` : nothing}${telling(problem === undefined ? nothing : html`<p class="problem">${problem}</p>`, { urgent: true })}</div>`;
}

/** Longer than it takes to draw a month anew, and to tell a screen reader of each of its days. */
const DRAWN_MS = 300;
/** Long enough to be read out; then whoever explores the page does not meet the words twice. */
const READ_MS = 5000;

/**
 * Says what a view or a list now shows, once it is drawn. More than fifty
 * changes at once, as when another month comes, are a flood for Orca 46, which
 * then drops every change of text, that of the title too. It also says once,
 * at the end, what changes at every letter that is typed.
 */
export class SaidOnceDrawn implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  readonly #drawn: () => string | undefined;
  #shown: string | undefined;
  #said = '';
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** `drawn` gives what the host shows once it is drawn, `undefined` while it shows nothing; without it, only `say` speaks. */
  constructor(host: ReactiveControllerHost, drawn: () => string | undefined = () => undefined) {
    this.#host = host;
    this.#drawn = drawn;
    host.addController(this);
  }

  hostUpdated(): void {
    const shown = this.#drawn();
    if (shown === undefined) return;
    // What is shown at first is read with the page.
    if (this.#shown !== undefined && shown !== this.#shown) this.say(shown);
    this.#shown = shown;
  }

  hostDisconnected(): void {
    clearTimeout(this.#timer);
  }

  /** The region, for the template of the host. */
  region(): TemplateResult {
    return telling(this.#said === '' ? nothing : this.#said, { name: 'spoken-only' });
  }

  /** Says what the user is back to, where the focus alone would not tell. */
  say(text: string): void {
    this.#say(text, DRAWN_MS);
  }

  #say(text: string, after: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#said = text;
      this.#host.requestUpdate();
      if (text !== '') this.#say('', READ_MS);
    }, after);
  }
}

/** What needs attention at once, a failure mostly, in a frame; `undefined` when all is well. */
export function alerting(content: unknown): TemplateResult {
  return telling(content === undefined ? nothing : html`<div class="alert">${content}</div>`, { urgent: true, name: 'alerting' });
}

/*
 * A form that requires a field has `role="none"`, and the field
 * `aria-invalid="false"` until its value is refused: Firefox says that both
 * are invalid as long as the field is empty, before the user could fill it.
 */

/** The frame of what `alerting` says. */
export const alertStyles = css`
  .alert {
    border: 1px solid var(--_error, currentColor);
    border-inline-start-width: 0.25rem;
    border-radius: 0.375rem;
    padding: 0.5rem 0.75rem;
    margin-block-end: 0.5rem;
  }
  .alert > :first-child {
    margin-block-start: 0;
  }
  .alert > :last-child {
    margin-block-end: 0;
  }
`;

/** Words for assistive technologies alone, where the eye has something else. */
export const spokenOnlyStyles = css`
  .spoken-only {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
