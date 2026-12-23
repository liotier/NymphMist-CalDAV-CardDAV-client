// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// NymphMist's part of the M4 manual acceptance (docs/acceptance/m4.md,
// section 3), without its interface: the core Session that the interface
// drives signs in through the stack's /dav/, makes the edits of steps G1 to
// G5 as the "Groups…" dialog and the editor do, or says what NymphMist
// lists after the edits of another client. The way from the dialogs to the
// Session is tested in the browsers (test/e2e/contact-editing.e2e.test.ts).
// What the server holds afterwards is judged by m4.ts, which shares no code
// with NymphMist.
//
// m4.sh runs it in the image of the stack's build stage, which holds the
// core and its test support, in the network namespace of the web server:
// NymphMist refuses plain HTTP but on loopback (R-PROTO-6).
//
// Usage: node nymphmist.ts edit G1|G2|G3|G4|G5 | read D1|D2|D3|T2|C2
// Environment: M4_ORIGIN (http://localhost by default), M4_USER (alice),
// M4_PASSWORD.

import { registerHooks } from 'node:module';

// The core's sources name each other ".js", as compiled; Node.js runs them
// uncompiled, under ".ts".
registerHooks({
  resolve(specifier, context, next) {
    const source = specifier.startsWith('.') && context.parentURL?.endsWith('.ts') === true;
    return next(source ? specifier.replace(/\.js$/u, '.ts') : specifier, context);
  },
});
const { createContact, DavTransport, editOperations, memoryCacheProvider, productId, Session } = await import('../../../packages/core/src/index.js');
const { nodeXmlParser } = await import('../../../packages/core/test/support/node-xml.js');

type Membership = readonly [person: string, group: string, member: boolean];

const MEMBERSHIPS: Readonly<Record<string, readonly Membership[]>> = {
  G1: [
    ['Grace Hopper', 'Team', true],
    ['Alan Turing', 'Friends', true],
    ['Ada Lovelace', 'Team', false],
  ],
  G2: [
    ['Sophie Germain', 'Family', true],
    ['Emmy Noether', 'Neighbours', true],
    ['Émilie du Châtelet', 'Family', false],
  ],
  G3: [
    ['Lise Meitner', 'Lab', true],
    ['Rosalind Franklin', 'Physics', true],
    ['Marie Curie', 'Lab', false],
  ],
  G5: [
    ['Chien-Shiung Wu', 'Physics', true],
    ['Maria Goeppert Mayer', 'Physics', true],
  ],
};

/** The contacts of G5: family name, given name, e-mail address. */
const CREATED = [
  ['Wu', 'Chien-Shiung', 'wu@example.org'],
  ['Goeppert Mayer', 'Maria', 'maria@example.org'],
] as const;

/** What NymphMist lists after another client's edit: each group's contacts, and those of them with a telephone number. */
const LISTED: Readonly<Record<string, readonly { readonly group: string; readonly people: readonly string[]; readonly phones?: readonly string[] }[]>> = {
  D1: [{ group: 'Friends', people: ['Ada Lovelace', 'Alan Turing'] }],
  D2: [{ group: 'Neighbours', people: ['Emmy Noether', 'Émilie du Châtelet'] }],
  D3: [{ group: 'Physics', people: ['Chien-Shiung Wu', 'Maria Goeppert Mayer', 'Marie Curie', 'Rosalind Franklin'], phones: ['Chien-Shiung Wu'] }],
  T2: [
    { group: 'Family', people: ['Sophie Germain'], phones: ['Sophie Germain'] },
    { group: 'Lab', people: ['Lise Meitner'], phones: ['Lise Meitner'] },
  ],
  C2: [{ group: 'Physics', people: ['Chien-Shiung Wu', 'Maria Goeppert Mayer', 'Marie Curie', 'Rosalind Franklin'], phones: ['Maria Goeppert Mayer'] }],
};

const VERSION = '0.0.0';

function connection() {
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  return { base: `${process.env['M4_ORIGIN'] ?? 'http://localhost'}/dav/`, credentials: { username: process.env['M4_USER'] ?? 'alice', password } };
}

/**
 * The contacts of G5, in vCard 4.0 as NymphMist creates them where the
 * server advertises 4.0. Radicale does not, and the Session would create
 * them in 3.0 (R-DATA-10): this calls what the Session calls, with the
 * other version.
 */
