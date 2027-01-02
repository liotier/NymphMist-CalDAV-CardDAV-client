// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the browser of a phone does while a finger rests on the calendar, then
// slides: the gesture works wherever a test can hold it, and not in the hand
// of the owner (docs/development/acceptance/m6.md, section 5.5). This stands in front of
// the NymphMist of the test stack, at its usual address, lets everything
// through, and adds one script to its page, which tells what it saw of each
// touch. It also says when a browser asks for the page: one that never does
// shows a copy that it kept. Nothing of it is in NymphMist.
//
// Usage: node witness.ts [TOUCHES], which ends after that many, three by
// default, or after twenty minutes; or after five, if nobody has asked for the
// page.
// Environment: M4_ORIGIN, the NymphMist to stand in front of
// (http://localhost by default); WITNESS_PORT (8090).

import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { text } from 'node:stream/consumers';
import { pathToFileURL } from 'node:url';

const SCRIPT = '/witness.js';
const REPORT = '/witness';
const PATIENCE = 20 * 60_000;
/** The time in which somebody must have asked for the page. */
const COMING = 5 * 60_000;
/** A finger that goes further than this, before the view gives it an hour, scrolls: what mover.ts calls HOLD_SLIP and HOLD_DELAY. */
const SLIP = 10;
const HOLD = 350;
/** Of the fingers that only scroll, as many are told. */
const SCROLLS = 10;

/** What the page tells of one touch; times in milliseconds since the finger came, lengths in pixels of the page. */
export interface Touch {
  readonly browser: string;
  /** The window, what is seen of it, its zoom, and the dots of the screen for one pixel. */
  readonly screen: string;
  /** The program of the page, whose name changes with each version. */
  readonly program: string;
  /** What happened, in order. */
  readonly events: readonly string[];
  /** Whether the calendar lets the user draw on free time. */
  readonly drawable: boolean;
  /** What the finger came down on. */
  readonly on: string;
  /** When the finger had gone further than one that rests. */
  readonly left?: number;
  /** When the hour appeared, or the event was taken, and what was under the finger at the end. */
  readonly drawn?: number;
  readonly last?: string;
  /** What scrolled, and how far. */
  readonly scrolled: Readonly<Record<string, number>>;
  /** When the browser took the finger back. */
  readonly lost?: number;
  readonly lasted: number;
  /** How far the finger went in the end. */
  readonly went: number;
  /** The longest time that the page took to hear of something. */
  readonly late: number;
}

