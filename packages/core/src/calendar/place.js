// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { civilOf, DAY_SECONDS, dateTimeToWall, dayOf, dayOfWall, daysInMonth, modulo, wallToDateTime, weekdayOf } from './civil.js';
import { askedAgain, eventOperations } from './draft.js';
import { openDraft, replayEvent } from './edit.js';
import { movePattern, ordinalOf } from './pattern.js';
import { readEvents, RecurrenceSet } from './series.js';
import { ObjectZones, UTC } from './zones.js';
const SPLIT_UID = 'placed';
function startOfDay(wall) {
    return dayOfWall(wall) * DAY_SECONDS;
}
/**
 * Where a series that repeats by month or year starts when it follows an
 * occurrence that goes from the third Thursday to the third Friday, or from
 * 15 February to 3 March: the first occurrence goes to the day of the same
 * name in its own month, which is not always as many days away.
 */
function alikeInItsMonth(repeat, start, { before, after }) {
    if (repeat.type !== 'pattern' || (repeat.pattern.frequency !== 'MONTHLY' && repeat.pattern.frequency !== 'YEARLY'))
        return undefined;
    const value = (wall) => ({ type: 'floating', wall, tzid: undefined });
    const { on } = movePattern(repeat.pattern, value(before), value(after));
    const months = ({ year, month }) => year * 12 + month - 1;
    const [first, from, to] = [start, before, after].map((wall) => civilOf(dayOfWall(wall)));
    if (first === undefined || from === undefined || to === undefined)
        return undefined;
    const target = months(first) + months(to) - months(from);
    const [year, month] = [Math.floor(target / 12), modulo(target, 12) + 1];
    const length = daysInMonth(year, month);
    const weekday = weekdayOf(dayOfWall(after));
    let day;
    if (on === 'last-day')
        day = length;
    else if (on === 'date')
        day = to.day;
    else if (on === 'weekday')
        day = 1 + modulo(weekday - weekdayOf(dayOf(year, month, 1)), 7) + 7 * (ordinalOf(to.day) - 1);
    else
        day = length - modulo(weekdayOf(dayOf(year, month, length)) - weekday, 7);
    return day > length ? undefined : dayOf(year, month, day) * DAY_SECONDS + modulo(after, DAY_SECONDS);
}
/** Whether a rule that the editor cannot represent would leave the series behind: only its end follows the start (R-DATA-26). */
function staysBehind(repeat, before, after) {
    if (repeat.type !== 'custom' || !/^(?:RRULE|EXRULE):/mu.test(repeat.text))
        return false;
    const sameDay = before.start.toPlainDate().equals(after.start.toPlainDate());
    return !sameDay || (/BY(?:HOUR|MINUTE|SECOND)=/iu.test(repeat.text) && !before.start.equals(after.start));
}
/**
 * The edits that put an occurrence where the user left it in a view, one for
 * each of the given scopes that can. A whole series moves as its occurrence
 * does, on the wall clock of the event: "every Tuesday at 10:00" dragged to
 * Wednesday at 11:00 becomes "every Wednesday at 11:00" (R-DATA-25). A scope
 * is left out when the series would not follow: its rule is one that only
 * its author can change (R-DATA-26), or the occurrence was already moved on
 * its own, and so is moved on its own again.
 */
export function placeOccurrence(calendar, occurrence, scopes, to, context) {
    const { uid, original } = occurrence;
    const zones = new ObjectZones(context.names, calendar);
    const display = context.names.find(to.timeZone) ?? UTC;
    const displayZone = display.id === 'UTC' ? { type: 'utc' } : { type: 'zoned', tzid: to.timeZone };
    /** The zone that a time of the event is in; none when it is that of the display: floating, or a name that nothing defines (R-DATA-24). */
    const zoneOf = (zone) => (zone.type === 'utc' ? UTC : zone.type === 'zoned' ? zones.find(zone.tzid) : undefined);
    /** An end of the occurrence, before it moves, on the wall clock of the event. */
    const formerly = (end, zone) => {
        const own = occurrence.allDay ? undefined : zoneOf(zone);
        return own === undefined ? dateTimeToWall(occurrence[end]) : own.toWall((end === 'start' ? occurrence.startsAt : occurrence.endsAt) / 1000);
    };
    const shiftOf = (end, zone) => {
        const before = formerly(end, zone);
        const [was, is] = [dateTimeToWall(occurrence[end]), dateTimeToWall(to[end])];
        // Whole days are those of the display, whatever the zone they were dropped from.
        if (to.allDay)
            return { before: startOfDay(before), after: is };
        const own = occurrence.allDay ? undefined : zoneOf(zone);
        return { before, after: was === is ? before : own === undefined ? is : own.toWall(display.toInstant(is)) };
    };
    return scopes.flatMap((scope) => {
        const draft = openDraft(calendar, { uid, original, scope }, context);
        if (draft === undefined)
            return [];
        const { time } = draft;
        const [start, end] = [shiftOf('start', time.startZone), shiftOf('end', time.endZone)];
        if (scope !== 'this' && draft.repeat.type !== 'none' && formerly('start', time.startZone) !== original)
            return [];
        const length = dateTimeToWall(to.end) - dateTimeToWall(to.start);
        const from = dateTimeToWall(time.start);
        /** The time of the event, and where the occurrence is then, on its own wall clock. */
        const placed = (moved) => {
            const at = (wall) => wallToDateTime(wall);
            if (to.allDay) {
                const [first, floating] = [startOfDay(moved), { type: 'floating' }];
                const last = time.allDay ? dateTimeToWall(time.end) + first - from + (end.after - end.before) - (start.after - start.before) : first + length;
                return { time: { allDay: true, start: at(first), end: at(last), startZone: floating, endZone: floating }, expected: start.after };
            }
            if (time.allDay)
                return { time: { allDay: false, start: at(moved), end: at(moved + length), startZone: displayZone, endZone: displayZone }, expected: start.after };
            // The end moves by itself: it may have a zone, and a change of the clocks, of its own.
            const last = dateTimeToWall(time.end) + (moved - from) + (end.after - end.before) - (start.after - start.before);
            return { time: { ...time, start: at(moved), end: at(last) }, expected: start.after };
        };
        const candidates = [from + start.after - start.before, alikeInItsMonth(draft.repeat, from, start)];
        for (const moved of candidates) {
            if (moved === undefined)
                continue;
            const { time: next, expected } = placed(moved);
            const operations = eventOperations(draft, askedAgain(draft, draft, { ...draft, time: next }));
            if (scope === 'this' || draft.repeat.type === 'none')
                return [{ scope, time: next, operations, drops: 0 }];
            if (staysBehind(draft.repeat, time, next))
                return [];
            const drops = dropsLeading(calendar, { uid, original, scope }, operations, expected, context);
            if (drops !== undefined)
                return [{ scope, time: next, operations, drops }];
        }
        return [];
    });
}
/** How many occurrences a series edited so loses; `undefined` when it has none at `expected`, where the user dropped one. */
function dropsLeading(calendar, target, operations, expected, context) {
    let result;
    try {
        result = replayEvent(calendar, calendar, { target, operations, splitUid: SPLIT_UID }, { ...context, now: new Date(0), product: '' });
    }
    catch (error) {
        if (error instanceof RangeError)
            return undefined;
        throw error;
    }
    if (result.status !== 'replayed')
        return undefined;
    const { created } = result;
    const series = readEvents(created ?? result.calendar, context.names).find((item) => item.uid === (created === undefined ? target.uid : SPLIT_UID));
    return series !== undefined && new RecurrenceSet(series).holds(expected) ? result.dropped : undefined;
}
