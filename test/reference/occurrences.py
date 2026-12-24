# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
"""The occurrences of every recurring fixture, by an independent implementation (9.3).

Usage: python -I occurrences.py FIXTURES

FIXTURES is test/fixtures/. Writes, on standard output, a JSON object: for
each .ics file with events, the window and, for each UID, the start and end
of its occurrences in it. Instants are in UTC; floating times have no zone;
dates are dates. The result is committed as recurrence/expected.json.

It also gives the first occurrences of rules drawn at random from a fixed
seed, by python-dateutil. A rule whose DTSTART it does not match is left
out, since RFC 5545 leaves its occurrences undefined; so are weeks 52 and
53, which dateutil gets wrong at the turn of the year (2039-01-01 is in week
52 of 2038).
"""

import itertools
import json
import random
import sys
import zoneinfo
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import icalendar
import recurring_ical_events
from dateutil.rrule import rrulestr

# Fixtures the reference cannot expand: RSCALE and SKIP (RFC 7529).
LEFT_OUT = {'corpus/recurrence-edge-cases.ics'}
WINDOWS = {'recurrence/rfc5545-examples.ics': (date(1996, 1, 1), date(2008, 1, 1))}
WINDOW = (date(2026, 1, 1), date(2032, 1, 1))
RANDOM_RULES = 600
OCCURRENCES_OF_A_RULE = 12
DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']


def written(value):
    if not isinstance(value, datetime):
        return value.isoformat()
    if value.tzinfo is None:
        return value.strftime('%Y-%m-%dT%H:%M:%S')
    return value.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def occurrences(path, window):
    calendar = icalendar.Calendar.from_ical(path.read_bytes())
    zones = calendar.walk('VTIMEZONE')
    events = {}
    for event in calendar.walk('VEVENT'):
        events.setdefault(str(event['UID']), []).append(event)
    result = {}
    for uid, versions in events.items():
        alone = icalendar.Calendar()
        for component in [*zones, *versions]:
            alone.add_component(component)
        # Those that recur every few minutes are followed for three days.
        start, end = window if not uid.startswith('short-') else (window[0], date(1997, 9, 5))
        found = recurring_ical_events.of(alone).between(datetime(start.year, start.month, start.day), datetime(end.year, end.month, end.day))
        result[uid] = sorted([written(item['DTSTART'].dt), written(item.end)] for item in found)
    return result


def random_rule(rng):
    frequency = rng.choice(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'])
    parts = [f'FREQ={frequency}']
    months = []

    def some(values, count):
        return ','.join(str(value) for value in sorted(rng.sample(values, count)))

    if rng.random() < 0.4:
        parts.append(f'INTERVAL={rng.choice([2, 3, 4, 5])}')
    if rng.random() < 0.3:
        months = [f'BYMONTH={some(range(1, 13), rng.randint(1, 3))}']
    shape = rng.random()
    if frequency == 'DAILY':
        if shape < 0.35:
            parts.append(f'BYDAY={",".join(rng.sample(DAYS, rng.randint(1, 4)))}')
        elif shape < 0.55:
            parts.append(f'BYMONTHDAY={some(range(1, 29), 2)}')
        elif shape < 0.75:
            parts.append(f'BYHOUR={some(range(24), 2)}')
    elif frequency == 'WEEKLY':
        if shape < 0.8:
            parts.append(f'BYDAY={",".join(rng.sample(DAYS, rng.randint(1, 4)))}')
        if rng.random() < 0.3:
            parts.append(f'WKST={rng.choice(["SU", "MO", "SA"])}')
    elif frequency == 'MONTHLY':
        if shape < 0.35:
            parts.append(f'BYMONTHDAY={some([1, 2, 15, 28, 29, 30, 31, -1, -2, -10], rng.randint(1, 3))}')
        elif shape < 0.7:
            parts.append('BYDAY=' + ','.join(rng.choice(['1', '2', '3', '4', '5', '-1', '-2']) + day for day in rng.sample(DAYS, rng.randint(1, 2))))
        elif shape < 0.85:
            parts.append(f'BYDAY={",".join(rng.sample(DAYS, rng.randint(1, 5)))}')
            parts.append(f'BYSETPOS={rng.choice(["1", "-1", "2", "1,-1", "3"])}')
        elif shape < 0.92:
            parts.append(f'BYDAY={rng.choice(DAYS)}')
            parts.append(f'BYMONTHDAY={some(range(1, 29), 7)}')
    elif shape < 0.2:
        months = []
        parts.append(f'BYYEARDAY={some([1, 60, 100, 200, 365, 366, -1, -100], 2)}')
    elif shape < 0.4:
        parts.append('BYDAY=' + ','.join(rng.choice(['1', '2', '-1', '-2']) + day for day in rng.sample(DAYS, rng.randint(1, 2))))
    elif shape < 0.55:
        months = []
        parts.append(f'BYWEEKNO={rng.choice([1, 2, 10, 20, 51])}')
        parts.append(f'BYDAY={rng.choice(DAYS)}')
    elif shape < 0.7:
        parts.append(f'BYMONTHDAY={some([1, 13, 29, 31, -1], 2)}')
    parts.extend(months)
    return ';'.join(parts), f';COUNT={rng.randint(2, 10)}' if rng.random() < 0.3 else ''


def random_rules():
    rng = random.Random(5545)
    horizon = datetime(2060, 1, 1)
    result = {}
    while len(result) < RANDOM_RULES:
        rule, count = random_rule(rng)
        start = datetime(2024, rng.randint(1, 12), rng.randint(1, 28), rng.randint(0, 23), 30)
        # Without an end, dateutil never gives up on a rule that matches nothing.
        first = next(iter(rrulestr(rule, dtstart=start).xafter(start - timedelta(seconds=1), count=1)), None)
        if first is None or first > horizon:
            continue
        found = list(itertools.islice(rrulestr(rule + count, dtstart=first), OCCURRENCES_OF_A_RULE))
        if found and found[0] == first:
            result[f'{written(first)} {rule}{count}'] = [written(item) for item in found[1:]]
    return result


def main():
    # The pinned tzdata package, whatever the system has.
    zoneinfo.reset_tzpath(to=[])
    fixtures = Path(sys.argv[1])
    files = {}
    for path in sorted([*fixtures.glob('corpus/*.ics'), *fixtures.glob('seed/*.ics'), *fixtures.glob('recurrence/*.ics')]):
        name = path.relative_to(fixtures).as_posix()
        if name in LEFT_OUT:
            continue
        window = WINDOWS.get(name, WINDOW)
        found = occurrences(path, window)
        if found:
            files[name] = {'window': [day.isoformat() for day in window], 'occurrences': found}
    # One line per event or rule, so that a change can be read in a diff.
    lines = ['{', '  "files": {']
    for name, file in files.items():
        lines.append(f'    {json.dumps(name)}: {{')
        lines.append(f'      "window": {json.dumps(file["window"])},')
        lines.append('      "occurrences": {')
        lines.append(',\n'.join(f'        {json.dumps(uid)}: {json.dumps(found, separators=(",", ":"))}' for uid, found in file['occurrences'].items()))
        lines.append('      }')
        lines.append('    },' if name != list(files)[-1] else '    }')
    lines.append('  },')
    lines.append('  "rules": {')
    lines.append(',\n'.join(f'    {json.dumps(rule)}: {json.dumps(found, separators=(",", ":"))}' for rule, found in random_rules().items()))
    lines.extend(['  }', '}'])
    print('\n'.join(lines))


main()