/** Runs in the page: its text is sent there, so that it knows nothing of this file. */
function watch(slip: number): void {
  type Seen = { -readonly [K in keyof Touch]: Touch[K] };
  const round = Math.round;
  let seen: Seen | undefined;
  let began = 0;
  let from: readonly [number, number] = [0, 0];
  let scrollers: readonly (readonly [string, Element, number])[] = [];
  let ending: ReturnType<typeof setTimeout> | undefined;
  const since = (): number => round(performance.now() - began);
  const size = (): string => `${String(innerWidth)}x${String(innerHeight)}, seen ${String(round(visualViewport?.width ?? 0))}x${String(round(visualViewport?.height ?? 0))}, zoom ${(visualViewport?.scale ?? 1).toFixed(2)}, ${devicePixelRatio.toFixed(2)} dots`;
  const places = (): number[] => [...scrollers.map(([, element]) => element.scrollTop), visualViewport?.pageTop ?? 0];
  let before: number[] = [];

  const send = (): void => {
    const told = seen;
    seen = undefined;
    if (told !== undefined) void fetch('/witness', { method: 'POST', body: JSON.stringify(told) });
  };
  const under = (event: PointerEvent): string => {
    const [target] = event.composedPath();
    const element = target instanceof Element ? target : undefined;
    const entry = element?.closest('[data-entry]');
    const what = entry != null ? (entry.classList.contains('movable') ? 'an event that moves' : 'an event that does not move') : element?.closest('[data-cell]') != null ? 'free time' : `${element?.localName ?? 'nothing'}${element?.className === '' ? '' : `.${String(element?.className)}`}`;
    return event.isPrimary ? what : `${what}, NOT AS THE FIRST FINGER`;
  };
  const look = (grid: HTMLElement): void => {
    const now = seen;
    if (now === undefined) return;
    const ghost = grid.querySelector('.ghost');
    if (ghost !== null) {
      if (now.drawn === undefined) now.events = [...now.events, `${String(since())} drawn`];
      now.drawn ??= since();
      now.last = ghost.textContent.replace(/\s+/gu, ' ').trim();
    }
    const after = places();
    after.forEach((place, i) => {
      if (place === before[i]) return;
      const name = scrollers[i]?.[0] ?? 'what is seen of the page';
      now.scrolled = { ...now.scrolled, [name]: round(place - (scrollers[i]?.[2] ?? 0)) };
      now.events = [...now.events, `${String(since())} ${name} at ${String(round(place))}`];
    });
    before = after;
    if (size() !== now.screen && !now.events.includes(size())) now.events = [...now.events, size()];
    requestAnimationFrame(() => {
      look(grid);
    });
  };

  const hear = (event: Event): void => {
    const first = event.type === 'pointerdown' && seen === undefined;
    const grid = event.composedPath().find((target): target is HTMLElement => target instanceof HTMLElement && target.role === 'grid');
    const point = event instanceof MouseEvent ? event : (event as TouchEvent).touches[0];
    if (first) {
      // A finger, on the days of a calendar.
      if (grid === undefined || (event as PointerEvent).pointerType !== 'touch') return;
      began = performance.now();
      from = [(event as PointerEvent).clientX, (event as PointerEvent).clientY];
      const around = event.composedPath().filter((target): target is Element => target instanceof Element);
      scrollers = around.filter((element) => element === document.scrollingElement || element.scrollHeight > element.clientHeight).map((element) => [`${element.localName}${element.className === '' ? '' : `.${element.className.split(' ')[0] ?? ''}`}`, element, element.scrollTop]);
      before = places();
      const program = document.querySelector<HTMLScriptElement>('script[type="module"]')?.src ?? '';
      // eslint-disable-next-line no-restricted-properties -- It says where the report was made; nothing depends on it.
      seen = { browser: navigator.userAgent, screen: size(), program: program.slice(program.lastIndexOf('/') + 1), drawable: grid.classList.contains('creatable'), on: under(event as PointerEvent), events: [], scrolled: {}, lasted: 0, went: 0, late: 0 };
      look(grid);
    }
    const now = seen;
    if (now === undefined) return;
    const late = round(performance.now() - event.timeStamp);
    now.late = Math.max(now.late, late);
    const at = since();
    const ends = /up$|end$|cancel$/u.test(event.type);
    if (event.type === 'pointercancel') now.lost = at;
    if (point !== undefined && !ends) {
      const went = Math.hypot(point.clientX - from[0], point.clientY - from[1]);
      if (went >= slip) now.left ??= at;
      now.went = Math.max(now.went, round(went));
    }
    now.lasted = at;
    const place = now.events.length;
    now.events = [...now.events, `${String(at)} ${event.type}${point === undefined ? '' : ` ${String(round(point.clientX - from[0]))},${String(round(point.clientY - from[1]))}`}${event.cancelable ? '' : ' final'}${late > 50 ? ` late ${String(late)}` : ''}`];
    // Whether the calendar refused what the browser would do next is known once it has heard of it too.
    setTimeout(() => {
      if (event.defaultPrevented) now.events = now.events.map((line, i) => (i === place ? `${line} refused` : line));
    });
    clearTimeout(ending);
    // The page may go on by itself once the finger has left.
    if (ends) ending = setTimeout(send, 1000);
  };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu']) window.addEventListener(type, hear, { capture: true, passive: true });
}

/** A touch in a few lines, for a person, then whole, for whoever corrects the program. */
export function told(touch: Touch, number: number): string {
  // It comes from a page: nothing in it is for the terminal.
  const plain = (line: string): string => line.replace(/\p{Cc}/gu, ' ');
  const scrolled = Object.entries(touch.scrolled).filter(([, by]) => by !== 0);
  return [
    `Touch ${String(number)}: on ${touch.on}, ${String(touch.lasted)} ms, ${String(touch.went)} pixels.`,
    ...(touch.drawable ? [] : ['  THE CALENDAR IS SHOWN AS ONE THAT TAKES NO NEW EVENT.']),
    touch.drawn === undefined ? '  No hour appeared, and no event was taken.' : `  After ${String(touch.drawn)} ms an hour appeared, or an event was taken; at the end: ${touch.last ?? ''}`,
    scrolled.length === 0 ? '  Nothing scrolled.' : `  SCROLLED: ${scrolled.map(([name, by]) => `${name} by ${String(by)}`).join(', ')}`,
    ...(touch.lost === undefined ? [] : [`  THE BROWSER TOOK THE FINGER BACK after ${String(touch.lost)} ms.`]),
    `  ${touch.screen}; ${touch.program}; at most ${String(touch.late)} ms late`,
    `  ${touch.events.join(' | ')}`,
  ]
    .map(plain)
    .join('\n');
}

