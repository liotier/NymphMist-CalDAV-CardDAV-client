// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Whether those invited are free (R-DATA-71): when the form asks the server,
// and what it says of the answer.

import { Formats } from '@nymphmist/calendar-views';
import { type DraftPerson, type PersonBusy, REQUIRED, UNANSWERED } from '@nymphmist/core';
import type { ReactiveControllerHost } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Messages } from '../src/i18n/messages.js';
import { type BusyQuestion, busyPeopleTexts, PeopleBusy } from '../src/people-busy.js';

const seconds = (instant: string): number => Date.parse(instant) / 1000;
const period = (start: string, end: string) => ({ start: seconds(start), end: seconds(end), tentative: false });
const person = (address: string, name = ''): DraftPerson => ({ address: `mailto:${address}`, name, role: REQUIRED, answer: UNANSWERED });
const LISE = person('lise@example.org', 'Lise Meitner');
const OTTO = person('otto@example.org');

describe('what is said of the time of those invited (R-DATA-71)', () => {
  const texts = (answers: readonly PersonBusy[], own?: ReturnType<typeof period>): string[] =>
    busyPeopleTexts(answers, [LISE, OTTO], own, new Messages(), new Formats('en-GB', 'h23'), 'Europe/Paris').map((text) => text.replaceAll(/\p{Bidi_Control}/gu, '').replaceAll(/[\u202F\u00A0\u2009]/gu, ' '));

  it('names those who are busy, with their times where the user is, and those who are free', () => {
    const answers = [
      { address: LISE.address, periods: [period('2027-01-07T08:00:00Z', '2027-01-07T08:30:00Z'), period('2027-01-07T08:45:00Z', '2027-01-07T10:00:00Z')] },
      { address: OTTO.address, periods: [] },
    ];
    expect(texts(answers)).toEqual(['Busy at this time: Lise Meitner (09:00–09:30, 09:45–11:00).', 'Free at this time: otto@example.org.']);
  });

  it('tells three times of one person, and no more', () => {
    const periods = [0, 1, 2, 3].map((n) => period(`2027-01-07T0${String(n)}:00:00Z`, `2027-01-07T0${String(n)}:30:00Z`));
    expect(texts([{ address: LISE.address, periods }])[0]).toMatch(/03:00–03:30, …\)\.$/u);
  });

  it('leaves out the event itself, which keeps busy those invited to it', () => {
    const own = period('2027-01-07T08:00:00Z', '2027-01-07T09:00:00Z');
    expect(texts([{ address: LISE.address, periods: [own] }], own)).toEqual(['Free at this time: Lise Meitner.']);
  });

  it('says nothing of whom the server said nothing', () => {
    expect(texts([])).toEqual([]);
  });
});

describe('the question to the server', () => {
  const FIRST: BusyQuestion = { people: [LISE.address], from: 0, to: 3_600_000 };
  const SECOND: BusyQuestion = { ...FIRST, people: [LISE.address, OTTO.address] };

  /** A form that asks, and what it asked. */
  function form(reply: (question: BusyQuestion) => Promise<readonly PersonBusy[] | undefined>) {
    const asked: BusyQuestion[] = [];
    const signals: AbortSignal[] = [];
    let question: BusyQuestion | undefined;
    const requestUpdate = vi.fn();
    const busy = new PeopleBusy({ requestUpdate, addController: () => undefined } as unknown as ReactiveControllerHost, () => question, (what, signal) => {
      asked.push(what);
      signals.push(signal);
      return reply(what);
    });
    const show = (next: BusyQuestion | undefined): void => {
      question = next;
      busy.hostUpdate();
    };
    return { asked, signals, busy, requestUpdate, show };
  }

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('is sent once the user has stopped changing whom they invite and when, and once only', async () => {
    const { asked, busy, requestUpdate, show } = form((question) => Promise.resolve(question.people.map((address) => ({ address, periods: [] }))));
    show(undefined);
    show(FIRST);
    await vi.advanceTimersByTimeAsync(300);
    show(SECOND);
    await vi.advanceTimersByTimeAsync(300);
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(300);
    expect(asked).toEqual([SECOND]);
    expect(busy.answers).toHaveLength(2);
    expect(requestUpdate).toHaveBeenCalledOnce();
    show({ ...SECOND });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked).toHaveLength(1);
  });

  it('is dropped with its answer when it is no longer the question', async () => {
    let settle: (answers: readonly PersonBusy[]) => void = () => undefined;
    const { busy, signals, show } = form(() => new Promise((resolve) => { settle = resolve; }));
    show(FIRST);
    await vi.advanceTimersByTimeAsync(600);
    show(undefined);
    expect(signals[0]?.aborted).toBe(true);
    settle([{ address: LISE.address, periods: [] }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(busy.answers).toEqual([]);
  });

  it('leaves the form as it is when the server refuses', async () => {
    const { busy, requestUpdate, show } = form(() => Promise.reject(new Error('refused')));
    show(FIRST);
    await vi.advanceTimersByTimeAsync(600);
    expect(busy.answers).toEqual([]);
    expect(requestUpdate).not.toHaveBeenCalled();
  });
});
