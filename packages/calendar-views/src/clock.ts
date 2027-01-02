// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController, ReactiveControllerHost } from 'lit';

const MINUTE = 60_000;

/**
 * The time now, on the wall clock of the host's time zone, or of the
 * browser's where the host names none that exists. The host is rendered
 * again when the minute changes, or only when the day does.
 */
export class Clock implements ReactiveController {
  readonly #host: ReactiveControllerHost & { readonly timeZone: string | undefined };
  readonly #every: 'minute' | 'day';
  #timer: ReturnType<typeof setTimeout> | undefined;
  #day: Temporal.PlainDate | undefined;

  constructor(host: ReactiveControllerHost & { readonly timeZone: string | undefined }, every: 'minute' | 'day') {
    this.#host = host;
    this.#every = every;
    host.addController(this);
  }

  get now(): Temporal.PlainDateTime {
    try {
      return Temporal.Now.plainDateTimeISO(this.#host.timeZone);
    } catch {
      return Temporal.Now.plainDateTimeISO();
    }
  }

  get today(): Temporal.PlainDate {
    return this.now.toPlainDate();
  }

  hostConnected(): void {
    this.#day = this.today;
    this.#wait();
  }

  hostDisconnected(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #wait(): void {
    this.#timer = setTimeout(() => {
      const today = this.today;
      if (this.#every === 'minute' || this.#day?.equals(today) !== true) this.#host.requestUpdate();
      this.#day = today;
      this.#wait();
    }, MINUTE - (Date.now() % MINUTE));
  }
}
