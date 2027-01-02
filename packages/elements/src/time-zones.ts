// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** The zones to choose from, by continent; those without one, such as UTC, under the empty name. */
export function zonesByArea(): ReadonlyMap<string, readonly string[]> {
  const areas = new Map<string, string[]>([['', ['UTC']]]);
  for (const zone of Intl.supportedValuesOf('timeZone')) {
    const slash = zone.indexOf('/');
    if (zone === 'UTC') continue;
    const area = slash === -1 ? '' : zone.slice(0, slash);
    const zones = areas.get(area);
    if (zones === undefined) areas.set(area, [zone]);
    else zones.push(zone);
  }
  return areas;
}
