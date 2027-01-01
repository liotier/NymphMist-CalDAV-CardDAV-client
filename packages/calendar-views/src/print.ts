// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * Whether the page is being printed. What a view folds behind a button for
 * want of room is then drawn in full, since nobody clicks on paper. The
 * browser tells it just before it takes the page
 * (https://html.spec.whatwg.org/#printing), and Firefox does not wait for
 * an update that is only planned: `redraw` has to do it at once.
 */
export class PrintController implements ReactiveController {
  printing = false;
  readonly #host: ReactiveControllerHost;
  readonly #redraw: () => void;

  constructor(host: ReactiveControllerHost, redraw: () => void) {
    this.#host = host;
    this.#redraw = redraw;
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener('beforeprint', this.#told);
    window.addEventListener('afterprint', this.#told);
  }

  hostDisconnected(): void {
    window.removeEventListener('beforeprint', this.#told);
    window.removeEventListener('afterprint', this.#told);
    this.printing = false;
  }

  readonly #told = ({ type }: Event): void => {
    this.printing = type === 'beforeprint';
    this.#host.requestUpdate();
    this.#redraw();
  };
}

/**
 * Runs `measure` while the styles that an element keeps for paper are in
 * force on the screen, so that it can be measured as it will be printed. The
 * browser draws nothing in between, since all of it is one task.
 */
export function asOnPaper<Result>(root: ShadowRoot, measure: () => Result): Result {
  const rules = root.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule instanceof CSSMediaRule && rule.media.mediaText === 'print');
  const set = (media: string): void => {
    for (const rule of rules) (rule as CSSMediaRule).media.mediaText = media;
  };
  set('all');
  try {
    return measure();
  } finally {
    set('print');
  }
}