/** Whether the finger slid before the view could give it an hour: it scrolls, as it must. */
export function slidAtOnce(touch: Touch): boolean {
  return touch.drawn === undefined && touch.left !== undefined && touch.left < HOLD;
}

/** Stands in front of a NymphMist, and says who asks for its page, and what the page tells of each touch. */
export function witness(origin: string, tell: (touch: Touch) => void, asked: (browser: string, kept: boolean) => void = () => undefined): Server {
  const script = `(${watch.toString()})(${String(SLIP)});\n`;
  const pass = (from: IncomingMessage, to: ServerResponse): void => {
    const page = from.method === 'GET' && from.url === '/';
    const headers = { ...from.headers, host: new URL(origin).host };
    if (page) asked(from.headers['user-agent'] ?? 'unknown', from.headers['if-none-match'] !== undefined || from.headers['if-modified-since'] !== undefined);
    if (page) for (const name of ['accept-encoding', 'if-none-match', 'if-modified-since']) Reflect.deleteProperty(headers, name);
    // What was asked is a path of the application, never an address: as one,
    // "//another.host/" would be fetched from that host.
    const onwards = request(new URL(origin), { path: from.url ?? '/', method: from.method ?? 'GET', headers }, (answer) => {
      const { ...kept } = answer.headers;
      if (!page) {
        to.writeHead(answer.statusCode ?? 502, kept);
        answer.pipe(to);
        return;
      }
      for (const name of ['content-length', 'etag', 'last-modified']) Reflect.deleteProperty(kept, name);
      void text(answer).then((html) => to.writeHead(answer.statusCode ?? 502, { ...kept, 'cache-control': 'no-store' }).end(html.replace('</head>', `<script src="${SCRIPT}"></script></head>`)));
    });
    onwards.on('error', () => {
      if (!to.headersSent) to.writeHead(502);
      to.end();
    });
    from.pipe(onwards);
  };
  return createServer((from, to) => {
    if (from.url === SCRIPT) to.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }).end(script);
    else if (from.url === REPORT && from.method === 'POST') {
      void text(from).then((body) => {
        to.writeHead(204).end();
        tell(JSON.parse(body) as Touch);
      });
    } else pass(from, to);
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const wanted = Number(process.argv[2] ?? 3);
  let count = 0;
  let scrolls = 0;
  let came = false;
  const end = (): never => {
    console.log('That is all: thank you.');
    process.exit();
  };
  const server = witness(
    process.env['M4_ORIGIN'] ?? 'http://localhost',
    (touch) => {
      // A tap is no part of it.
      if (touch.lasted < 100 || (touch.left === undefined && touch.lasted < HOLD)) return;
      if (slidAtOnce(touch)) {
        scrolls += 1;
        console.log(`A finger slid after ${String(touch.left)} ms, before the ${String(HOLD)} that draw an hour: it scrolls, as it must, and is not counted.`);
        if (scrolls === SCROLLS) end();
        return;
      }
      count += 1;
      console.log(told(touch, count));
      if (count === wanted) end();
    },
    (browser, kept) => {
      came = true;
      console.log(`A browser asks for the page, ${kept ? 'of which it has a copy' : 'of which it has no copy'}: ${browser.replace(/\p{Cc}/gu, ' ')}`);
    },
  );
  server.listen(Number(process.env['WITNESS_PORT'] ?? 8090), '127.0.0.1', () => {
    console.log(`Waiting for a browser to ask for the page, then for ${String(wanted)} touches. It ends by itself.`);
  });
  setTimeout(() => {
    if (came) return;
    console.log('Nobody asked for the page in five minutes: a phone that shows it shows a copy that it has kept.');
    process.exit(1);
  }, COMING);
  setTimeout(() => {
    console.log(`Nothing more came in twenty minutes, and ${String(count)} of ${String(wanted)} touches were seen.`);
    process.exit(1);
  }, PATIENCE);
}
