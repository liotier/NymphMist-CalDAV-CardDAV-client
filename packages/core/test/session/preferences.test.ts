// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import {
  changedTexts,
  DEFAULT_PREFERENCES,
  hrefKey,
  preferenceTexts,
  readApplicationPreferences,
  readPreferenceTexts,
  SETTING_NAMES,
  settleTexts,
  type Preferences,
  type PreferenceTexts,
} from '../../src/index.js';

const RADICALE = new URL('https://dav.example.org/dav/alice/');
const BAIKAL = new URL('https://dav.example.org/dav.php/principals/alice/');

const CHOSEN: Preferences = {
  calendar: {
    view: 'week',
    narrowView: 'day',
    weeks: 6,
    timeZone: 'Asia/Tokyo',
    firstDay: 7,
    weekend: [5, 6],
    businessFrom: 9,
    businessTo: 17,
    hourCycle: 'h12',
    background: [hrefKey('https://dav.example.org/dav/alice/holidays/')],
    birthdays: true,
    newEventCalendar: hrefKey('https://dav.example.org/dav/alice/work/'),
  },
  contacts: { nameOrder: 'family-first', sortBy: 'given', groupByCompany: true, distinct: [['7b1c', 'https://dav.example.org/a, b.vcf'], ['a', 'b']] },
  application: { language: 'pt-BR', refreshMinutes: 15, reminders: 'system', address: 'Alice <alice@example.org>', shortcuts: false },
  shown: new Set([hrefKey('https://dav.example.org/dav/alice/work/'), hrefKey('https://dav.example.org/dav/alice/été 2026/')]),
};

describe('Preferences as text (R-PROTO-50)', () => {
  it('writes each setting as a text of its own, documented in docs/development/ns/index.md', () => {
    expect(preferenceTexts(CHOSEN, RADICALE)).toEqual({
      'calendar-view': 'week',
      'calendar-view-narrow': 'day',
      'calendar-weeks': '6',
      'time-zone': 'Asia/Tokyo',
      'first-day': '7',
      weekend: '5 6',
      'business-hours': '9-17',
      'background-calendars': 'holidays/',
      birthdays: 'true',
      'new-event-calendar': 'work/',
      clock: 'h12',
      'contact-name-order': 'family-first',
      'contact-sort-by': 'given',
      'contacts-by-company': 'true',
      'distinct-contacts': '7b1c,https%3A%2F%2Fdav.example.org%2Fa%2C%20b.vcf a,b',
      language: 'pt-BR',
      'refresh-interval': '15',
      reminders: 'system',
      'keyboard-shortcuts': 'false',
      'own-address': 'Alice <alice@example.org>',
      'shown-collections': '%C3%A9t%C3%A9%202026/ work/',
    });
  });

  it('reads them back, on every setting', () => {
    const texts = preferenceTexts(CHOSEN, RADICALE);
    expect(Object.keys(texts)).toEqual(SETTING_NAMES);
    expect(readPreferenceTexts(texts, RADICALE)).toEqual(CHOSEN);
  });

  it('writes nothing for a setting at its default', () => {
    expect(preferenceTexts(DEFAULT_PREFERENCES, RADICALE)).toEqual({});
    expect(readPreferenceTexts({}, RADICALE)).toEqual(DEFAULT_PREFERENCES);
  });

  it('tells an empty list from no choice', () => {
    const texts = preferenceTexts({ ...DEFAULT_PREFERENCES, shown: new Set(), calendar: { ...DEFAULT_PREFERENCES.calendar, weekend: [] } }, RADICALE);
    expect(texts).toEqual({ weekend: 'none', 'shown-collections': 'none' });
    const read = readPreferenceTexts(texts, RADICALE);
    expect(read.shown).toEqual(new Set());
    expect(read.calendar.weekend).toEqual([]);
  });

  it('names collections relative to the principal, so that the choice holds behind another proxy', () => {
    const keys = ['https://dav.example.org/dav.php/calendars/alice/default/', 'https://dav.example.org/dav.php/addressbooks/alice/a:b/', 'https://other.example.org/x/'].map(hrefKey);
    const texts = preferenceTexts({ ...DEFAULT_PREFERENCES, shown: new Set(keys) }, BAIKAL);
    expect(texts['shown-collections']).toBe('../../addressbooks/alice/a:b/ ../../calendars/alice/default/ https://other.example.org/x');
    expect(readPreferenceTexts(texts, BAIKAL).shown).toEqual(new Set(keys));
    const elsewhere = new URL('http://localhost:8080/baikal/principals/alice');
    expect([...(readPreferenceTexts(texts, elsewhere).shown ?? [])]).toContain('http://localhost:8080/baikal/calendars/alice/default');
  });

  it.each([
    ['https://dav.example.org/dav/alice/a:b/', './a:b/'],
    ['https://dav.example.org/dav/alice/', './'],
    ['https://dav.example.org/dav/', '../'],
    ['https://dav.example.org/', '../../'],
    ['https://dav.example.org/dav/bob/shared/', '../bob/shared/'],
  ])('writes %s as %s, and reads it back', (url, text) => {
    const shown = new Set([hrefKey(url)]);
    expect(preferenceTexts({ ...DEFAULT_PREFERENCES, shown }, RADICALE)['shown-collections']).toBe(text);
    expect(readPreferenceTexts({ 'shown-collections': text }, RADICALE).shown).toEqual(shown);
  });

  it.each<[string, PreferenceTexts]>([
    ['a view of a later version', { 'calendar-view': 'year' }],
    ['a number that is none', { 'calendar-weeks': '1e1', 'refresh-interval': '', 'first-day': '-1' }],
    ['a language that is no tag', { language: 'the language of the browser' }],
    ['a zone that nothing knows', { 'time-zone': 'Mars/Olympus' }],
    ['hours in the wrong order', { 'business-hours': '18-8' }],
    ['hours of three parts', { 'business-hours': '8-12-18' }],
    ['days that are none', { weekend: '6 8' }],
    ['an address that is none', { 'own-address': 'Alice' }],
    ['unknown words', { clock: 'sundial', 'contact-name-order': '<b>', 'contact-sort-by': '', 'contacts-by-company': 'yes' }],
  ])('has the default for %s', (_what, texts) => {
    expect(readPreferenceTexts(texts, RADICALE)).toEqual(DEFAULT_PREFERENCES);
  });

  it('leaves out references that cannot be read', () => {
    expect(readPreferenceTexts({ 'shown-collections': 'work/  http://[ ' }, RADICALE).shown).toEqual(new Set([hrefKey('https://dav.example.org/dav/alice/work/')]));
  });

  it.each([[undefined], [null], [{ refreshMinutes: 1.5 }], [{ refreshMinutes: -1 }], [{ refreshMinutes: '5' }], [{ refreshMinutes: 100_000 }]])(
    'refreshes every 2 minutes unless told otherwise: %o (R-PROTO-20)',
    (value) => {
      expect(readApplicationPreferences(value)).toEqual({ language: undefined, refreshMinutes: 2, reminders: 'page', address: undefined, shortcuts: true });
    },
  );
});

