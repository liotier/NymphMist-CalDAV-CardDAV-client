// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The people of an event (R-DATA-29): who organises it, who is invited, and
 * what the user is to it, by their calendar addresses (RFC 5545 section
 * 3.3.3), which are `mailto:` URIs nearly always.
 */

import { sameName, type Component, type Property } from '../model/content-line.js';
import { findProperties, firstProperty, insertChild, parameterValues, property as newProperty, withParameter } from '../model/edit.js';

export interface CalendarUser {
  /** CN, or the address without its scheme. */
  readonly name: string;
  readonly address: string;
}

/** Someone invited, as an editor shows them. */
export interface DraftPerson {
  /** The calendar address, as written. */
  readonly address: string;
  /** CN; empty when the event has none. */
  readonly name: string;
  /** ROLE, in upper case (RFC 5545 section 3.2.16). */
  readonly role: string;
  /** PARTSTAT, in upper case (section 3.2.12). */
  readonly answer: string;
}

export const REQUIRED = 'REQ-PARTICIPANT';
export const OPTIONAL = 'OPT-PARTICIPANT';
export const UNANSWERED = 'NEEDS-ACTION';

/** An address without the differences that do not count. */
export function addressKey(address: string): string {
  return address.trim().toLowerCase().replace(/\/$/u, '');
}

/** Whether two calendar addresses are those of one person. */
export function sameAddress(a: string, b: string): boolean {
  return addressKey(a) === addressKey(b);
}

/** Whether an address is one that mail reaches. */
export function isMail(address: string): boolean {
  return /^\s*mailto:/iu.test(address);
}

