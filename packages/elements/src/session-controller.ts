// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Session, SessionState } from '@nymphmist/core';
import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** An element that is given a session as a property (R-EMB-1). */
export interface SessionHost extends ReactiveControllerHost {
  readonly session: Session | undefined;
}

/**
 * Subscribes its host to the state of its session, and renders the host
 * again at every change (R-ARCH-5). Follows the host when it is given
 * another session, and unsubscribes when the host leaves the document.
 */
export class SessionController implements ReactiveController {
  readonly #host: SessionHost;
  #session: Session | undefined;
  #unsubscribe: (() => void) | undefined;

  constructor(host: SessionHost) {
    this.#host = host;
    host.addController(this);
  }

  /** The state of the host's session, or undefined without a session. */
  get state(): SessionState | undefined {
    return this.#host.session?.state;
  }

  hostConnected(): void {
    this.#follow();
  }

  hostUpdate(): void {
    this.#follow();
  }

  hostDisconnected(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#session = undefined;
  }

  #follow(): void {
    const session = this.#host.session;
    if (session === this.#session) {
      return;
    }
    this.#unsubscribe?.();
    this.#session = session;
    this.#unsubscribe = session?.subscribe(() => {
      this.#host.requestUpdate();
    });
  }
}