async function createInVersion4(): Promise<void> {
  const { base, credentials } = connection();
  const transport = new DavTransport({ base: new URL(base), credentials, fetch, xml: nodeXmlParser });
  const book = new URL(`${encodeURIComponent(credentials.username)}/vcard4-groups/`, base);
  const plain = { label: { types: [], custom: undefined }, preferred: false, origin: undefined };
  for (const [family, given, email] of CREATED) {
    await createContact(
      transport,
      book,
      [
        { property: 'N', parts: [[family], [given], [], [], []], ...plain },
        { property: 'EMAIL', parts: [[email]], ...plain },
      ],
      { now: new Date(), product: productId(VERSION) },
      { version: '4.0', accept: undefined },
    );
    console.log(`NymphMist: ${given} ${family} created in vCard 4.0.`);
  }
}

async function signIn() {
  const { base, credentials } = connection();
  const session = new Session({ base, fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), version: VERSION });
  const state = await session.signIn(credentials);
  if (state.status !== 'signed-in') throw new Error(`NymphMist could not sign in (${state.status}).`);
  await session.refresh();
  /** The contacts the list shows, all or those of a group, as its filter does. */
  const list = (group?: string) => {
    const { contacts } = session;
    const id = group === undefined ? undefined : contacts?.groups('en').find((g) => g.name === group)?.id;
    if (contacts === undefined || (group !== undefined && id === undefined)) return [];
    const listing = contacts.list({ preferences: state.contactPreferences, locale: 'en', ...(id === undefined ? {} : { group: id }) });
    return listing.rows.flatMap((row) => (row.kind === 'contact' ? [row.entry] : []));
  };
  const person = (name: string) => {
    const [found, ...others] = list().filter((entry) => entry.formattedName === name);
    if (found === undefined || others.length > 0) throw new Error(`NymphMist lists ${found === undefined ? 'no contact' : 'several contacts'} named ${name}.`);
    return found.id;
  };
  return { session, list, person };
}

async function edit(step: string): Promise<void> {
  if (step === 'G5') await createInVersion4();
  const { session, person } = await signIn();
  if (step === 'G4') {
    const start = await session.startEdit(person('Grace Hopper'));
    if (start.status !== 'editable') throw new Error(`Grace Hopper cannot be edited (${start.reason}).`);
    const { collection, object, items } = start.editing;
    const changed = items.map((item) => (item.property === 'EMAIL' ? { ...item, parts: [['grace.hopper@example.org']] } : item));
    const outcome = await session.saveContact(collection, { base: object, operations: editOperations(items, changed) });
    if (outcome.status !== 'saved') throw new Error(`Grace Hopper was not saved (${outcome.status}).`);
    console.log("NymphMist: Grace Hopper's e-mail address is now grace.hopper@example.org.");
    return;
  }
  const memberships = MEMBERSHIPS[step];
  if (memberships === undefined) throw new Error(`NymphMist makes no edit in step "${step}"; it does in G1, G2, G3, G4 and G5.`);
  for (const [name, group, member] of memberships) {
    const outcome = await session.setMembership(person(name), group, member);
    if (outcome.status !== 'saved') throw new Error(`${name}: ${group} was not saved (${outcome.status}).`);
    console.log(`NymphMist: ${name} ${member ? 'joins' : 'leaves'} ${group}.`);
  }
}

async function read(step: string): Promise<boolean> {
  const expected = LISTED[step];
  if (expected === undefined) throw new Error(`Nothing for NymphMist to read in step "${step}".`);
  const { list } = await signIn();
  let ok = true;
  for (const { group, people, phones = [] } of expected) {
    const found = list(group);
    const names = found.map((entry) => entry.formattedName ?? '').sort();
    const right = names.join('|') === [...people].sort().join('|') && found.every((entry) => entry.phone !== undefined || !phones.includes(entry.formattedName ?? ''));
    const listed = found.map((entry) => `${entry.formattedName ?? ''}${phones.includes(entry.formattedName ?? '') ? ` (${entry.phone ?? 'no number'})` : ''}`).join(', ');
    ok &&= right;
    console.log(`  ${right ? 'PASS' : 'FAIL'}  NymphMist lists in ${group}: ${listed === '' ? 'nobody' : listed}${right ? '' : ` - expected ${people.join(', ')}${phones.length > 0 ? `, with a number for ${phones.join(' and ')}` : ''}`}`);
  }
  return ok;
}

try {
  const [command, step] = process.argv.slice(2);
  if (command === 'edit' && step !== undefined) await edit(step);
  else if (command === 'read' && step !== undefined) process.exitCode = (await read(step)) ? 0 : 1;
  else throw new Error('Usage: node nymphmist.ts edit G1|G2|G3|G4|G5 | read D1|D2|D3|T2|C2');
} catch (error) {
  const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : '';
  console.error(error instanceof Error ? `NymphMist: ${error.message}${cause}` : String(error));
  process.exitCode = 2;
}