/** What separates the parts of a `mailto:` URI is written `%XX` in an address (RFC 6068 section 2). */
const RESERVED = /[%/?#[\]&;=]/gu;

/** One local part, one domain, and nothing that belongs to a list or to a name. */
const MAIL = /^[^\s@<>()",:;\\[\]\p{C}]+@[^\s@<>()",:;\\[\]\p{C}]+$/u;

/** The calendar address of an e-mail address; `undefined` when it is none. */
export function mailAddress(mail: string): string | undefined {
  const typed = mail.trim();
  if (!MAIL.test(typed)) return undefined;
  return `mailto:${typed.replaceAll(RESERVED, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

/** A calendar address as people read it: the e-mail address of a `mailto:`, else as it is. */
export function readableAddress(address: string): string {
  const written = address.trim();
  if (!isMail(written)) return written;
  const mail = written.slice('mailto:'.length);
  try {
    return decodeURIComponent(mail);
  } catch {
    return mail;
  }
}

/**
 * What tells people apart by their e-mail address (R-DATA-76), as an event
 * or a card writes it: without case nor scheme. `undefined` for what is no
 * such address.
 */
export function mailKey(address: string): string | undefined {
  const key = readableAddress(address).trim().toLowerCase();
  return key.includes('@') ? key : undefined;
}

/** Reads what someone types to name a person: `lise@example.org`, or `Lise Meitner <lise@example.org>` as mail programs write it. */
export function readPerson(text: string): CalendarUser | undefined {
  const typed = text.trim();
  const at = typed.endsWith('>') ? typed.lastIndexOf('<') : -1;
  const address = mailAddress((at === -1 ? typed : typed.slice(at + 1, -1)).trim().replace(/^mailto:/iu, ''));
  const name = at === -1 ? '' : oneLine(typed.slice(0, at)).replace(/^"(.*)"$/u, '$1');
  return address === undefined || /[<>]/u.test(name) ? undefined : { name, address };
}

/** What `readPerson` reads back, on one line. */
export function writePerson({ name, address }: CalendarUser): string {
  const mail = readableAddress(address);
  const cleaned = oneLine(name).replaceAll(/["<>]/gu, '');
  return cleaned === '' || cleaned === mail ? mail : `${cleaned} <${mail}>`;
}

function oneLine(text: string): string {
  return text.replaceAll(/[\p{Cc}\s]+/gu, ' ').trim();
}

function parameterOf(property: Property, name: string): string | undefined {
  const value = parameterValues(property, name)[0]?.trim();
  return value === undefined || value === '' ? undefined : value;
}

/** A person as the messages about them name them. */
export function readUser(property: Property): CalendarUser {
  return { name: parameterOf(property, 'CN') ?? readableAddress(property.value), address: property.value.trim() };
}

/** The ATTENDEE that stands for the user, given their own calendar addresses; its index among the attendees. */
export function ownAttendee(event: Component, me: readonly string[]): number {
  const mine = new Set(me.map(addressKey));
  return findProperties(event, 'ATTENDEE').findIndex((property) => mine.has(addressKey(property.value)));
}

/**
 * What the user is to an event: its organiser, also when nobody is named; an
 * attendee; or neither, where nothing says what the user's calendar
 * addresses are, for instance.
 */
export function roleOf(event: Component, me: readonly string[]): 'organizer' | 'attendee' | 'other' {
  const organizer = firstProperty(event, 'ORGANIZER');
  if (organizer === undefined) return 'organizer';
  if (me.some((address) => sameAddress(address, organizer.value))) return 'organizer';
  return ownAttendee(event, me) === -1 ? 'other' : 'attendee';
}

const NOBODY: ReadonlyMap<string, string> = new Map();

/**
 * Who organises an event or is invited to it, by their e-mail addresses
 * (`mailKey`), each with their answer; that of an organiser who is not
 * invited is empty.
 */
export function readInvolved(event: Component): ReadonlyMap<string, string> {
  const organizer = firstProperty(event, 'ORGANIZER');
  const attendees = findProperties(event, 'ATTENDEE');
  if (organizer === undefined && attendees.length === 0) return NOBODY;
  const involved = new Map<string, string>();
  const add = (property: Property, answer: string): void => {
    const key = mailKey(property.value);
    if (key !== undefined) involved.set(key, answer);
  };
  if (organizer !== undefined) add(organizer, '');
  for (const property of attendees) add(property, parameterOf(property, 'PARTSTAT')?.toUpperCase() ?? UNANSWERED);
  return involved;
}

/** What those invited answered (PARTSTAT, in upper case), the organiser left out, in a form that only `ownAnswer` reads. */
export function readAnswers(event: Component): ReadonlyMap<string, string> {
  const organizer = firstProperty(event, 'ORGANIZER');
  if (organizer === undefined) return NOBODY;
  const answers = new Map(findProperties(event, 'ATTENDEE').map((property) => [addressKey(property.value), parameterOf(property, 'PARTSTAT')?.toUpperCase() ?? UNANSWERED]));
  answers.delete(addressKey(organizer.value));
  return answers;
}

/** The answer of the user to an invitation; `undefined` when they are not invited. */
export function ownAnswer(answers: ReadonlyMap<string, string>, me: readonly string[]): string | undefined {
  if (answers.size === 0) return undefined;
  for (const address of me) {
    const answer = answers.get(addressKey(address));
    if (answer !== undefined) return answer;
  }
  return undefined;
}

/** Those invited besides the user, each once. */
export function readPeople(event: Component, me: readonly string[]): DraftPerson[] {
  const known = new Set(me.map(addressKey));
  return findProperties(event, 'ATTENDEE').flatMap((property) => {
    const key = addressKey(property.value);
    if (known.has(key)) return [];
    known.add(key);
    return [
      {
        address: property.value.trim(),
        name: parameterOf(property, 'CN') ?? '',
        role: parameterOf(property, 'ROLE')?.toUpperCase() ?? REQUIRED,
        answer: parameterOf(property, 'PARTSTAT')?.toUpperCase() ?? UNANSWERED,
      },
    ];
  });
}

/** Records an answer (RFC 5545 section 3.2.12), which settles the RSVP asked for (section 3.2.17); without one, it is asked for again. */
export function withAnswer(attendee: Property, answer: string): Property {
  return withParameter(withParameter(attendee, 'PARTSTAT', [answer]), 'RSVP', answer === UNANSWERED ? ['TRUE'] : undefined);
}

function without(event: Component, name: string, gone: (property: Property) => boolean = () => true): Component {
  return { ...event, children: event.children.filter((child) => child.kind !== 'property' || !sameName(child.name, name) || !gone(child)) };
}

/** Puts a property after the last one of `name`, else after the last property. */
function putAfter(event: Component, added: Property, name: string): Component {
  let at = event.children.findLastIndex((child) => child.kind === 'property' && sameName(child.name, name));
  if (at === -1) at = event.children.findLastIndex((child) => child.kind === 'property');
  return insertChild(event, at + 1, added);
}

/**
 * Names the organiser in every event of a set, such as a series and its
 * changed occurrences, when someone is invited to one of them, and in none
 * when nobody is: a server that schedules takes the set for an invitation
 * only when all name the same (RFC 6638 section 3.1).
 *
 * @returns the events that change, by what they were
 */
export function nameOrganizer(events: readonly Component[]): ReadonlyMap<Component, Component> {
  const people = events.some((event) => firstProperty(event, 'ATTENDEE') !== undefined);
  const organizer = events.map((event) => firstProperty(event, 'ORGANIZER')).find((property) => property !== undefined);
  if (organizer === undefined) return new Map();
  return new Map(
    events.flatMap((event) => {
      const named = firstProperty(event, 'ORGANIZER') !== undefined;
      if (named === people) return [];
      return [[event, people ? putAfter(event, organizer, 'ORGANIZER') : without(event, 'ORGANIZER')] as const];
    }),
  );
}

/**
 * Invites someone (`before` undefined), invites them no longer (`after`
 * undefined), or changes what is said of them, on their ATTENDEE, whose other
 * parameters stay. The first of an event brings its organiser;
 * `nameOrganizer` sees to the rest.
 *
 * @throws RangeError when someone is to be invited and nothing says by whom
 */
export function setPerson(event: Component, before: DraftPerson | undefined, after: DraftPerson | undefined, organizer: CalendarUser | undefined): Component {
  const address = (before ?? after)?.address;
  if (address === undefined) return event;
  const invited = findProperties(event, 'ATTENDEE').find((property) => sameAddress(property.value, address));
  if (after === undefined) {
    return invited === undefined ? event : without(event, 'ATTENDEE', (property) => sameAddress(property.value, address));
  }
  if (invited !== undefined) {
    let changed = invited;
    if (before !== undefined && before.role !== after.role) changed = withParameter(changed, 'ROLE', [after.role]);
    if (before !== undefined && before.answer !== after.answer) changed = withAnswer(changed, after.answer);
    return changed === invited ? event : { ...event, children: event.children.map((child) => (child === invited ? changed : child)) };
  }
  let result = event;
  if (firstProperty(event, 'ORGANIZER') === undefined) {
    if (organizer === undefined) throw new RangeError('Nothing says who invites');
    result = putAfter(event, newProperty('ORGANIZER', organizer.address, { parameters: name(organizer) }), 'ATTENDEE');
  }
  const attendee = newProperty('ATTENDEE', after.address, {
    parameters: [...name(after), { name: 'ROLE', values: [after.role] }, { name: 'PARTSTAT', values: [after.answer] }, ...(after.answer === UNANSWERED ? [{ name: 'RSVP', values: ['TRUE'] }] : [])],
  });
  return putAfter(result, attendee, findProperties(result, 'ATTENDEE').length > 0 ? 'ATTENDEE' : 'ORGANIZER');
}

/** CN, unless it would only repeat the address. */
function name({ name: written, address }: CalendarUser): { readonly name: string; readonly values: readonly string[] }[] {
  // Line breaks in a parameter do not survive every reader, although RFC 6868 has a way to write them.
  const cleaned = oneLine(written);
  return cleaned === '' || cleaned === readableAddress(address) ? [] : [{ name: 'CN', values: [cleaned] }];
}
