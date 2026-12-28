// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The people of an event (R-DATA-29): invited, asked otherwise, no longer
// invited, in an event alone, in a series, and beside someone else's changes.

import { describe, expect, it } from 'vitest';
import { readDetails } from '../../src/calendar/details.js';
import { askedAgain, eventOperations, isRescheduled, type EventDraft, type Repeat } from '../../src/calendar/draft.js';
import { newEvent, openDraft, replayEvent, type EventChoice, type EventTarget, type EventWrite } from '../../src/calendar/edit.js';
import { mailAddress, readableAddress, readPerson, sameAddress, type DraftPerson } from '../../src/calendar/people.js';
import { notifiedWith } from '../../src/calendar/scheduling.js';
import { readTime } from '../../src/calendar/values.js';
import { ZoneNames } from '../../src/calendar/zones.js';
import { parseComponent, serialise } from '../../src/model/content-line.js';
import { findComponents } from '../../src/model/edit.js';

const write: EventWrite = {
  names: new ZoneNames(),
  me: ['mailto:me@example.org'],
  organizer: { name: 'Me Myself', address: 'mailto:me@example.org' },
  now: new Date('2027-01-02T03:04:05Z'),
  product: '-//Test//Test//EN',
};

const LISE: DraftPerson = { address: 'mailto:lise@example.org', name: 'Lise Meitner', role: 'REQ-PARTICIPANT', answer: 'NEEDS-ACTION' };
const OTTO: DraftPerson = { address: 'mailto:otto@example.org', name: '', role: 'OPT-PARTICIPANT', answer: 'NEEDS-ACTION' };

