// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * A browser repeats that a drag is over the page every 350 ms, give or take
 * 200 (HTML standard, "drag-and-drop processing model"). Without news for so
 * many milliseconds, it has gone elsewhere, or was given up.
 */
const SILENCE = 700;

/** What a drag holds: a file, or several, of which none is taken. */
export type DraggedFiles = 'one' | 'several';

/**
 * Takes a file dropped anywhere on the page, where its host can use one.
 * Anywhere else than on a field for files, a browser would leave the page to
 * show it: that never happens here, whether the host can use it or not.
 */
export class FileDropController implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  readonly #usable: () => boolean;
  readonly #dropped: (file: File) => void;
  #dragged: DraggedFiles | undefined;
  #silence: ReturnType<typeof setTimeout> | undefined;
  /** What is dragged comes from the page itself: a picture, for a browser, is a file as well. */
  #own = false;

  constructor(host: ReactiveControllerHost, usable: () => boolean, dropped: (file: File) => void) {
    this.#host = host;
    this.#usable = usable;
    this.#dropped = dropped;
    host.addController(this);
  }

  /** What the user holds over the page, for the host to say what comes of it. */
  get dragged(): DraggedFiles | undefined {
    return this.#dragged;
  }

  hostConnected(): void {
    window.addEventListener('dragstart', this.#started);
    window.addEventListener('dragend', this.#ended);
    window.addEventListener('dragenter', this.#over);
    window.addEventListener('dragover', this.#over);
    window.addEventListener('drop', this.#drop);
  }

  hostDisconnected(): void {
    window.removeEventListener('dragstart', this.#started);
    window.removeEventListener('dragend', this.#ended);
    window.removeEventListener('dragenter', this.#over);
    window.removeEventListener('dragover', this.#over);
    window.removeEventListener('drop', this.#drop);
    this.#show(undefined);
  }

  readonly #started = (): void => {
    this.#own = true;
  };

  readonly #ended = (): void => {
    this.#own = false;
  };

  readonly #over = (event: DragEvent): void => {
    const { dataTransfer } = event;
    if (dataTransfer === null || !this.#isOurs(event)) {
      this.#show(undefined);
      return;
    }
    event.preventDefault();
    const files = [...dataTransfer.items].filter(({ kind }) => kind === 'file').length > 1 ? 'several' : 'one';
    const usable = this.#usable();
    dataTransfer.dropEffect = usable && files === 'one' ? 'copy' : 'none';
    this.#show(usable ? files : undefined);
  };

  readonly #drop = (event: DragEvent): void => {
    this.#show(undefined);
    if (!this.#isOurs(event)) return;
    event.preventDefault();
    const files = event.dataTransfer?.files;
    const file = files?.[0];
    if (file !== undefined && files?.length === 1 && this.#usable()) this.#dropped(file);
  };

  /** Whether files come from elsewhere, and not to a field that takes them. */
  #isOurs(event: DragEvent): boolean {
    const [target] = event.composedPath();
    return !this.#own && event.dataTransfer?.types.includes('Files') === true && !(target instanceof HTMLInputElement && target.type === 'file');
  }

  #show(dragged: DraggedFiles | undefined): void {
    clearTimeout(this.#silence);
    if (dragged !== undefined) {
      this.#silence = setTimeout(() => {
        this.#show(undefined);
      }, SILENCE);
    }
    if (dragged === this.#dragged) return;
    this.#dragged = dragged;
    this.#host.requestUpdate();
  }
}
