// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// NymphMist's part in "What the others make of it"
// (docs/development/acceptance/for-the-owner.md): what clients.ts has seeded gets here
// birthdays without a year and events to which people are invited, written by
// the core Session that the interface drives, through the stack's /dav/.
//
// Usage: node nymphmist.ts
// Environment: M4_ORIGIN (http://localhost by default), M4_USER (alice),
// M4_PASSWORD.

import 'temporal-polyfill/full/global';
import { registerHooks } from 'node:module';
import type { DraftItem, DraftPerson } from '../../../packages/core/src/index.js';

// The core's sources name each other ".js", as compiled; Node.js runs them
// uncompiled, under ".ts".
registerHooks({
  resolve(specifier, context, next) {
    const source = specifier.startsWith('.') && context.parentURL?.endsWith('.ts') === true;
    return next(source ? specifier.replace(/\.js$/u, '.ts') : specifier, context);
  },
});
const { editOperations, emptyDraft, hrefKey, memoryCacheProvider, Session } = await import('../../../packages/core/src/index.js');
const { nodeXmlParser } = await import('../../../packages/core/test/support/node-xml.js');

const NAME = 'Other programs';
const ZONE = { type: 'zoned', tzid: 'Europe/Paris' } as const;

/** Lise's answer was noted by hand, as one does where the server tells nobody. */
const GUESTS: readonly DraftPerson[] = [
  { address: 'mailto:lise@example.org', name: 'Lise Meitner', role: 'REQ-PARTICIPANT', answer: 'ACCEPTED' },
  { address: 'mailto:otto@example.org', name: 'Otto Hahn', role: 'OPT-PARTICIPANT', answer: 'NEEDS-ACTION' },
];
/** As the editor writes them, for a contact in vCard 3.0 and for one in 4.0. */
const BIRTHDAYS = [
  ['isaac.vcf', 'Isaac Newton', '--01-04'],
  ['emmy.vcf', 'Emmy Noether', '--0323'],
  ['blaise.vcf', 'Blaise Pascal', '--06-19'],
  ['sofia.vcf', 'Sofia Kovalevskaya', '--0115'],
] as const;
const EVENTS = [
  ['Lunch with Lise', '2027-01-11T12:30', '2027-01-11T14:00'],
  ['Concert with Lise', '2027-01-13T20:00', '2027-01-13T22:00'],
] as const;

try {
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  const session = new Session({ base: `${process.env['M4_ORIGIN'] ?? 'http://localhost'}/dav/`, fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), version: '0.0.0' });
  const state = await session.signIn({ username: process.env['M4_USER'] ?? 'alice', password });
  if (state.status !== 'signed-in') throw new Error(`could not sign in (${state.status}).`);
  await session.refresh();
  const collections = session.state.status === 'signed-in' ? session.state.collections.filter(({ displayName }) => displayName === NAME) : [];
  const [book, calendar] = [collections.find(({ eventCalendar }) => !eventCalendar), collections.find(({ eventCalendar }) => eventCalendar)].map((found) => found && hrefKey(found.url));
  if (book === undefined || calendar === undefined) throw new Error(`finds no address book and calendar named "${NAME}".`);
  // Only what the account shows is synchronised (7.3), and a choice made in a
  // browser (R-PROTO-50) does not hold what another program has created since.
  if (session.state.status === 'signed-in' && session.state.shown !== undefined) await session.setShown([...session.state.shown, book, calendar]);

  for (const [file, name, date] of BIRTHDAYS) {
    const start = await session.startEdit(`${book}/${file}`);
    if (start.status !== 'editable') throw new Error(`cannot edit ${name} (${start.reason}).`);
    const { items, object } = start.editing;
    const birthday: DraftItem = { property: 'BDAY', parts: [[date]], label: { types: [], custom: undefined }, preferred: false, origin: undefined };
    const outcome = await session.saveContact(book, { base: object, operations: editOperations(items, [...items, birthday]) });
    if (outcome.status !== 'saved') throw new Error(`could not save ${name} (${outcome.status}).`);
    console.log(`NymphMist: ${name} has a birthday, without its year.`);
  }

  await session.setApplicationPreferences({ address: 'Alice <alice@example.org>' });
  for (const [summary, from, to] of EVENTS) {
    const time = { allDay: false, start: Temporal.PlainDateTime.from(from), end: Temporal.PlainDateTime.from(to), startZone: ZONE, endZone: ZONE };
    await session.createEvent(calendar, { ...emptyDraft(time), summary, people: GUESTS });
    console.log(`NymphMist: "${summary}" is created; Lise Meitner has accepted, Otto Hahn has not answered.`);
  }
} catch (error) {
  const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : '';
  console.error(error instanceof Error ? `NymphMist: ${error.message}${cause}` : String(error));
  process.exitCode = 2;
}
