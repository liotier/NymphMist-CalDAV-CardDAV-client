// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/** A year that has a 29 February. */
const LEAP_YEAR = 2000;
/** When a contact has its birthday: a day of a month at least, that exists, of someone who is not known to have died. */
export function dayOfBirth({ fields }) {
    const dated = (occasion) => fields.find(({ kind, label }) => kind === 'date' && label.types.includes(occasion))?.date;
    if (fields.some(({ kind, label }) => kind === 'date' && label.types.includes('death')))
        return undefined;
    const { year, month, day } = dated('birthday') ?? {};
    if (month === undefined || day === undefined || month < 1 || month > 12)
        return undefined;
    return day >= 1 && day <= Temporal.PlainYearMonth.from({ year: year ?? LEAP_YEAR, month }).daysInMonth ? { year, month, day } : undefined;
}
/**
 * The birthdays from a day, included, to another, excluded, of the days at
 * which they are celebrated: that of someone born on 29 February falls on
 * the 28th in the years that have no 29th, which keeps it in its month.
 */
export function* celebrations({ year, month, day }, from, to) {
    for (let current = Math.max(from.year, year ?? from.year); current <= to.year; current++) {
        const date = Temporal.PlainDate.from({ year: current, month, day }, { overflow: 'constrain' });
        if (Temporal.PlainDate.compare(date, from) >= 0 && Temporal.PlainDate.compare(date, to) < 0)
            yield { date, age: year === undefined ? undefined : current - year };
    }
}
