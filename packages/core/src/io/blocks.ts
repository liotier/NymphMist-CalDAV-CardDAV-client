// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Cuts a file into its objects by their BEGIN and END lines alone, before
// any of them is parsed: one that is broken, or a file cut short, does not
// take the others with it (R-DATA-43).

/** A component of the file: its lines, BEGIN and END included. */
export interface Block {
  /** In upper case. */
  readonly name: string;
  /** Of its BEGIN, from 1. */
  readonly line: number;
  readonly lines: string[];
  /** Whether its END was found. */
  closed: boolean;
}

/** A VCALENDAR: its own properties, and its components. */
export interface CalendarBlock {
  readonly head: string[];
  readonly blocks: Block[];
}

export function* physicalLines(text: string): Generator<string> {
  let start = 0;
  while (start < text.length) {
    const feed = text.indexOf('\n', start);
    const end = feed === -1 ? text.length : feed;
    const line = text.slice(start, text.charCodeAt(end - 1) === 13 && end > start ? end - 1 : end);
    // A lone CR, of the Macintosh of old, also ends a line.
    if (line.includes('\r')) yield* line.split('\r');
    else yield line;
    start = end + 1;
  }
}

/** The name in a BEGIN or END line. */
function marker(line: string): { readonly begins: boolean; readonly name: string } | undefined {
  const c = line.charCodeAt(0) | 32;
  // "b" or "e": spares the expression for most lines.
  if (c !== 98 && c !== 101) return undefined;
  const found = /^(BEGIN|END):\s*([\w-]+)\s*$/iu.exec(line);
  return found?.[1] === undefined || found[2] === undefined ? undefined : { begins: found[1].length === 5, name: found[2].toUpperCase() };
}

/** The components of a calendar: one that begins ends the one before, whose END is missing. */
const COMPONENTS: ReadonlySet<string> = new Set(['VEVENT', 'VTODO', 'VJOURNAL', 'VFREEBUSY', 'VTIMEZONE', 'VAVAILABILITY', 'VPOLL']);

/** The calendars of a file. Events outside any calendar, as some sites send them, make one. */
export function cutCalendars(text: string): CalendarBlock[] {
  const calendars: CalendarBlock[] = [];
  let calendar: CalendarBlock | undefined;
  let block: Block | undefined;
  let open: string[] = [];
  let number = 0;
  for (const line of physicalLines(text)) {
    number++;
    const found = marker(line);
    if (found === undefined) {
      (block?.lines ?? calendar?.head)?.push(line);
      continue;
    }
    const { begins, name } = found;
    if (name === 'VCALENDAR') {
      block = undefined;
      calendar = undefined;
      if (begins) {
        calendar = { head: [], blocks: [] };
        calendars.push(calendar);
      }
    } else if (begins) {
      if (block === undefined || COMPONENTS.has(name)) {
        if (calendar === undefined) {
          calendar = { head: [], blocks: [] };
          calendars.push(calendar);
        }
        block = { name, line: number, lines: [], closed: false };
        calendar.blocks.push(block);
        open = [];
      }
      block.lines.push(`BEGIN:${name}`);
      open.push(name);
    } else if (block !== undefined) {
      block.lines.push(`END:${name}`);
      if (open.at(-1) === name) open.pop();
      if (open.length === 0) {
        block.closed = true;
        block = undefined;
      }
    }
  }
  return calendars;
}

/** The cards of a file. One inside another is its AGENT, in vCard 2.1; anywhere else the one before lacks its END. */
export function cutCards(text: string): Block[] {
  const cards: Block[] = [];
  let card: Block | undefined;
  let depth = 0;
  let previous = '';
  let number = 0;
  for (const line of physicalLines(text)) {
    number++;
    const found = marker(line);
    if (found?.name !== 'VCARD') {
      card?.lines.push(line);
    } else if (found.begins) {
      if (card !== undefined && /^(?:[\w-]+\.)?AGENT[;:]/iu.test(previous)) {
        depth++;
      } else {
        card = { name: 'VCARD', line: number, lines: [], closed: false };
        cards.push(card);
        depth = 1;
      }
      card.lines.push('BEGIN:VCARD');
    } else if (card !== undefined) {
      card.lines.push('END:VCARD');
      depth--;
      if (depth === 0) {
        card.closed = true;
        card = undefined;
      }
    }
    if (line !== '') previous = line;
  }
  return cards;
}

/** A line that starts a property. "https://..." does not, although it has the form of one. */
export const PROPERTY_LINE = /^[\w-]+(?:\.[\w-]+)?[;:](?!\/\/)/u;

/**
 * The lines with the folds they lack (R-DATA-42): one that starts no property
 * continues the one before, as when a mail program wrapped a long line. The
 * space that the wrapping took is put back, except within base64.
 */
export function refold(lines: readonly string[]): string[] {
  return lines.map((line, i) => {
    if (i === 0 || line === '' || line.startsWith(' ') || line.startsWith('\t') || PROPERTY_LINE.test(line)) return line;
    return /^[\w+/]+={0,2}$/u.test(line) && line.length > 40 ? ` ${line}` : `  ${line}`;
  });
}