function calendar(...events: string[][]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Other//EN', ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}

const TIMES = ['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART:20270105T100000Z', 'DTEND:20270105T113000Z', 'SUMMARY:Lunch'];
const ALONE = calendar(TIMES);
const INVITED = [
  'ORGANIZER;CN=Me:mailto:ME@example.org',
  'ATTENDEE;PARTSTAT=ACCEPTED:mailto:me@example.org',
  'ATTENDEE;CN=Lise Meitner;PARTSTAT=ACCEPTED;X-KEPT=yes;SCHEDULE-STATUS=1.2:MAILTO:Lise@Example.org',
];
const TOGETHER = calendar([...TIMES, ...INVITED]);

const all: EventTarget = { uid: 'one', original: undefined, scope: 'all' };

function draftOf(text: string, target = all, context = write): EventDraft {
  const draft = openDraft(parseComponent(text), target, context);
  if (draft === undefined) throw new Error('Nothing to edit');
  return draft;
}

type People = (people: readonly DraftPerson[]) => readonly DraftPerson[];

/** The unfolded lines about people, in the order of the object. */
const peopleOf = (text: string): string[] => text.replaceAll('\r\n ', '').split('\r\n').filter((line) => /^(?:ORGANIZER|ATTENDEE)/u.test(line));

function edit(text: string, change: People, target = all, context = write): string {
  const draft = draftOf(text, target, context);
  const base = parseComponent(text);
  const result = replayEvent(base, base, { target, operations: eventOperations(draft, { ...draft, people: change(draft.people) }), splitUid: 'two' }, context);
  if (result.status !== 'replayed') throw new Error(result.status);
  expect(result.conflicts).toEqual([]);
  return serialise(result.calendar);
}

const invite = (...added: DraftPerson[]): People => (people) => [...people, ...added];
const changed = (address: string, change: Partial<DraftPerson>): People => (people) => people.map((person) => (sameAddress(person.address, address) ? { ...person, ...change } : person));
const without = (address: string): People => (people) => people.filter((person) => !sameAddress(person.address, address));

describe('addresses', () => {
  it('are read as people type them', () => {
    expect(readPerson(' lise@example.org ')).toEqual({ name: '', address: 'mailto:lise@example.org' });
    expect(readPerson('Lise Meitner <lise@example.org>')).toEqual({ name: 'Lise Meitner', address: 'mailto:lise@example.org' });
    expect(readPerson('"Meitner, Lise" <mailto:lise@example.org>')).toEqual({ name: 'Meitner, Lise', address: 'mailto:lise@example.org' });
  });

  it.each(['', 'Lise', 'lise@', '@example.org', 'lise meitner@example.org', 'a@example.org, b@example.org', 'a@example.org;b@example.org', 'Lise <Meitner>', 'javascript:alert(1)'])('are not made of %j', (text) => {
    expect(readPerson(text)).toBeUndefined();
  });

  it('keep what a URI would read otherwise (RFC 6068 section 2)', () => {
    const address = mailAddress('lise+work?cc=otto@example.org');
    expect(address).toBe('mailto:lise+work%3Fcc%3Dotto@example.org');
    expect(readableAddress(address ?? '')).toBe('lise+work?cc=otto@example.org');
    expect(readableAddress('MAILTO:100%@example.org')).toBe('100%@example.org');
    expect(readableAddress('urn:uuid:1')).toBe('urn:uuid:1');
  });
});

describe('people in a draft', () => {
  it('are those invited besides the user, each once', () => {
    expect(draftOf(ALONE).people).toEqual([]);
    expect(draftOf(calendar([...TIMES, ...INVITED, 'ATTENDEE:mailto:lise@example.org', 'ATTENDEE;ROLE=opt-participant;PARTSTAT=declined:mailto:otto@example.org'])).people).toEqual([
      { ...LISE, address: 'MAILTO:Lise@Example.org', answer: 'ACCEPTED' },
      { ...OTTO, answer: 'DECLINED' },
    ]);
  });
});

describe('inviting (R-DATA-29)', () => {
  it('names the organiser with the first person, and only then', () => {
    const text = edit(ALONE, invite(LISE, OTTO));
    expect(peopleOf(text)).toEqual([
      'ORGANIZER;CN=Me Myself:mailto:me@example.org',
      'ATTENDEE;CN=Lise Meitner;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:lise@example.org',
      'ATTENDEE;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:otto@example.org',
    ]);
    expect(peopleOf(edit(TOGETHER, invite(OTTO)))).toEqual([...INVITED, 'ATTENDEE;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:otto@example.org']);
  });

  it('is refused when nothing says who invites', () => {
    expect(() => edit(ALONE, invite(LISE), all, { ...write, organizer: undefined })).toThrow(RangeError);
  });

  it('writes a name whole, whatever is in it (RFC 6868)', () => {
    const [, attendee] = peopleOf(edit(ALONE, invite({ ...LISE, name: 'Meitner,\nLise; "the" physicist: ^' })));
    expect(attendee).toBe("ATTENDEE;CN=\"Meitner, Lise; ^'the^' physicist: ^^\";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:lise@example.org");
    expect(draftOf(edit(ALONE, invite({ ...LISE, name: 'Meitner,\nLise; "the" physicist: ^' }))).people[0]?.name).toBe('Meitner, Lise; "the" physicist: ^');
  });

  it('is no new revision of the event, which stays when and what it was (R-DATA-9)', () => {
    expect(edit(ALONE, invite(LISE))).not.toContain('SEQUENCE');
  });

  it('puts those of a new event in it, and none of those of the event copied', () => {
    const draft = draftOf(TOGETHER);
    const options = { ...write, uid: 'new', copyOf: { calendar: parseComponent(TOGETHER), target: all } };
    expect(peopleOf(serialise(newEvent({ ...draft, people: [] }, options)))).toEqual([]);
    expect(peopleOf(serialise(newEvent({ ...draft, people: [OTTO] }, options)))).toEqual(['ORGANIZER;CN=Me Myself:mailto:me@example.org', 'ATTENDEE;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:otto@example.org']);
  });
});

describe('those already invited', () => {
  it('are asked otherwise, and their answers noted, on their own line, which keeps the rest', () => {
    expect(peopleOf(edit(TOGETHER, changed(LISE.address, { role: 'OPT-PARTICIPANT' })))[2]).toBe('ATTENDEE;CN=Lise Meitner;PARTSTAT=ACCEPTED;X-KEPT=yes;SCHEDULE-STATUS=1.2;ROLE=OPT-PARTICIPANT:MAILTO:Lise@Example.org');
    expect(peopleOf(edit(TOGETHER, changed(LISE.address, { answer: 'DECLINED' })))[2]).toBe('ATTENDEE;CN=Lise Meitner;PARTSTAT=DECLINED;X-KEPT=yes;SCHEDULE-STATUS=1.2:MAILTO:Lise@Example.org');
  });

  it('are no longer, once removed; the last takes the organiser along', () => {
    expect(peopleOf(edit(TOGETHER, without(LISE.address)))).toEqual(INVITED.slice(0, 2));
    const alone = calendar([...TIMES, 'ORGANIZER:mailto:me@example.org', 'ATTENDEE:mailto:lise@example.org', 'ATTENDEE:mailto:LISE@example.org']);
    expect(peopleOf(edit(alone, without(LISE.address)))).toEqual([]);
  });
});

describe('people in a series (R-DATA-25)', () => {
  const SERIES = [...TIMES, 'RRULE:FREQ=WEEKLY'];
  const moved = ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID:20270112T100000Z', 'DTSTART:20270112T150000Z', 'DTEND:20270112T163000Z', 'SUMMARY:Lunch'];
  const WEEKLY = calendar([...SERIES, ...INVITED], [...moved, ...INVITED.slice(0, 2), 'ATTENDEE;CN=Lise Meitner;PARTSTAT=DECLINED:mailto:lise@example.org']);
  const twelfth: EventTarget = { uid: 'one', original: readTime('20270112T100000Z', undefined)?.wall, scope: 'this' };

  it('invited to all occurrences, or to none any more, are so to those changed on their own', () => {
    const more = peopleOf(edit(WEEKLY, invite(OTTO)));
    expect(more.filter((line) => line.includes('otto'))).toHaveLength(2);
    expect(peopleOf(edit(WEEKLY, without(LISE.address))).filter((line) => /lise/iu.test(line))).toEqual([]);
  });

  it('keep the answer that they gave for one occurrence when another is noted for all', () => {
    const answers = peopleOf(edit(WEEKLY, changed(LISE.address, { answer: 'TENTATIVE' }))).filter((line) => /lise/iu.test(line));
    expect(answers.map((line) => /PARTSTAT=([A-Z]+)/u.exec(line)?.[1])).toEqual(['TENTATIVE', 'DECLINED']);
  });

  it('may be invited to one occurrence only; all then name the organiser, and none once nobody is left (RFC 6638 section 3.1)', () => {
    const plain = calendar(SERIES, moved);
    const eleventh: EventTarget = { ...twelfth, original: readTime('20270119T100000Z', undefined)?.wall };
    const text = edit(plain, invite(LISE), eleventh);
    const organizer = 'ORGANIZER;CN=Me Myself:mailto:me@example.org';
    expect(text.split('END:VEVENT').map(peopleOf)).toEqual([
      [organizer],
      [organizer],
      [organizer, 'ATTENDEE;CN=Lise Meitner;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:lise@example.org'],
      [],
    ]);
    expect(peopleOf(edit(text, without(LISE.address), eleventh))).toEqual([]);
  });

  it('are not looked at by an edit that does not touch them', () => {
    const text = calendar([...SERIES, ...INVITED], moved);
    const draft = draftOf(text);
    const base = parseComponent(text);
    const result = replayEvent(base, base, { target: all, operations: eventOperations(draft, { ...draft, summary: 'Dinner' }), splitUid: 'two' }, write);
    if (result.status !== 'replayed') throw new Error(result.status);
    expect(serialise(result.calendar).split('END:VEVENT').map(peopleOf)).toEqual([INVITED, [], []]);
  });
});

describe('people changed on both sides (R-UX-2 to R-UX-4)', () => {
  function merge(mine: People, theirs: People, choice?: EventChoice) {
    const base = parseComponent(TOGETHER);
    const draft = draftOf(TOGETHER);
    const other = parseComponent(edit(TOGETHER, theirs));
    const operations = eventOperations(draft, { ...draft, people: mine(draft.people) });
    const result = replayEvent(base, other, { target: all, operations, splitUid: 'two' }, write, choice === undefined ? undefined : new Map([[0, choice]]));
    if (result.status !== 'replayed') throw new Error(result.status);
    return { people: peopleOf(serialise(result.calendar)).slice(2), conflicts: result.conflicts };
  }
  const answerOf = (line: string | undefined): string | undefined => /PARTSTAT=([A-Z-]+)/u.exec(line ?? '')?.[1];

  it('are all there when each side invites someone, and once when both invite the same', () => {
    const anna: DraftPerson = { ...LISE, address: 'mailto:anna@example.org', name: 'Anna' };
    expect(merge(invite(OTTO), invite(anna)).people.map((line) => line.split(':mailto:')[1])).toEqual([undefined, 'anna@example.org', 'otto@example.org']);
    expect(merge(invite(OTTO), invite({ ...OTTO, address: 'MAILTO:OTTO@example.org' })).people).toHaveLength(2);
  });

  it('are gone when one side removes them, whatever the other says of them', () => {
    expect(merge(without(LISE.address), changed(LISE.address, { answer: 'DECLINED' })).people).toEqual([]);
    expect(merge(without(LISE.address), without(LISE.address)).people).toEqual([]);
  });

  it('may have their role changed here and their answer there', () => {
    const { people, conflicts } = merge(changed(LISE.address, { role: 'OPT-PARTICIPANT' }), changed(LISE.address, { answer: 'DECLINED' }));
    expect(conflicts).toEqual([]);
    expect(people[0]).toContain('ROLE=OPT-PARTICIPANT');
    expect(answerOf(people[0])).toBe('DECLINED');
  });

  it('are a conflict when both sides say something else of them, or when one says something of those that the other removed', () => {
    const [clash] = merge(changed(LISE.address, { answer: 'TENTATIVE' }), changed(LISE.address, { answer: 'DECLINED' })).conflicts;
    expect(clash).toMatchObject({ field: 'people', base: { answer: 'ACCEPTED' }, mine: { answer: 'TENTATIVE' }, theirs: { answer: 'DECLINED' }, several: false });
    expect(answerOf(merge(changed(LISE.address, { answer: 'TENTATIVE' }), changed(LISE.address, { answer: 'DECLINED' }), 'mine').people[0])).toBe('TENTATIVE');
    expect(answerOf(merge(changed(LISE.address, { answer: 'TENTATIVE' }), changed(LISE.address, { answer: 'DECLINED' }), 'theirs').people[0])).toBe('DECLINED');
    const [removed] = merge(changed(LISE.address, { answer: 'TENTATIVE' }), without(LISE.address)).conflicts;
    expect(removed).toMatchObject({ field: 'people', mine: { answer: 'TENTATIVE' }, theirs: undefined });
    expect(answerOf(merge(changed(LISE.address, { answer: 'TENTATIVE' }), without(LISE.address), 'mine').people[0])).toBe('TENTATIVE');
  });
});

describe('what a server that schedules says of its messages (RFC 6638 section 3.2.9)', () => {
  it.each([
    ['1.2', false],
    ['"1.1"', false],
    ['"3.7;Invalid calendar user"', true],
    ['5.1', true],
  ])('%s: not delivered, %s', (status, unreached) => {
    const event = findComponents(parseComponent(calendar([...TIMES, `ATTENDEE;SCHEDULE-STATUS=${status}:mailto:lise@example.org`])), 'VEVENT')[0];
    expect(event && readDetails(event).attendees).toMatchObject([{ address: 'lise@example.org', unreached }]);
  });
});

describe('those told when a draft is saved (R-PROTO-38)', () => {
  const told = { as: 'organizer', people: [{ name: 'Lise Meitner', address: 'MAILTO:Lise@Example.org' }] } as const;

  it('are those of the event, who learn of their removal too, and those invited since', () => {
    expect(notifiedWith(told, [LISE], [LISE, OTTO])).toEqual({ as: 'organizer', people: [...told.people, { name: 'otto@example.org', address: OTTO.address }] });
    expect(notifiedWith(told, [LISE], [])).toEqual(told);
    expect(notifiedWith(undefined, [], [LISE])).toEqual({ as: 'organizer', people: [{ name: LISE.name, address: LISE.address }] });
    expect(notifiedWith(undefined, [], [])).toBeUndefined();
  });

  it('are the organiser alone when the user is invited', () => {
    const organizer = { as: 'attendee', people: [{ name: 'Lise', address: LISE.address }] } as const;
    expect(notifiedWith(organizer, [], [])).toBe(organizer);
  });
});

describe('answers, which are to a time (R-DATA-29, RFC 6638 section 3.2.8)', () => {
  const hour = (draft: EventDraft, hours: number): EventDraft => ({ ...draft, time: { ...draft.time, start: draft.time.start.add({ hours }), end: draft.time.end.add({ hours }) } });
  const answers = ({ people }: EventDraft): string[] => people.map(({ answer }) => answer);
  const text = calendar([...TIMES, ...INVITED, 'ATTENDEE:mailto:otto@example.org']);

  it('fall in the draft when the event moves, and come back with its time; one noted since stays', () => {
    const base = draftOf(text);
    expect(answers(base)).toEqual(['ACCEPTED', 'NEEDS-ACTION']);
    const moved = askedAgain(base, base, hour(base, 1));
    expect(answers(moved)).toEqual(['NEEDS-ACTION', 'NEEDS-ACTION']);
    expect(answers(askedAgain(base, moved, hour(base, 2)))).toEqual(['ACCEPTED', 'NEEDS-ACTION']);
    const noted = { ...moved, people: moved.people.map((person) => ({ ...person, answer: 'TENTATIVE' })) };
    expect(answers(askedAgain(base, noted, hour(noted, 1)))).toEqual(['TENTATIVE', 'TENTATIVE']);
    expect(answers(askedAgain(base, moved, { ...moved, time: base.time }))).toEqual(['ACCEPTED', 'NEEDS-ACTION']);
  });

  it.each<[string, Repeat, Repeat, boolean]>(
    (() => {
      const pattern = { frequency: 'WEEKLY', interval: 1, weekdays: [1], weekStart: 0, on: 'date', end: { type: 'never' } } as const;
      const ending = (end: Extract<Repeat, { type: 'pattern' }>['pattern']['end']): Repeat => ({ type: 'pattern', pattern: { ...pattern, end } });
      const [june, july] = ['2027-06-30', '2027-07-31'].map((day) => ending({ type: 'until', day: Temporal.PlainDate.from(day) }));
      const none = { type: 'none' } as const;
      const custom = { type: 'custom', text: 'FREQ=HOURLY' } as const;
      if (june === undefined || july === undefined) throw new Error('No dates.');
      return [
        ['an end where there was none', ending({ type: 'never' }), june, false],
        ['an earlier end', july, june, false],
        ['a later end', june, july, true],
        ['no end any more', june, ending({ type: 'never' }), true],
        ['fewer times', ending({ type: 'count', count: 5 }), ending({ type: 'count', count: 3 }), false],
        ['more times', ending({ type: 'count', count: 3 }), ending({ type: 'count', count: 5 }), true],
        ['another kind of end', ending({ type: 'count', count: 3 }), june, true],
        ['another rhythm', ending({ type: 'never' }), { type: 'pattern', pattern: { ...pattern, interval: 2 } }, true],
        ['a repetition where there was none', none, june, true],
        ['no repetition any more', june, none, false],
        ['another rule', custom, june, true],
        ['the same rule', custom, custom, false],
      ];
    })(),
  )('fall for new dates only: %s', (_, before, after, expected) => {
    const base = draftOf(text);
    expect(isRescheduled({ ...base, repeat: before }, { ...base, repeat: after })).toBe(expected);
  });

  const save = (base: string, target: string, change: (draft: EventDraft) => EventDraft, scope = all) => {
    const draft = draftOf(base, scope);
    return replayEvent(parseComponent(base), parseComponent(target), { target: scope, operations: eventOperations(draft, askedAgain(draft, draft, change(draft))), splitUid: 'two' }, write);
  };

  it('are asked for again with an RSVP, but for that of the organiser', () => {
    const result = save(text, text, (draft) => hour(draft, 1));
    if (result.status !== 'replayed') throw new Error(result.status);
    expect(peopleOf(serialise(result.calendar))).toEqual([
      'ORGANIZER;CN=Me:mailto:ME@example.org',
      'ATTENDEE;PARTSTAT=ACCEPTED:mailto:me@example.org',
      'ATTENDEE;CN=Lise Meitner;PARTSTAT=NEEDS-ACTION;X-KEPT=yes;SCHEDULE-STATUS=1.2;RSVP=TRUE:MAILTO:Lise@Example.org',
      'ATTENDEE:mailto:otto@example.org',
    ]);
  });

  it('are asked for again whatever was answered meanwhile: that was for the former time (R-UX-2)', () => {
    const result = save(text, text.replace('CN=Lise Meitner;PARTSTAT=ACCEPTED', 'CN=Lise Meitner;PARTSTAT=DECLINED'), (draft) => hour(draft, 1));
    expect(result.status).toBe('replayed');
    if (result.status !== 'replayed') return;
    expect(result.conflicts).toEqual([]);
    expect(peopleOf(serialise(result.calendar))[2]).toContain('PARTSTAT=NEEDS-ACTION');
  });

  it('stay for the occurrences of a series that keep a time of their own', () => {
    const series = calendar(
      [...TIMES, 'RRULE:FREQ=WEEKLY', ...INVITED],
      ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID:20270112T100000Z', 'DTSTART:20270112T100000Z', 'DTEND:20270112T113000Z', 'SUMMARY:Here', ...INVITED],
      ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID:20270119T100000Z', 'DTSTART:20270119T150000Z', 'DTEND:20270119T163000Z', 'SUMMARY:There', ...INVITED],
    );
    const result = save(series, series, (draft) => hour(draft, 1));
    if (result.status !== 'replayed') throw new Error(result.status);
    const events = findComponents(result.calendar, 'VEVENT').map((event) => readDetails(event));
    expect(events.map(({ summary, attendees }) => [summary, attendees.find(({ name }) => name === 'Lise Meitner')?.participation])).toEqual([
      ['Lunch', 'NEEDS-ACTION'],
      ['Here', 'NEEDS-ACTION'],
      ['There', 'ACCEPTED'],
    ]);
  });
});
