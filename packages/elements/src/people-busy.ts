// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Whether those invited are free when the event takes place, as far as the
// server knows (R-DATA-71): asked once the user has stopped changing whom
// they invite and when, since each question goes to the server.

import type { Formats } from '@nymphmist/calendar-views';
import { type BusyPeriod, type DraftPerson, type PersonBusy, readableAddress, sameAddress } from '@nymphmist/core';
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { Messages } from './i18n/messages.js';

export interface BusyQuestion {
  readonly people: readonly string[];
  /** Milliseconds since 1970. */
  readonly from: number;
  readonly to: number;
}

type Ask = (question: BusyQuestion, signal: AbortSignal) => Promise<readonly PersonBusy[] | undefined>;

const PAUSE_MS = 500;
/** How many times of one person are told. */
const TIMES_TOLD = 3;

export class PeopleBusy implements ReactiveController {
  /** What the server said of the present question; empty until then. */
  answers: readonly PersonBusy[] = [];

  readonly #host: ReactiveControllerHost;
  readonly #question: () => BusyQuestion | undefined;
  readonly #ask: Ask;
  #key = '';
  #timer: ReturnType<typeof setTimeout> | undefined;
  #asking: AbortController | undefined;

  constructor(host: ReactiveControllerHost, question: () => BusyQuestion | undefined, ask: Ask) {
    this.#host = host;
    this.#question = question;
    this.#ask = ask;
    host.addController(this);
  }

  hostUpdate(): void {
    const question = this.#question();
    const key = question === undefined ? '' : JSON.stringify([question.from, question.to, ...question.people]);
    if (key === this.#key) return;
    this.hostDisconnected();
    this.#key = key;
    if (question !== undefined) this.#timer = setTimeout(() => { void this.#send(question, key); }, PAUSE_MS);
  }

  hostDisconnected(): void {
    clearTimeout(this.#timer);
    this.#asking?.abort();
    this.#key = '';
    this.answers = [];
  }

  async #send(question: BusyQuestion, key: string): Promise<void> {
    const asking = new AbortController();
    this.#asking = asking;
    // What cannot be known is not said: the event can be saved all the same.
    const answers = await this.#ask(question, asking.signal).catch(() => undefined);
    if (this.#key !== key || answers === undefined) return;
    this.answers = answers;
    this.#host.requestUpdate();
  }
}

/**
 * Who is busy then, and who is free; empty when nothing is known. `own` is
 * the time of the event as the server has it: those invited to it are busy
 * with it.
 */
export function busyPeopleTexts(answers: readonly PersonBusy[], people: readonly DraftPerson[], own: BusyPeriod | undefined, t: Messages, formats: Formats, timeZone: string): string[] {
  const wall = (seconds: number) => Temporal.Instant.fromEpochMilliseconds(seconds * 1000).toZonedDateTimeISO(timeZone).toPlainDateTime();
  const [busy, free]: [string[], string[]] = [[], []];
  for (const { address, periods } of answers) {
    const person = people.find((one) => sameAddress(one.address, address));
    if (person === undefined) continue;
    const name = person.name || readableAddress(address);
    const others = periods.filter(({ start, end }) => start !== own?.start || end !== own.end);
    const times = others.slice(0, TIMES_TOLD).map(({ start, end }) => formats.times({ start: wall(start), end: wall(end), allDay: false }));
    if (others.length > TIMES_TOLD) times.push('…');
    if (times.length === 0) free.push(name);
    else busy.push(`${name} (${formats.list(times)})`);
  }
  return [
    ...(busy.length === 0 ? [] : [t.format('event-editor.person.busy', { people: formats.list(busy) })]),
    ...(free.length === 0 ? [] : [t.format('event-editor.person.free', { people: formats.list(free) })]),
  ];
}
