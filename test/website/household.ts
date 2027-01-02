// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The month of January 2027 of a household that does not exist, for the
// pictures of the website. The telephone numbers are of the ranges kept for
// fiction (Ofcom: 020 7946 0xxx, ARCEP: 01 99 00 xx xx), the addresses of
// example domains (RFC 2606).

import { escapeText, foldLine, type GeneratedItem } from '../servers/generated.js';
import type { Portrait } from './portraits.js';

const ZONE = 'Europe/Paris';
const TIME_ZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${ZONE}`,
  ...['BEGIN:STANDARD', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'END:STANDARD'],
  ...['BEGIN:DAYLIGHT', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'END:DAYLIGHT'],
  'END:VTIMEZONE',
];
const text = (lines: readonly string[]): string => lines.map((line) => `${foldLine(line)}\r\n`).join('');

interface Entry {
  readonly title: string;
  /** Days of January 2027: one, or the first and the last. */
  readonly days: number | readonly [number, number];
  /** From and until, as `0930`; absent for whole days. */
  readonly hours?: readonly [string, string];
  readonly more?: readonly string[];
}

function event({ title, days, hours, more = [] }: Entry, index: number, calendar: string): GeneratedItem {
  const [first, last] = typeof days === 'number' ? [days, days] : days;
  const day = (n: number) => Temporal.PlainDate.from('2027-01-01').add({ days: n - 1 }).toString().replaceAll('-', '');
  const time =
    hours === undefined
      ? [`DTSTART;VALUE=DATE:${day(first)}`, `DTEND;VALUE=DATE:${day(last + 1)}`]
      : [`DTSTART;TZID=${ZONE}:${day(first)}T${hours[0]}00`, `DTEND;TZID=${ZONE}:${day(last)}T${hours[1]}00`];
  return {
    name: `${calendar}-${String(index)}.ics`,
    text: text([
      ...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//Website//EN', ...TIME_ZONE, 'BEGIN:VEVENT'],
      ...[`UID:${calendar}-${String(index)}@example.org`, 'DTSTAMP:20261220T080000Z', ...time, `SUMMARY:${escapeText(title)}`, ...more],
      ...['END:VEVENT', 'END:VCALENDAR'],
    ]),
  };
}

const invited = (name: string, address: string, answer: string) => `ATTENDEE;CN=${name};PARTSTAT=${answer}:mailto:${address}`;

export const CALENDARS: readonly { readonly name: string; readonly title: string; readonly color: string; readonly entries: readonly Entry[] }[] = [
  {
    name: 'home',
    title: 'Home',
    color: '#2E7D32',
    entries: [
      { title: 'School starts again', days: 4 },
      { title: 'Recycling', days: 6, more: ['RRULE:FREQ=WEEKLY;INTERVAL=2'] },
      { title: 'Dentist', days: 8, hours: ['0845', '0930'], more: ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Dentist', 'TRIGGER:-PT30M', 'END:VALARM'] },
      { title: "Dinner at Rosa's", days: 9, hours: ['1930', '2300'] },
      { title: 'Weekend in the mountains', days: [16, 17] },
      { title: "Parents' evening", days: 19, hours: ['1800', '1930'] },
      { title: 'Train to Lyon', days: 23, hours: ['0904', '1100'] },
      { title: 'Boiler service', days: 27, hours: ['1000', '1200'] },
      { title: 'Film night', days: 29, hours: ['2030', '2300'] },
      { title: 'Grandparents here', days: [30, 31] },
    ],
  },
  {
    name: 'work',
    title: 'Work',
    color: '#1565C0',
    entries: [
      { title: 'Team meeting', days: 4, hours: ['0930', '1015'], more: ['RRULE:FREQ=WEEKLY'] },
      {
        title: 'Garden project: first plans',
        days: 14,
        hours: ['1400', '1530'],
        more: [
          'LOCATION:Town hall\\, room 4',
          'DESCRIPTION:Where the beds go\\, what the school grows\\, and who waters in August.',
          'ORGANIZER;CN=Wanda:mailto:wanda@example.org',
          invited('Kavya Reddy', 'kavya@example.org', 'ACCEPTED'),
          invited('Jonas Weber', 'jonas@example.net', 'TENTATIVE'),
          invited('Mei Tanaka', 'mei@example.org', 'NEEDS-ACTION'),
        ],
      },
      { title: 'Call with Porto', days: 12, hours: ['1100', '1130'] },
      { title: 'Lunch with Ines', days: 13, hours: ['1230', '1345'] },
      { title: 'First aid training', days: 18, hours: ['1330', '1700'] },
      { title: 'Planning for the spring', days: [20, 21] },
      { title: 'Report due', days: 29 },
      { title: 'Budget', days: 15, hours: ['1000', '1130'] },
    ],
  },
  {
    name: 'choir',
    title: 'Choir',
    color: '#8E24AA',
    entries: [
      { title: 'Rehearsal', days: 5, hours: ['2000', '2200'], more: ['RRULE:FREQ=WEEKLY'] },
      { title: 'Winter concert', days: 24, hours: ['1700', '1900'] },
    ],
  },
  {
    name: 'sport',
    title: 'Sport',
    color: '#D84315',
    entries: [
      { title: 'Swimming', days: 7, hours: ['1830', '1930'], more: ['RRULE:FREQ=WEEKLY'] },
      { title: 'Run by the river', days: 10, hours: ['1000', '1100'], more: ['RRULE:FREQ=WEEKLY'] },
    ],
  },
];

interface Person {
  readonly id: string;
  readonly given: string;
  readonly family: string;
  readonly more: readonly string[];
  readonly portrait?: Portrait;
}

const SKIN = { light: '#f3cdb4', medium: '#d9a07a', brown: '#a86f4c', dark: '#6f4530' } as const;
const mail = (address: string, type = 'HOME') => `EMAIL;TYPE=${type}:${address}`;
const phone = (number: string, type = 'CELL') => `TEL;TYPE=${type}:${number}`;

const PEOPLE: Readonly<Record<'friends' | 'office', readonly Person[]>> = {
  friends: [
    {
      id: 'amara',
      given: 'Amara',
      family: 'Okafor',
      more: [phone('+44 20 7946 0101'), mail('amara@example.org'), 'BDAY:1988-01-13'],
      portrait: { skin: SKIN.dark, hair: '#1d1715', shirt: '#f2b632', ground: '#cfe8e4', style: 'curls' },
    },
    { id: 'bruno', given: 'Bruno', family: 'Castelli', more: [phone('+33 1 99 00 12 12'), mail('bruno@example.net')], portrait: { skin: SKIN.medium, hair: '#3b2a20', shirt: '#4b7f52', ground: '#f0e2c8', style: 'short', beard: true } },
    { id: 'elif', given: 'Elif', family: 'Yılmaz', more: [phone('+33 1 99 00 30 41'), mail('elif@example.org')], portrait: { skin: SKIN.medium, hair: '#4a2b1c', shirt: '#b23a5b', ground: '#dfe6f5', style: 'long' } },
    { id: 'farah', given: 'Farah', family: 'Haddad', more: [phone('+33 1 99 00 77 02'), mail('farah@example.org')] },
    { id: 'grace', given: 'Grace', family: 'Lindqvist', more: [phone('+44 20 7946 0144'), mail('grace@example.net')], portrait: { skin: SKIN.light, hair: '#c9c5bd', shirt: '#5b6fb5', ground: '#f6dcd6', style: 'bun', glasses: true } },
    { id: 'hugo', given: 'Hugo', family: 'Marchand', more: ['BDAY:2015-01-22', phone('+33 1 99 00 18 18')], portrait: { skin: SKIN.light, hair: '#b5652b', shirt: '#2f8f9d', ground: '#fbe9a9', style: 'short' } },
    { id: 'liam', given: 'Liam', family: 'Byrne', more: [phone('+44 20 7946 0177'), mail('liam@example.org')] },
    { id: 'noor', given: 'Noor', family: 'Rahimi', more: [phone('+33 1 99 00 54 20'), mail('noor@example.net')], portrait: { skin: SKIN.brown, hair: '#191413', shirt: '#7a5ba6', ground: '#d7ecd2', style: 'bob' } },
    {
      id: 'rosa',
      given: 'Rosa',
      family: 'Delgado',
      more: [
        phone('+33 1 99 00 26 26'),
        phone('+33 1 99 00 26 27', 'HOME'),
        mail('rosa@example.org'),
        'ADR;TYPE=HOME:;;12 Example Street;Exampleton;;00000;',
        'BDAY:1984-06-02',
        'item1.X-ABDATE:2011-09-17',
        'item1.X-ABLABEL:_$!<Anniversary>!$_',
        'NOTE:Keys to the allotment. Sings alto\\, makes the best empanadas.',
        'URL:https://example.org/rosa',
      ],
      portrait: { skin: SKIN.medium, hair: '#2a1a15', shirt: '#d9503f', ground: '#cfe0f3', style: 'bun' },
    },
    { id: 'sven', given: 'Sven', family: 'Larsson', more: [phone('+44 20 7946 0190'), mail('sven@example.net')], portrait: { skin: SKIN.light, hair: '#8a6b4a', shirt: '#33475b', ground: '#e6dcf2', style: 'bald', beard: true, glasses: true } },
    { id: 'tomasz', given: 'Tomasz', family: 'Kowalski', more: [phone('+33 1 99 00 63 63'), mail('tomasz@example.org')] },
  ],
  office: [
    { id: 'ines', given: 'Ines', family: 'Duarte', more: ['ORG:Porto office', phone('+33 1 99 00 81 00', 'WORK'), mail('ines@example.net', 'WORK')], portrait: { skin: SKIN.brown, hair: '#3a2018', shirt: '#e08e45', ground: '#d9eef2', style: 'long', glasses: true } },
    { id: 'jonas', given: 'Jonas', family: 'Weber', more: ['ORG:Town council', phone('+44 20 7946 0155', 'WORK'), mail('jonas@example.net', 'WORK')], portrait: { skin: SKIN.light, hair: '#6b4a2f', shirt: '#3d6b9c', ground: '#eee7d5', style: 'short', glasses: true } },
    { id: 'kavya', given: 'Kavya', family: 'Reddy', more: ['ORG:Town council', 'TITLE:Landscape gardener', phone('+44 20 7946 0162', 'WORK'), mail('kavya@example.org', 'WORK')], portrait: { skin: SKIN.brown, hair: '#171210', shirt: '#1f8a70', ground: '#fde3cf', style: 'long' } },
    { id: 'mei', given: 'Mei', family: 'Tanaka', more: ['ORG:Town council', phone('+33 1 99 00 40 04', 'WORK'), mail('mei@example.org', 'WORK')], portrait: { skin: SKIN.light, hair: '#15120f', shirt: '#c5496b', ground: '#dcefe0', style: 'bob' } },
    // The same person as among the friends.
    { id: 'tomasz-office', given: 'Tomasz', family: 'Kowalski', more: ['ORG:Town council', phone('+33 1 99 00 63 63'), phone('+33 1 99 00 40 40', 'WORK'), mail('tomasz.kowalski@example.net', 'WORK')] },
  ],
};

const GROUPS: readonly { readonly name: string; readonly members: readonly string[] }[] = [
  { name: 'Choir', members: ['amara', 'grace', 'noor', 'rosa', 'sven'] },
  { name: 'Neighbours', members: ['bruno', 'elif', 'farah', 'rosa'] },
];

export const PORTRAITS: readonly Portrait[] = Object.values(PEOPLE).flatMap((people) => people.flatMap(({ portrait }) => portrait ?? []));

/** A line of a photo: nothing to escape, 75 octets a line. */
const photo = (jpeg: string) => `PHOTO;ENCODING=b;TYPE=JPEG:${jpeg}`;

/** The address books, with the photos of `PORTRAITS` once they are developed. */
export function addressBooks(photos: readonly string[]): { readonly name: string; readonly title: string; readonly items: readonly GeneratedItem[] }[] {
  const developed = photos.values();
  const card = ({ id, given, family, more, portrait }: Person): GeneratedItem => ({
    name: `${id}.vcf`,
    text: text([
      ...['BEGIN:VCARD', 'VERSION:3.0', `UID:${id}`, `FN:${given} ${family}`, `N:${family};${given};;;`, ...more],
      ...(portrait === undefined ? [] : [photo(developed.next().value ?? '')]),
      'END:VCARD',
    ]),
  });
  const friends = PEOPLE.friends.map(card);
  const office = PEOPLE.office.map(card);
  const groups = GROUPS.map(({ name, members }) => ({
    name: `${name}.vcf`,
    text: text(['BEGIN:VCARD', 'VERSION:3.0', `UID:group-${name}`, `FN:${name}`, `N:${name};;;;`, 'X-ADDRESSBOOKSERVER-KIND:group', ...members.map((id) => `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:${id}`), 'END:VCARD']),
  }));
  return [
    { name: 'friends', title: 'Friends and family', items: [...friends, ...groups] },
    { name: 'office', title: 'Office', items: office },
  ];
}

/** The events of each calendar, as files. */
export const events = (name: string): GeneratedItem[] => (CALENDARS.find((calendar) => calendar.name === name)?.entries ?? []).map((entry, i) => event(entry, i + 1, name));