describe('Settling the preferences of a browser and of the server (R-PROTO-50)', () => {
  it('takes what another browser changed, and keeps what the server did not get', () => {
    const agreed = { 'calendar-view': 'week', clock: 'h23', 'time-zone': 'Europe/Paris' };
    const here = { 'calendar-view': 'day', clock: 'h23', 'time-zone': 'Europe/Paris' };
    const server = { 'calendar-view': 'month', clock: 'h12', 'refresh-interval': '5' };
    // The view was changed here, the clock and the interval there, where the zone went back to its default.
    expect(settleTexts(here, agreed, server)).toEqual({ 'calendar-view': 'day', clock: 'h12', 'refresh-interval': '5' });
  });

  it('keeps a setting put back to its default here', () => {
    expect(settleTexts({}, { clock: 'h23' }, { clock: 'h23' })).toEqual({});
  });

  it('prefers the server to a browser that never agreed with it, and fills in the rest', () => {
    expect(settleTexts({ clock: 'h23', weekend: '7' }, undefined, { clock: 'h12' })).toEqual({ clock: 'h12', weekend: '7' });
  });

  it('gives a wiped browser what the server has', () => {
    expect(settleTexts({}, undefined, { clock: 'h12', 'shown-collections': 'work/' })).toEqual({ clock: 'h12', 'shown-collections': 'work/' });
  });

  it('lists the changes, a setting back at its default without a text', () => {
    expect([...changedTexts({ clock: 'h23', weekend: '7' }, { clock: 'h12', 'calendar-view': 'day' })]).toEqual([
      ['calendar-view', 'day'],
      ['weekend', undefined],
      ['clock', 'h12'],
    ]);
  });
});
