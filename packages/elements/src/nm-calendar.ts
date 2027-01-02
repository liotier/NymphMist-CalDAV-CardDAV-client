// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  type BusinessHours,
  type CalendarDayDetail,
  type CalendarEntry,
  type CalendarEntryDetail,
  type CalendarMoveDetail,
  type CalendarPlacement,
  type CalendarRange,
  type CalendarSection,
  type CalendarText,
  type CalendarView,
  daysRange,
  type Formats,
  type HourCycle,
  monthRange,
  type Weekday,
  weekOf,
  weekRange,
  weeksRange,
} from '@nymphmist/calendar-views';
import {
  type CalendarPreferences,
  DEFAULT_CALENDAR_PREFERENCES,
  type CalendarUser,
  type CalendarViewName,
  type CollectionInfo,
  type DavError,
  displayName,
  type DraftTime,
  type EditScope,
  type EventChange,
  type EventQuery,
  type EventsFound,
  hrefKey,
  isShown,
  type Occurrence,
  type PlacedEdit,
  type Session,
  type SignedIn,
  writtenUrl,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { birthdayEntryOf, browserTimeZone, calendarText, defaultRegion, defaultZone, displayFormats, displayZone, entryOf, hourCycleOf, schedulingText, titleOf } from './calendar-format.js';
import { collectionName, sortCollections } from './collection-format.js';
import type { MapLinks } from './contact-format.js';
import { draftZone, newEventTime } from './event-editing.js';
import { paneStyles } from './control-styles.js';
import { saveExport } from './exporting.js';
import { closeBehindFocus } from './dropdown.js';
import { icon } from './icons.js';
import { defineLater } from './later.js';
import { Messages } from './i18n/messages.js';
import { SaidOnceDrawn, spokenOnlyStyles, telling } from './live-region.js';
import { described, focusedElement, letGo } from './modal-dialogs.js';
import type { EventSavedDetail, EventTask, NmEventEditor } from './nm-event-editor.js';
import type { CardRequestDetail, NmEventView } from './nm-event-view.js';
import { failureNotice, type Notice, noticePanel, noticeStyles, operate, type Operating, UndoController } from './operation.js';
import { requestContact } from './requests.js';
import { SessionController } from './session-controller.js';
import { type Command, enter, keyOf, press, tipOf } from './shortcuts.js';
import { zonesByArea } from './time-zones.js';

const VIEWS: readonly CalendarViewName[] = ['month', 'weeks', 'week', 'day', 'agenda'];

/** The button of each command (R-UX-16); those of an event are in its dialog. */
const BUTTONS: Readonly<Partial<Record<Command, string>>> = {
  new: '.new-event',
  today: '.today',
  later: '.later',
  earlier: '.earlier',
  ...Object.fromEntries(VIEWS.map((view) => [view, `.view-${view}`])),
};
const OF_AN_EVENT: Readonly<Partial<Record<Command, string>>> = { edit: '.about:not([hidden]) .edit', delete: '.about:not([hidden]) .delete' };

/** How many days the agenda lists. */
const AGENDA_DAYS = 28;

/** How many of the events found are listed at first, to come and past alike; as many more are at each "Show more". */
const SHOWN_RESULTS = 100;

/** Under this width, in CSS pixels, days side by side are too narrow to read: the agenda, unless the user chose (R-UX-30). */
const NARROW = 640;

/** The detail of `nm-day-change`. */
export interface DayChangeDetail {
  readonly day: Temporal.PlainDate;
}

/** What the dialog asks about the event it was opened for, in place of showing it. */
type Question =
  | { readonly kind: 'edit' | 'copy'; readonly change: EventChange; readonly scopes: readonly EditScope[] }
  /** `reply`: someone invited who deletes the event lets the server tell the organiser (R-PROTO-38). */
  | { readonly kind: 'delete'; readonly change: EventChange; readonly scope: EditScope; readonly reply: boolean }
  | { readonly kind: 'move'; readonly change: EventChange; readonly target: string }
  | PlaceQuestion;

/** A birthday in the view, and the `id` of the contact whose it is. */
interface Celebration {
  readonly contact: string;
  readonly entry: CalendarEntry;
}

/** The user left the event elsewhere in the view: which occurrences follow it there (R-DATA-25), or whether to go on, since people are told (R-PROTO-38). */
interface PlaceQuestion {
  readonly kind: 'place';
  readonly change: EventChange;
  readonly to: CalendarPlacement;
  readonly edits: readonly PlacedEdit[];
  /** Drawn once, so that asking again completes a series split in two (R-PROTO-39). */
  readonly splitUid: string;
  /** Why the series is split, but the first half perhaps not ended. */
  readonly partial?: DavError;
}

/** What a button beside the event opened leads to. */
type Action = Exclude<Question['kind'], 'place'>;

interface Derived {
  /** What it was made from: it is made again only once one of these changes. */
  readonly of: readonly unknown[];
}

/** What a view shows. */
interface InView extends Derived {
  readonly occurrences: readonly Occurrence[];
  /** The birthdays, by the `id` of their entries (R-DATA-72). */
  readonly birthdays: ReadonlyMap<string, Celebration>;
  /** Both, as the views take them. */
  readonly entries: readonly CalendarEntry[];
}

/** What the list of results shows. */
interface Results extends Derived {
  readonly found: EventsFound;
  /** Those listed, and how many are left. */
  readonly occurrences: readonly Occurrence[];
  readonly left: number;
  readonly sections: readonly CalendarSection[];
  readonly text: CalendarText;
}

/** What is drawn, found before each drawing: the handlers go by what the user saw when they acted. */
interface Drawn {
  readonly state: SignedIn;
  readonly display: Display;
  readonly view: CalendarViewName;
  readonly day: Temporal.PlainDate;
  readonly range: CalendarRange;
  /** Either of the two: a search takes the place of the view. */
  readonly inView?: InView;
  readonly results?: Results;
  readonly title: string;
}

/** The heading of a view. */
function headingOf(view: CalendarViewName, day: Temporal.PlainDate, range: CalendarRange, formats: Formats): string {
  if (view === 'month') return formats.month(day);
  if (view === 'day') return formats.day(day);
  return formats.days(range.from, range.to.subtract({ days: 1 }));
}

const madeFrom = (made: Derived, of: readonly unknown[]): boolean => made.of.every((value, index) => value === of[index]);

/** What the preferences, the host and the region come to. */
interface Display {
  readonly timeZone: string;
  readonly defaultZone: string;
  readonly formats: Formats;
  readonly hourCycle: HourCycle;
  readonly regionCycle: HourCycle;
  readonly firstDay: Weekday;
  readonly weekend: readonly Weekday[];
  readonly regionWeek: { readonly firstDay: Weekday; readonly weekend: readonly Weekday[] };
}

/**
 * The calendar of a signed-in session (5.1): the events of the calendars
 * shown, by month, by several weeks, by week, by day or as an agenda, with
 * a small month to move about, and the chosen event in a dialog. Calendars
 * are shown and hidden in `nm-collection-list`.
 *
 * In calendars that the account may write, events can be created, edited
 * and duplicated in `nm-event-editor`, moved to another calendar and
 * deleted, these two after a confirmation (5.4, M6). They can also be
 * dragged to another time or made longer in the views, with the pointer or
 * the keyboard (5.1). An event that repeats asks which occurrences are
 * meant (R-DATA-25). The editor stands beside
 * the view, or in its place when there is no room for both; opening
 * another asks before changes are lost, and so does `requestLeave()`, for
 * a host about to remove the calendar.
 *
 * A search takes the place of the view with the events that it finds in
 * the calendars shown, those to come before the past ones; from each, the
 * calendar can be shown at its day.
 *
 * Times are shown in the zone the user chose, else in the host's
 * (`timeZone`), else in the browser's (R-DATA-32). The first day of the
 * week, the weekend and the clock follow the region of `locale`, the
 * browser's by default, unless the user chose otherwise (R-UX-21); these
 * choices are kept by the session.
 *
 * Give it a height. Narrower than 48rem, the date picker is behind a
 * button, and what the host put in the slot `side` comes below, the
 * calendar itself taking `--nm-calendar-size`.
 *
 * @fires nm-day-change - the user moved to another day; detail `{ day }`
 * @fires nm-open-url - a link of an event is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
 * @fires nm-contact-request - with `withContacts`, the user wants to see a contact among the others, or to make one of somebody; detail `{ contact }`, its key, or `{ person: { name, email } }`
 * @slot toolbar - further controls, at the end of the toolbar
 * @slot side - what goes under the date picker, such as the list of calendars
 * @slot first - what makes the first calendar of an account without any (7.3)
 * @cssprop --nm-calendar-size - the height of the toolbar and view when narrow; the element's by default
 * @csspart toolbar - the toolbar
 * @csspart view - the calendar view
 * @csspart editor - the form, beside the view or in its place
 */
export class NmCalendar extends LitElement implements Operating {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    day: { attribute: false },
    chosen: { state: true },
    narrow: { state: true },
    mapLinks: { attribute: false },
    withContacts: { type: Boolean, attribute: 'with-contacts' },
    shortcuts: { type: Boolean },
    opened: { state: true },
    celebrated: { state: true },
    card: { state: true },
    options: { state: true },
    editing: { state: true },
    question: { state: true },
    placing: { state: true },
    schedules: { state: true },
    search: { state: true },
    shownResults: { state: true },
    notice: { state: true },
    working: { state: true },
  };

  static override styles = [noticeStyles, paneStyles, spokenOnlyStyles, css`
    :host {
      display: block;
      container: nm-calendar / inline-size;
    }
    :host([hidden]) {
      display: none;
    }
    /* The search and the toolbar make one line, and what is under them another. */
    .layout {
      display: grid;
      grid-template-columns: 15rem minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      gap: 0.75rem 1rem;
      block-size: 100%;
    }
    search {
      grid-area: 1 / 1;
    }
    /* The calendar comes first for the keyboard and when narrow; beside it, the rest is where the contacts have it. */
    .side {
      grid-area: 2 / 1;
      overflow-y: auto;
      min-block-size: 0;
    }
    .main {
      grid-area: 1 / 2 / span 2;
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    .editor {
      grid-area: 1 / 2 / span 2;
      min-block-size: 0;
    }
    /* Under the editor, out of reach: unlike a view that is not displayed, it keeps its scroll position. */
    .editing > .main,
    .editing > search {
      visibility: hidden;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.75rem;
      margin-block-end: 0.75rem;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    .move {
      align-items: center;
      gap: 0;
    }
    .move .today {
      margin-inline-end: 0.25rem;
    }
    /* One control of several parts, the one that applies being framed as well as coloured (R-UX-13). */
    .segments {
      display: flex;
      flex-wrap: wrap;
      border: 1px solid var(--_edge);
      border-radius: var(--_radius);
      background: Canvas;
    }
    .segments button {
      min-block-size: calc(var(--_control) - 2px);
      border-radius: calc(var(--_radius) - 1px);
      padding-inline: 0.625rem;
    }
    .segments [aria-pressed='true'] {
      color: var(--_accent);
      background: var(--_tint);
      box-shadow: inset 0 0 0 1px var(--_accent);
    }
    @media (forced-colors: active) {
      .segments [aria-pressed='true'] {
        color: SelectedItemText;
        background: SelectedItem;
        forced-color-adjust: none;
      }
    }
    .toolbar h2 {
      flex: 1 1 14rem;
    }
    .main > p {
      margin-block: 0 0.5rem;
    }
    .first {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.75rem;
      margin-block-end: 0.75rem;
    }
    .first p {
      margin: 0;
    }
    .view {
      flex: 1 1 0;
      min-block-size: 0;
      border-radius: var(--_card-radius);
    }
    .view,
    calendar-picker {
      --calendar-accent: var(--_accent);
    }
    calendar-picker {
      background: none;
    }
    .more {
      align-self: start;
      margin-block-start: 0.5rem;
    }
    /* The date picker is a popover for narrow widths only: beside the view, it is always there. */
    .picker {
      display: block;
      position: static;
      inline-size: auto;
      block-size: auto;
      margin: 0 0 0.75rem;
      padding: 0;
      border: 0;
      color: inherit;
      background: none;
      box-shadow: none;
    }
    .choose-date {
      display: none;
    }
    .show-options {
      anchor-name: --nm-options;
    }
    #display-options {
      position-anchor: --nm-options;
      inline-size: min(22rem, 100vw - 2rem);
    }
    .options {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
    }
    label {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.125rem;
    }
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      margin-block-end: 0.125rem;
    }
    fieldset label {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    .hint {
      flex-basis: 100%;
      margin: 0;
    }
    dialog {
      box-sizing: border-box;
      inline-size: min(36rem, 100vw - 2rem);
      max-block-size: calc(100dvh - 2rem);
      overflow-y: auto;
    }
    .event-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      margin-block: -0.25rem 0.75rem;
    }
    .event-actions .close {
      margin-inline-start: auto;
    }
    .question {
      overflow-wrap: anywhere;
    }
    .question > p:first-child {
      margin-block-start: 0;
    }
    .question fieldset {
      display: grid;
      margin-block-end: 1rem;
    }
    .question .buttons {
      margin-block-start: 1rem;
      gap: 0.5rem;
    }
    .question .scopes {
      flex-direction: column;
      align-items: start;
    }
    @container nm-calendar (inline-size >= 72rem) {
      .layout.editing {
        grid-template-columns: 15rem minmax(0, 1fr) minmax(24rem, 30rem);
      }
      .editing > .main,
      .editing > search {
        visibility: visible;
      }
      .editor {
        grid-area: 1 / 3 / span 2;
      }
    }
    /* The days matter more than what is beside them, which comes back after the editor. */
    @container nm-calendar (72rem <= inline-size < 90rem) {
      .layout.editing {
        grid-template-columns: minmax(0, 1fr) minmax(24rem, 30rem);
      }
      .editing > :is(.side, search) {
        display: none;
      }
      .editing > .main {
        grid-area: 1 / 1 / span 2;
      }
      .editing > .editor {
        grid-area: 1 / 2 / span 2;
      }
    }
    @container nm-calendar (inline-size < 48rem) {
      .layout {
        display: block;
      }
      search {
        margin-block-end: 0.5rem;
      }
      .editing > search {
        display: none;
      }
      .layout.editing {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto;
        block-size: auto;
      }
      .editing > .main,
      .editing > .editor {
        grid-area: 1 / 1;
      }
      .editing > .side {
        grid-area: 2 / 1;
      }
      .main {
        block-size: var(--nm-calendar-size, 100%);
      }
      .picker {
        position: fixed;
        inline-size: 17rem;
        block-size: fit-content;
        margin: auto;
        padding: 0.75rem;
        border: 1px solid var(--_edge);
        color: CanvasText;
        background: Canvas;
        box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 25%);
      }
      .picker:not(:popover-open) {
        display: none;
      }
      .choose-date {
        display: inline-flex;
      }
      /* The title has its own line, under the buttons that change it. */
      .toolbar h2 {
        order: 1;
        flex-basis: 100%;
      }
      .segments {
        order: 2;
      }
      .segments button {
        padding-inline: 0.5rem;
      }
      .show-options {
        order: 3;
        margin-inline-start: auto;
      }
      .dropdown {
        inset: 0;
        margin: auto;
        position-area: none;
      }
    }
    /* On paper, the title and the view; or the event that is open, alone (R-UX-31). */
    @media print {
      .layout,
      .layout.editing,
      .main {
        display: block;
        block-size: auto;
        visibility: visible;
      }
      .search,
      .side,
      .editor,
      .toolbar > :not(h2),
      .notice,
      .more,
      .event-actions,
      .layout:has(~ dialog[open]) {
        display: none;
      }
      .view {
        --calendar-heading: 3.5rem;
        min-block-size: calc(100vh - var(--calendar-heading));
        /* Chromium cuts what touches the edge. */
        margin-inline-end: 1px;
        border-radius: 0;
      }
      calendar-agenda.view,
      calendar-results.view {
        min-block-size: 0;
      }
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The language tag whose region sets how dates are written; the browser's when undefined. */
  declare locale: string | undefined;
  /** The zone to show times in until the user chooses one; the browser's when undefined. */
  declare timeZone: string | undefined;
  /** The day the calendar is at; the present one when undefined. */
  declare day: Temporal.PlainDate | undefined;
  /** The view chosen in this tab, whatever becomes of its width; other tabs keep theirs. */
  declare chosen: CalendarViewName | undefined;
  declare narrow: boolean;
  /** Where the map links of a contact lead; none when undefined. */
  declare mapLinks: MapLinks | undefined;
  /** The host shows the contacts too, and answers `nm-contact-request`. */
  declare withContacts: boolean;
  /** The host has the keys of the commands (`SHORTCUTS`): the buttons name theirs. The element takes none by itself. */
  declare shortcuts: boolean;
  /** The event shown in the dialog. */
  declare opened: Occurrence | undefined;
  /** The birthday opened. */
  declare celebrated: Celebration | undefined;
  /** The contact whose card stands in the place of the event opened (4.12), by its key. */
  declare card: string | undefined;
  /** The display options are unfolded. */
  declare options: boolean;
  /** What the editor is open for. */
  declare editing: EventTask | undefined;
  declare question: Question | undefined;
  /** Where the user left an entry in the view, until the change is saved or given up. */
  declare placing: (CalendarPlacement & { readonly id: string }) | undefined;
  /** Whether the server tells people by itself (R-PROTO-38). */
  declare schedules: boolean | 'asking' | undefined;
  /** What the user searches for; the view is back once it is empty. */
  declare search: string;
  declare shownResults: number;
  declare notice: Notice | undefined;
  declare working: Operating['working'];

  readonly #state = new SessionController(this);
  readonly #resize = new ResizeObserver(([entry]) => {
    if (entry !== undefined) this.narrow = entry.contentRect.width < NARROW;
  });
  #english: Messages | undefined;
  #started = false;
  #display: { readonly key: string; readonly value: Display } | undefined;
  #text: { readonly messages: Messages; readonly value: CalendarText } | undefined;
  #inView: InView | undefined;
  #results: Results | undefined;
  /** `undefined` while nobody is signed in. */
  #drawn: Drawn | undefined;
  /** The weeks last shown, from which the view of several weeks scrolls as little as it must. */
  #weeks: CalendarRange | undefined;
  #zones: ReadonlyMap<string, readonly string[]> | undefined;
  /** The views chosen in earlier visits, by width (R-UX-30), as they were at the beginning of this one. */
  #usual: Pick<CalendarPreferences, 'view' | 'narrowView'> = DEFAULT_CALENDAR_PREFERENCES;
  /** What the card was asked from, which gets the focus back. */
  #cardFrom: HTMLElement | undefined;
  /** The occurrence that the editor was opened for, which gets the focus back. */
  #returnTo: string | undefined;
  /** What the last change was made on, as it was; `undefined` for an event created. */
  #changed: Occurrence | undefined;
  readonly #undo = new UndoController(this, (_, undone) => this.#undone(undone));
  readonly #said = new SaidOnceDrawn(this, () => this.#drawn?.title);

  constructor() {
    super();
    this.day = undefined;
    this.mapLinks = undefined;
    this.withContacts = false;
    this.shortcuts = false;
    this.chosen = undefined;
    this.narrow = false;
    this.opened = undefined;
    this.celebrated = undefined;
    this.card = undefined;
    this.options = false;
    this.editing = undefined;
    this.question = undefined;
    this.placing = undefined;
    this.schedules = undefined;
    this.search = '';
    this.shownResults = SHOWN_RESULTS;
    this.notice = undefined;
    this.working = 'no';
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#resize.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize.disconnect();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const state = this.#state.state;
    if (state?.status !== 'signed-in') {
      this.#started = false;
      this.opened = undefined;
      this.celebrated = undefined;
      this.question = undefined;
      this.placing = undefined;
      this.editing = undefined;
      this.search = '';
      this.notice = undefined;
    } else if (!this.#started) {
      this.#started = true;
      this.chosen = undefined;
      this.#usual = state.calendarPreferences;
    }
    this.#drawn = state?.status === 'signed-in' ? this.#derive(state) : undefined;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('editing') && this.editing !== undefined) {
      defineLater('nm-event-editor').catch((error: unknown) => {
        this.editing = undefined;
        this.notice = failureNotice(error);
      });
    }
    // The cards come with the contacts.
    if (this.card !== undefined || this.celebrated !== undefined) {
      defineLater('nm-contacts').catch((error: unknown) => {
        this.#close();
        this.notice = failureNotice(error);
      });
    }
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
    // The dialog goes on with a question, or comes back from it.
    else if ((changed.has('question') && changed.get('question')?.kind !== this.question?.kind) || (changed.has('card') && this.card !== undefined)) dialog?.querySelector<HTMLElement>('[autofocus]')?.focus();
  }

  /**
   * Asks before unsaved changes of the editor are lost (5.4): resolves true
   * at once without any, else true when the user discards them and false
   * when the user keeps editing. A save under way is waited for.
   */
  async requestLeave(): Promise<boolean> {
    const { editing } = this;
    if (editing === undefined) return true;
    const leave = (await this.renderRoot.querySelector<NmEventEditor>('nm-event-editor:defined')?.requestLeave()) ?? true;
    // Meanwhile it may have closed by itself, and another one opened.
    if (leave && this.editing === editing) this.editing = undefined;
    return leave;
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  #displayOf(preferences: CalendarPreferences, t: Messages): Display {
    const region = defaultRegion(this.locale);
    const { timeZone, firstDay, weekend, hourCycle } = preferences;
    const key = [t.locale, region, this.timeZone, timeZone, firstDay, weekend, hourCycle].join(' ');
    if (this.#display?.key !== key) {
      const regionWeek = weekOf(region);
      const regionCycle = hourCycleOf(region);
      this.#display = {
        key,
        value: {
          timeZone: displayZone(preferences, this.timeZone),
          defaultZone: defaultZone(this.timeZone),
          formats: displayFormats(preferences, t, region),
          hourCycle: hourCycle ?? regionCycle,
          regionCycle,
          firstDay: (firstDay as Weekday | undefined) ?? regionWeek.firstDay,
          weekend: (weekend as readonly Weekday[] | undefined) ?? regionWeek.weekend,
          regionWeek,
        },
      };
    }
    return this.#display.value;
  }

  #textOf(t: Messages): CalendarText {
    if (this.#text?.messages !== t) this.#text = { messages: t, value: calendarText(t) };
    return this.#text.value;
  }

  #derive(state: SignedIn): Drawn {
    const t = this.#messages();
    const display = this.#displayOf(state.calendarPreferences, t);
    const { formats, timeZone, firstDay } = display;
    const day = this.day ?? Temporal.Now.plainDateISO(timeZone);
    const view = this.chosen ?? (this.narrow ? (this.#usual.narrowView ?? 'agenda') : (this.#usual.view ?? 'month'));
    const range = this.#rangeOf(view, day, state.calendarPreferences.weeks, firstDay);
    if (view === 'weeks') this.#weeks = range;
    const shown = { state, display, view, day, range };
    const found = this.#found(timeZone);
    return found === undefined
      ? { ...shown, inView: this.#inViewOf(state, range, timeZone, t), title: headingOf(view, day, range, formats) }
      : { ...shown, results: this.#resultsOf(state, found, t), title: t.format('calendar.search.found', { count: found.events }) };
  }

  /** What the view, or the list of results, shows. */
  get #occurrences(): readonly Occurrence[] {
    return (this.#drawn?.inView ?? this.#drawn?.results)?.occurrences ?? [];
  }

  #rangeOf(view: CalendarViewName, day: Temporal.PlainDate, weeks: number, firstDay: Weekday): CalendarRange {
    switch (view) {
      case 'month':
        return monthRange(day, firstDay);
      case 'weeks':
        return weeksRange(day, weeks, firstDay, this.#weeks);
      case 'week':
        return weekRange(day, firstDay);
      case 'day':
        return daysRange(day, 1);
      case 'agenda':
        return daysRange(day, AGENDA_DAYS);
    }
  }

  /** The events of a range as the views take them; the same array until something changes. */
  #inViewOf(state: SignedIn, range: CalendarRange, timeZone: string, t: Messages): InView {
    const { session, placing } = this;
    const occurrences = session?.events?.occurrences({ from: range.from, to: range.to, timeZone }) ?? [];
    const { background, birthdays: withBirthdays } = state.calendarPreferences;
    const birthdays = withBirthdays ? session?.contacts?.birthdays({ ...range, preferences: state.contactPreferences, locale: t.locale }) : undefined;
    const of = [occurrences, state.collections, t, placing, background, birthdays];
    if (this.#inView !== undefined && madeFrom(this.#inView, of)) return this.#inView;
    const calendars = new Map(state.collections.map((collection) => [hrefKey(collection.url), collection]));
    const events = occurrences.map((occurrence) => entryOf(occurrence, calendars.get(occurrence.collection), t, { movable: this.#mayChange(occurrence), background: background.includes(occurrence.collection) }));
    const placed = placing === undefined ? events : events.map((entry) => (entry.id === placing.id ? { ...entry, ...placing } : entry));
    const celebrations = (birthdays ?? []).map((birthday) => ({ contact: birthday.contact, entry: birthdayEntryOf(birthday, t) }));
    this.#inView = {
      of,
      occurrences,
      birthdays: new Map(celebrations.map((celebration) => [celebration.entry.id, celebration])),
      entries: [...placed, ...celebrations.map(({ entry }) => entry)],
    };
    return this.#inView;
  }

  /** What the search finds, in the calendars shown; undefined without one. */
  #found(timeZone: string): EventsFound | undefined {
    if (this.search.trim() === '') return undefined;
    // By the minute: what is found stays the same from one drawing to the next.
    const now = Math.floor(Date.now() / 60_000) * 60_000;
    return this.session?.events?.search({ text: this.search, timeZone, now });
  }

  #resultsOf(state: SignedIn, found: EventsFound, t: Messages): Results {
    const { shownResults } = this;
    const { background } = state.calendarPreferences;
    const of = [found, state.collections, t, shownResults, background];
    if (this.#results !== undefined && madeFrom(this.#results, of)) return this.#results;
    const calendars = new Map(state.collections.map((collection) => [hrefKey(collection.url), collection]));
    const coming = found.coming.slice(0, shownResults);
    const past = found.past.slice(0, shownResults);
    const entries = (list: readonly Occurrence[]) => list.map((occurrence) => entryOf(occurrence, calendars.get(occurrence.collection), t, { background: background.includes(occurrence.collection) }));
    this.#results = {
      of,
      found,
      occurrences: [...coming, ...past],
      left: found.coming.length + found.past.length - coming.length - past.length,
      sections: [
        { heading: t.format('calendar.search.coming'), entries: entries(coming) },
        { heading: t.format('calendar.search.past'), entries: entries(past) },
      ],
      text: { ...this.#textOf(t), empty: t.format('calendar.search.none') },
    };
    return this.#results;
  }

  #renderResults({ sections, text, left }: Results, { formats, hourCycle, timeZone }: Display, t: Messages) {
    return html`<calendar-results
        class="view"
        part="view"
        .sections=${sections}
        .locale=${formats.locale}
        .hourCycle=${hourCycle}
        .timeZone=${timeZone}
        .text=${text}
        @calendar-entry-open=${this.#entryOpened}
      ></calendar-results>
      ${left === 0 ? nothing : html`<button type="button" class="more" @click=${() => { this.shownResults += SHOWN_RESULTS; }}>${t.format('calendar.search.more', { count: left })}</button>`}`;
  }

  override render() {
    if (this.#drawn === undefined) return nothing;
    const { state, display, view, day, range, inView, results, title } = this.#drawn;
    const t = this.#messages();
    const preferences = state.calendarPreferences;
    const { formats, timeZone, firstDay } = display;
    const text = this.#textOf(t);
    const found = results?.found;
    const entries = inView?.entries ?? [];
    const loading = !state.eventsLoaded || ((found?.events ?? entries.length) === 0 && state.sync.running && state.sync.lastSuccess === undefined);
    const writable = this.#writable(state);
    return html`<div class=${this.editing === undefined ? 'layout' : 'layout editing'}>
        <search class="search">
          ${icon('search')}
          <input
            type="search"
            aria-label=${t.format('calendar.search')}
            placeholder=${t.format('calendar.search')}
            title=${tipOf(t, this.shortcuts, 'search')}
            aria-keyshortcuts=${keyOf(this.shortcuts, 'search')}
            .value=${this.search}
            @input=${this.#searched}
            @keydown=${this.#searchKey}
          />
        </search>
        <div class="main">
          <div class="toolbar" part="toolbar">
            ${writable.length === 0 ? nothing : html`<button type="button" class="primary new-event" title=${tipOf(t, this.shortcuts, 'new')} aria-keyshortcuts=${keyOf(this.shortcuts, 'new')} @click=${() => { void this.#new(usualTime(day, display, preferences)); }}>${icon('plus')}${t.format('event.new')}</button>`}
            ${found === undefined ? html`<div class="buttons move" role="group" aria-label=${t.format('calendar.move')}>
              <button type="button" class="today" title=${tipOf(t, this.shortcuts, 'today')} aria-keyshortcuts=${keyOf(this.shortcuts, 'today')} @click=${() => { this.#go(Temporal.Now.plainDateISO(timeZone)); }}>${t.format('calendar.today')}</button>
              <button type="button" class="quiet only-icon earlier" aria-label=${t.format('calendar.earlier')} title=${tipOf(t, this.shortcuts, 'earlier', t.format('calendar.earlier'))} aria-keyshortcuts=${keyOf(this.shortcuts, 'earlier')} @click=${() => { this.#page(view, day, -1); }}>
                ${icon('previous')}
              </button>
              <button type="button" class="quiet only-icon later" aria-label=${t.format('calendar.later')} title=${tipOf(t, this.shortcuts, 'later', t.format('calendar.later'))} aria-keyshortcuts=${keyOf(this.shortcuts, 'later')} @click=${() => { this.#page(view, day, 1); }}>
                ${icon('next')}
              </button>
              <button type="button" class="quiet only-icon choose-date" popovertarget="picker" @focusout=${closeBehindFocus} aria-label=${t.format('calendar.picker')} title=${t.format('calendar.picker')}>
                ${icon('calendar')}
              </button>
            </div>` : html`<div class="buttons">
              <button type="button" class="leave-search" @click=${this.#leaveSearch}>${t.format('calendar.search.back')}</button>
              ${found.events === 0 ? nothing : html`<button type="button" class="quiet export-found" title=${t.format('calendar.search.export.hint')} aria-disabled=${this.working === 'no' ? 'false' : 'true'} @click=${() => { void this.#exportFound(found); }}>${icon('export')}${t.format('calendar.search.export')}</button>`}
            </div>`}
            <h2>${title}</h2>${this.#said.region()}
            ${found === undefined ? html`<div class="segments" role="group" aria-label=${t.format('calendar.view')}>
              ${VIEWS.map(
                (name) =>
                  html`<button type="button" class=${`quiet view-${name}`} aria-pressed=${name === view} title=${tipOf(t, this.shortcuts, name)} aria-keyshortcuts=${keyOf(this.shortcuts, name)} @click=${() => { this.#choose(name); }}>
                    ${t.format(`calendar.view.${name}`)}
                  </button>`,
              )}
            </div>` : nothing}
            <button type="button" class="quiet only-icon show-options" popovertarget="display-options" @focusout=${closeBehindFocus} aria-label=${t.format('calendar.options')} title=${t.format('calendar.options')}>
              ${icon('options')}
            </button>
            <div id="display-options" class="dropdown" popover role="group" aria-label=${t.format('calendar.options')} @beforetoggle=${this.#optionsToggled} @focusout=${closeBehindFocus}>
              ${this.options ? this.#options(t, state, display) : nothing}
            </div>
            <slot name="toolbar"></slot>
          </div>
          ${timeZone === browserTimeZone() ? nothing : html`<p class="zone">${t.format('calendar.zone', { zone: timeZone })}</p>`}
          ${this.#unreadable(state, found === undefined ? { from: range.from, to: range.to, timeZone } : undefined, t)}
          ${telling(loading ? t.format('calendar.loading') : nothing)}
          ${state.collections.some(({ eventCalendar }) => eventCalendar) ? nothing : html`<div class="first"><p>${t.format('collections.empty.calendar')}</p><slot name="first"></slot></div>`}
          ${loading
            ? nothing
            : results !== undefined
              ? this.#renderResults(results, display, t)
              : this.#renderView(view, day, range, entries, display, { from: preferences.businessFrom, to: preferences.businessTo }, text, writable.length > 0)}
          ${noticePanel(t, this, this.#undo)}
        </div>
        ${this.editing === undefined
          ? nothing
          : html`<div class="editor pane" part="editor">
              <nm-event-editor
                .session=${this.session}
                .messages=${this.messages}
                .task=${this.editing}
                .locale=${formats.locale}
                .hourCycle=${display.hourCycle}
                .timeZone=${timeZone}
                .firstDay=${firstDay}
                @nm-event-saved=${this.#saved}
                @nm-event-closed=${this.#left}
              ></nm-event-editor>
            </div>`}
        <section class="side" aria-label=${t.format('calendar.side')}>
          <div class="picker" id="picker" popover @focusout=${closeBehindFocus}>
            <calendar-picker
              .day=${day}
              .range=${range}
              .firstDay=${firstDay}
              .locale=${formats.locale}
              .timeZone=${timeZone}
              .text=${text}
              @calendar-day-change=${this.#picked}
            ></calendar-picker>
          </div>
          <slot name="side"></slot>
        </section>
      </div>
      ${this.#dialog(t, state, display)}`;
  }

  #renderView(
    view: CalendarViewName,
    day: Temporal.PlainDate,
    range: CalendarRange,
    entries: readonly CalendarEntry[],
    { formats, hourCycle, timeZone, weekend }: Display,
    businessHours: BusinessHours,
    text: CalendarText,
    creatable: boolean,
  ) {
    const days = range.from.until(range.to).days;
    switch (view) {
      case 'month':
      case 'weeks':
        return html`<calendar-weeks
          class="view"
          part="view"
          .entries=${entries}
          .day=${day}
          .from=${range.from}
          .weeks=${days / 7}
          .month=${view === 'month' ? day : undefined}
          .weekend=${weekend}
          .locale=${formats.locale}
          .hourCycle=${hourCycle}
          .timeZone=${timeZone}
          .text=${text}
          ?creatable=${creatable}
          @calendar-day-change=${this.#moved}
          @calendar-day-open=${this.#dayOpened}
          @calendar-entry-open=${this.#entryOpened}
          @calendar-entry-move=${this.#entryMoved}
          @calendar-entry-create=${this.#entryDrawn}
        ></calendar-weeks>`;
      case 'week':
      case 'day':
        return html`<calendar-days
          class="view"
          part="view"
          .entries=${entries}
          .day=${day}
          .from=${range.from}
          .days=${days}
          .weekend=${weekend}
          .businessHours=${businessHours}
          .locale=${formats.locale}
          .hourCycle=${hourCycle}
          .timeZone=${timeZone}
          .text=${text}
          ?creatable=${creatable}
          @calendar-day-change=${this.#moved}
          @calendar-day-open=${this.#dayOpened}
          @calendar-entry-open=${this.#entryOpened}
          @calendar-entry-move=${this.#entryMoved}
          @calendar-entry-create=${this.#entryDrawn}
        ></calendar-days>`;
      case 'agenda':
        return html`<calendar-agenda
          class="view"
          part="view"
          .entries=${entries}
          .day=${day}
          .from=${range.from}
          .days=${days}
          .locale=${formats.locale}
          .hourCycle=${hourCycle}
          .timeZone=${timeZone}
          .text=${text}
          @calendar-entry-open=${this.#entryOpened}
        ></calendar-agenda>`;
    }
  }

  /** Events that cannot be read, or not computed for the days shown, are counted, not silently left out. */
  #unreadable(state: SignedIn, shown: EventQuery | undefined, t: Messages) {
    const events = this.session?.events;
    if (events === undefined) return nothing;
    return sortCollections(state.collections, t.locale).map((collection) => {
      const count = events.unreadable(hrefKey(collection.url), shown).length;
      return count === 0 ? nothing : html`<p class="unreadable">${t.format('calendar.unreadable', { count, name: collectionName(collection) })}</p>`;
    });
  }

  /** The event opened, or a question about it: one dialog, so that Escape always leaves both. For a birthday, whom to wish it to (R-DATA-72). */
  #dialog(t: Messages, state: SignedIn, display: Display) {
    const { opened, question, celebrated, card } = this;
    const { formats, hourCycle, timeZone } = display;
    if (celebrated !== undefined) {
      const { contact, entry } = celebrated;
      return html`<dialog closedby="any" aria-label=${formats.list([entry.title, formats.when(entry, { year: true })])} @cancel=${this.#close} @close=${this.#closed}>
        <div class="event-actions">${this.#opening(t, contact)} ${this.#closing(t)}</div>
        ${this.#cardView(contact)}
      </dialog>`;
    }
    if (opened === undefined) return nothing;
    const calendar = state.collections.find((collection) => hrefKey(collection.url) === opened.collection);
    // The name says when, since the focus goes to the buttons.
    const label = formats.list([this.#nameOf(opened, t), formats.when(entryOf(opened, calendar, t), { year: true })]);
    return html`<dialog closedby="any" aria-label=${label} @cancel=${this.#close} @close=${this.#closed}>
      ${card === undefined ? nothing : this.#cardPane(t, state, card)}
      ${question === undefined
        ? html`<div class="about" ?hidden=${card !== undefined}>${this.#actions(t, state, opened)}
            <nm-event-view
              .session=${this.session}
              .messages=${this.messages}
              .occurrence=${opened}
              .locale=${formats.locale}
              .hourCycle=${hourCycle}
              .timeZone=${timeZone}
              .withCards=${true}
              .withContacts=${this.withContacts}
              @nm-card-request=${this.#cardAsked}
              @nm-contact-request=${this.#close}
            ></nm-event-view></div>`
        : html`<div class=${`question ${question.kind}`} role="group" aria-labelledby="question" aria-describedby=${question.kind === 'place' && question.partial !== undefined ? 'partial' : nothing}>${this.#question(t, state, opened, question, formats)}</div>`}
    </dialog>`;
  }

  /** The card of somebody of the event, in its place: the event is there again behind it. */
  #cardPane(t: Messages, state: SignedIn, contact: string) {
    const entry = this.session?.contacts?.get(contact);
    const name = entry === undefined ? undefined : displayName(entry, state.contactPreferences.nameOrder);
    return html`<div class="event-actions" role="group" aria-label=${name ?? t.format('contact-list.no-name')}>
        <button type="button" class="back-to-event" autofocus @click=${this.#leaveCard}>${icon('previous')}${t.format('event.card.back')}</button>
        ${this.#opening(t, contact)} ${this.#closing(t)}
      </div>
      ${this.#cardView(contact)}`;
  }

  #cardView(contact: string) {
    return html`<nm-contact-view .session=${this.session} .messages=${this.messages} .mapLinks=${this.mapLinks} .locale=${this.locale} .contact=${contact}></nm-contact-view>`;
  }

  /** From a card to where it can be changed, if the host has such a place. */
  #opening(t: Messages, contact: string) {
    if (!this.withContacts) return nothing;
    return html`<button type="button" class="quiet open-contact" @click=${() => { this.#close(); requestContact(this, { contact }); }}>${t.format('event.card.open')}</button>`;
  }

  async #cardAsked(event: CustomEvent<CardRequestDetail>): Promise<void> {
    this.#cardFrom = (event.currentTarget as NmEventView).shadowRoot?.activeElement as HTMLElement | undefined;
    const { opened } = this;
    await letGo();
    if (this.opened === opened) this.card = event.detail.contact;
  }

  async #leaveCard(): Promise<void> {
    this.card = undefined;
    await this.updateComplete;
    this.#cardFrom?.focus();
  }

  /** The name of an event that may be written, or was found: never one known by its time alone. */
  #nameOf(occurrence: Occurrence, t: Messages): string {
    return titleOf(occurrence.summary, undefined, t);
  }

  #calendarName(state: SignedIn, key: string): string {
    const calendar = state.collections.find((collection) => hrefKey(collection.url) === key);
    return calendar === undefined ? '' : collectionName(calendar);
  }

  /** The calendars that events may be written to, in their order. */
  #writable(state: SignedIn): readonly CollectionInfo[] {
    return sortCollections(
      state.collections.filter((collection) => collection.eventCalendar && this.session?.canWrite(hrefKey(collection.url)) === true),
      this.#messages().locale,
    );
  }

  /** Whether the event may be written at all (R-DATA-22, 5.4). */
  #mayChange({ collection, resource }: Occurrence): boolean {
    const session = this.session;
    return session?.canWrite(collection) === true && session.events?.get(collection, resource)?.foreign !== true;
  }

  /** The options are drawn while they are shown: the time zones are many. */
  #optionsToggled(event: ToggleEvent): void {
    this.options = event.newState === 'open';
  }

  /** What can be done with the event opened. What may not be changed offers nothing of it (5.4). */
  #actions(t: Messages, state: SignedIn, occurrence: Occurrence) {
    const writable = this.#mayChange(occurrence);
    // Of a time when someone else is busy, there is nothing to copy or to keep (R-DATA-71).
    const known = state.collections.find(({ url }) => hrefKey(url) === occurrence.collection)?.busyOnly !== true;
    const movable = writable && (this.session?.moveTargets(occurrence.collection).length ?? 0) > 0;
    const button = (kind: Action, label: string, rank = 'quiet', hint?: string) => html`<button type="button" class=${`${rank} ${kind}`} title=${kind === 'edit' || kind === 'delete' ? tipOf(t, this.shortcuts, kind) : (hint ?? nothing)} aria-keyshortcuts=${kind === 'edit' || kind === 'delete' ? keyOf(this.shortcuts, kind) : nothing} @click=${() => { void this.#ask(kind); }}>${label}</button>`;
    return html`<div class="event-actions" role="group" aria-label=${t.format('event.actions')}>
      ${this.search.trim() === '' ? nothing : html`<button type="button" class="quiet show" @click=${() => { void this.#showInCalendar(occurrence); }}>${t.format('calendar.search.show')}</button>`}
      ${writable ? button('edit', t.format('event.edit'), 'primary') : nothing}
      ${known && this.#writable(state).length > 0 ? button('copy', t.format('event.duplicate')) : nothing}
      ${movable ? button('move', t.format('event.move'), 'quiet', t.format('event.move.hint')) : nothing}
      ${known ? html`<button type="button" class="quiet export" title=${t.format('event.export.hint')} @click=${() => { void this.#export(occurrence); }}>${t.format('event.export')}</button>` : nothing}
      ${writable ? button('delete', t.format('event.delete'), 'quiet danger') : nothing}
      ${this.#closing(t)}
    </div>`;
  }

  #closing(t: Messages) {
    return html`<button type="button" class="quiet only-icon close" autofocus aria-label=${t.format('event-view.close')} title=${t.format('event-view.close')} @click=${this.#close}>${icon('close')}</button>`;
  }

  #question(t: Messages, state: SignedIn, opened: Occurrence, question: Question, formats: Formats) {
    const name = this.#nameOf(opened, t);
    const calendar = this.#calendarName(state, opened.collection);
    const { change } = question;
    switch (question.kind) {
      case 'edit':
      case 'copy': {
        const { kind, scopes } = question;
        const label = (scope: EditScope) => t.format(kind === 'edit' ? `event.scope.${scope}` : scope === 'this' ? 'event.duplicate.this' : 'event.duplicate.all');
        return html`<p id="question">${t.format(kind === 'edit' ? 'event.edit.question' : 'event.duplicate.question', { name })}</p>
          <div class="buttons scopes">
            ${scopes.map(
              (scope, index) =>
                html`<button type="button" class=${scope} ?autofocus=${index === 0} @click=${() => { void this.#edit(kind, change, scope); }}>${label(scope)}</button>`,
            )}
          </div>
          <div class="buttons"><button type="button" class="back" @click=${this.#back}>${t.format('event.back')}</button></div>`;
      }
      case 'delete': {
        const { notified, scopes } = change;
        const asking = this.schedules === 'asking';
        const invited = notified?.as === 'attendee';
        return html`<p id="question">${t.format('event.delete.question', { name, calendar })}</p>
          ${scopes.length < 2
            ? nothing
            : html`<fieldset>
                <legend>${t.format('event.delete.which')}</legend>
                ${scopes.map(
                  (scope) =>
                    html`<label
                      ><input type="radio" name="scope" value=${scope} .checked=${scope === question.scope} @change=${() => { this.question = { ...question, scope }; }} />${t.format(`event.scope.${scope}`)}</label
                    >`,
                )}
              </fieldset>`}
          ${invited && !asking && this.schedules !== false ? nothing : this.#scheduling(change, t, formats)}
          ${invited && !asking && this.schedules !== false
            ? html`<label class="check"
                ><input type="checkbox" class="reply" .checked=${question.reply} @change=${(event: Event) => { this.question = { ...question, reply: (event.target as HTMLInputElement).checked }; }} />${t.format(
                  'event.delete.reply',
                  { people: formats.list(notified.people.map((person) => person.name)) },
                )}</label
              >`
            : nothing}
          <div class="buttons">
            <button type="button" class="primary danger confirm" @click=${() => { void this.#delete(question); }}>${t.format('event.delete.confirm')}</button>
            <button type="button" class="back" autofocus @click=${this.#back}>${t.format('event.delete.cancel')}</button>
          </div>`;
      }
      case 'move': {
        const targets = sortCollections(this.session?.moveTargets(change.collection) ?? [], t.locale);
        return html`<p id="question">${t.format('event.move.question', { name, calendar })} ${opened.recurring ? t.format('event.move.all') : nothing}</p>
          <label
            >${t.format('event.move.target')}
            <select class="target" autofocus @change=${(event: Event) => { this.question = { ...question, target: (event.target as HTMLSelectElement).value }; }}>
              ${targets.map((target) => this.#option(hrefKey(target.url), collectionName(target), hrefKey(target.url) === question.target))}
            </select></label
          >
          <div class="buttons">
            <button type="button" class="primary confirm" @click=${() => { void this.#move(question); }}>${t.format('event.move.confirm')}</button>
            <button type="button" class="back" @click=${this.#back}>${t.format('event.move.cancel')}</button>
          </div>`;
      }
      case 'place': {
        const { edits, partial } = question;
        const repeats = change.scopes.length > 1;
        return html`<p id="question">${t.format('event.place.question', { name, when: formats.when(question.to) })}</p>
          ${partial === undefined ? nothing : html`<p id="partial" class="alert">${t.format('event.place.partial')}</p>`} ${edits.length > 1 ? html`<p>${t.format('event.place.repeats')}</p>` : nothing}
          ${edits.some(({ operations }) => operations.some(({ kind }) => kind === 'person')) ? html`<p class="again">${t.format('event-editor.person.again')}</p>` : nothing}
          ${this.#scheduling(change, t, formats)}
          <div class=${repeats ? 'buttons scopes' : 'buttons'}>
            ${edits.map(
              (edit, index) => html`<button
                  type="button"
                  class=${repeats ? edit.scope : `primary ${edit.scope}`}
                  ?autofocus=${index === 0}
                  aria-describedby=${edit.drops > 0 ? `drops-${edit.scope}` : nothing}
                  @click=${() => { void this.#place(opened, question, edit); }}
                >
                  ${t.format(repeats ? `event.scope.${edit.scope}` : 'event.place.confirm')}
                </button>
                ${edit.drops > 0 ? html`<span class="drops" id=${`drops-${edit.scope}`}>${t.format('event.place.drops', { count: edit.drops })}</span>` : nothing}`,
            )}
          </div>
          <div class="buttons"><button type="button" class="back" @click=${this.#close}>${t.format('event.place.cancel')}</button></div>`;
      }
    }
  }

  /** Whom the server tells of a change (R-PROTO-38). */
  #scheduling({ notified }: EventChange, t: Messages, formats: Formats) {
    if (notified === undefined) return nothing;
    return telling(this.schedules === 'asking' ? t.format('scheduling.asking') : schedulingText(notified, this.schedules, t, formats), { name: 'scheduling' });
  }

  // ----- Moving about -----

  /** Shows a day, and so leaves the search. */
  #go(day: Temporal.PlainDate): void {
    this.day = day;
    this.search = '';
    this.dispatchEvent(new CustomEvent<DayChangeDetail>('nm-day-change', { detail: { day }, bubbles: true, composed: true }));
  }

  /** One screen earlier or later. */
  #page(view: CalendarViewName, day: Temporal.PlainDate, direction: 1 | -1): void {
    if (view === 'month') {
      this.#go(day.add({ months: direction }));
      return;
    }
    const weeks = this.#weeks;
    const shown = view === 'weeks' && weeks !== undefined ? weeks.from.until(weeks.to).days : { weeks: 7, week: 7, day: 1, agenda: AGENDA_DAYS }[view];
    const days = shown * direction;
    // The weeks move with the day, which keeps its place among them.
    if (view === 'weeks' && weeks !== undefined) this.#weeks = { from: weeks.from.add({ days }), to: weeks.to.add({ days }) };
    this.#go(day.add({ days }));
  }

  /** Changes the view, and starts the next visit with it where there is as much room. */
  #choose(view: CalendarViewName): void {
    if (view !== 'weeks') this.#weeks = undefined;
    this.chosen = view;
    this.#prefer(this.narrow ? { narrowView: view } : { view });
  }

  #moved(event: CustomEvent<CalendarDayDetail>): void {
    this.#go(event.detail.day);
  }

  #picked(event: CustomEvent<CalendarDayDetail>): void {
    this.#go(event.detail.day);
    const picker = this.renderRoot.querySelector<HTMLElement>('#picker:popover-open');
    picker?.hidePopover();
  }

  /** A day alone, for this visit: it is not a change of the usual view. */
  async #dayOpened(event: CustomEvent<CalendarDayDetail>): Promise<void> {
    const { day } = event.detail;
    this.chosen = 'day';
    this.#go(day);
    await this.updateComplete;
    // What opened the day went with the other view.
    await this.#viewElement()?.focusDay();
  }

  // ----- The search (5.1) -----

  #searched(event: Event): void {
    this.search = (event.target as HTMLInputElement).value;
    this.shownResults = SHOWN_RESULTS;
  }

  #searchKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing || this.search === '') return;
    if (event.key === 'Escape') {
      // Not every browser empties the field by itself.
      event.preventDefault();
      this.search = '';
    } else if ((event.key === 'Enter' || event.key === 'ArrowDown') && this.search.trim() !== '') {
      const [first] = this.#occurrences;
      event.preventDefault();
      if (first !== undefined) this.#viewElement()?.focusEntry(first.id);
    }
  }

  /** Back to the days shown before. */
  async #leaveSearch(): Promise<void> {
    this.search = '';
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('input[type="search"]')?.focus();
  }

  /**
   * Shows an event that the host knows of, from a reminder for instance: the
   * days around it, then the event itself. The host first asks
   * (`requestLeave`) whether an editor may be left.
   */
  async showEvent(occurrence: Occurrence): Promise<void> {
    this.search = '';
    this.notice = undefined;
    await this.updateComplete;
    await this.#showInCalendar(occurrence);
    this.opened = occurrence;
  }

  /**
   * Searches for what the host gives, the address of somebody for instance.
   * The host first asks (`requestLeave`) whether an editor may be left.
   */
  async searchFor(text: string): Promise<void> {
    this.#close();
    this.notice = undefined;
    this.search = text;
    this.shownResults = SHOWN_RESULTS;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('input[type="search"]')?.focus();
  }

  /**
   * Opens the editor of a new event, today, with people already invited. The
   * host first asks (`requestLeave`) whether another editor may be left.
   */
  async newEvent(people: readonly CalendarUser[]): Promise<void> {
    await this.updateComplete;
    if (this.#drawn === undefined) return;
    const { state, display } = this.#drawn;
    const today = Temporal.Now.plainDateISO(display.timeZone);
    this.#go(today);
    await this.#new(usualTime(today, display, state.calendarPreferences), people);
  }

  /** From an event found to its place in the calendar. */
  async #showInCalendar({ id, start }: Occurrence): Promise<void> {
    this.#close();
    this.#go(start.toPlainDate());
    if (await this.#focusEntry(id)) return;
    // Among those that a full day of a month only counts: the day alone has room for all.
    this.chosen = 'day';
    await this.#focusView(id);
  }

  /** Exports the events found, each with all its occurrences (R-DATA-50). */
  async #exportFound({ coming, past }: EventsFound): Promise<void> {
    const { session } = this;
    if (session === undefined || this.working !== 'no') return;
    const items = new Map([...coming, ...past].map(({ collection, resource }) => [resource, { collection, id: resource }]));
    this.notice = undefined;
    await operate(this, async () => {
      this.notice = saveExport(await session.exportItems('calendar', [...items.values()]), 'calendar', this.#messages().format('calendar.label'));
    });
  }

  #entryOpened(event: CustomEvent<CalendarEntryDetail>): void {
    this.notice = undefined;
    this.question = undefined;
    this.card = undefined;
    this.celebrated = this.#drawn?.inView?.birthdays.get(event.detail.id);
    this.opened = this.#occurrences.find((occurrence) => occurrence.id === event.detail.id);
  }

  /**
   * Closes the event at once: a dialog says that it closed in a later task,
   * when another entry may have been opened, or the view drawn again.
   * `close()` comes first: it gives the focus back, which removal does not.
   */
  #close(): void {
    const id = this.opened?.id ?? this.celebrated?.entry.id;
    // Without an answer, the entry goes back to where it was.
    if (this.question?.kind === 'place') this.placing = undefined;
    this.renderRoot.querySelector('dialog')?.close();
    this.opened = undefined;
    this.celebrated = undefined;
    this.card = undefined;
    this.question = undefined;
    // The browser gives the focus back to nothing when the view was drawn anew, without that entry, behind the event.
    if (id !== undefined) void this.#focusView(id);
  }

  /** Closed otherwise than by the user: that of an earlier event says nothing of the one now open. */
  #closed(event: Event): void {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog?.open === false && event.currentTarget === dialog) this.#close();
  }

  // ----- Creating and changing events (M6) -----

  /** From a question back to the event. */
  #back(): void {
    this.question = undefined;
  }

  /** Reads the event opened to change it, then asks what must be asked first. */
  async #ask(kind: Action): Promise<void> {
    const { session, opened } = this;
    if (session === undefined || opened === undefined) return;
    let change: EventChange | undefined;
    let refusal: Notice | undefined;
    try {
      const start = await session.startEventChange(opened, kind === 'copy' ? 'copy' : 'change');
      if (start.status === 'refused') refusal = { message: `event.refused.${start.reason}`, alert: true };
      else ({ change } = start);
    } catch (error) {
      refusal = failureNotice(error);
    }
    if (this.opened !== opened) return;
    if (change === undefined) {
      this.#close();
      this.notice = refusal;
      return;
    }
    const [narrowest = 'all'] = change.scopes;
    switch (kind) {
      case 'edit':
      case 'copy': {
        // Copying "this and the following" would be a series that begins in the middle of another.
        const scopes = kind === 'copy' ? change.scopes.filter((scope) => scope !== 'following') : change.scopes;
        if (scopes.length > 1) this.question = { kind, change, scopes };
        else await this.#edit(kind, change, narrowest);
        return;
      }
      case 'delete':
        this.question = { kind, change, scope: narrowest, reply: true };
        await this.#askSchedules(session, change);
        return;
      case 'move': {
        const [target] = sortCollections(session.moveTargets(change.collection), this.#messages().locale);
        if (target !== undefined) this.question = { kind, change, target: hrefKey(target.url) };
        return;
      }
    }
  }

  /** Exports the event opened, with all its occurrences (R-DATA-50); it may be read-only. */
  async #export(occurrence: Occurrence): Promise<void> {
    const { session } = this;
    if (session === undefined) return;
    this.#close();
    this.notice = undefined;
    await operate(this, async () => {
      const { collection, resource } = occurrence;
      this.notice = saveExport(await session.exportItems('calendar', [{ collection, id: resource }]), 'calendar', this.#nameOf(occurrence, this.#messages()));
    });
  }

  /** Learns whether the server tells people by itself, when there are some (R-PROTO-38). */
  async #askSchedules(session: Session, { notified }: EventChange): Promise<void> {
    if (notified === undefined) return;
    this.schedules = 'asking';
    this.schedules = await session.schedules();
  }

  /** Where a new event goes until the user says otherwise: where the last one went, if that calendar is shown, else to the first one shown. */
  #usualCalendar(): string | undefined {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return undefined;
    const writable = this.#writable(state);
    const shown = writable.filter((collection) => isShown(state.shown, collection));
    const calendar = shown.find((collection) => hrefKey(collection.url) === state.calendarPreferences.newEventCalendar) ?? shown[0] ?? writable[0];
    return calendar && hrefKey(calendar.url);
  }

  async #new(time: DraftTime, people: readonly CalendarUser[] = []): Promise<void> {
    const collection = this.#usualCalendar();
    if (collection === undefined) return;
    // What the save of another event under way says then stays there.
    this.notice = undefined;
    if (!(await this.requestLeave())) return;
    this.#returnTo = undefined;
    this.#changed = undefined;
    this.editing = { kind: 'new', collection, time, people };
  }

  /** The user drew a new event in the view (5.1): the editor opens with its time. */
  #entryDrawn(event: CustomEvent<CalendarPlacement>): void {
    const { start, end, allDay } = event.detail;
    if (this.#drawn === undefined) return;
    const { state, display, view } = this.#drawn;
    // One day of a view without hours says nothing of the hours: the event gets the usual ones.
    const dayAlone = (view === 'month' || view === 'weeks') && end.equals(start.add({ days: 1 }));
    const zone = draftZone(display.timeZone);
    void this.#new(dayAlone ? usualTime(start.toPlainDate(), display, state.calendarPreferences) : { allDay, start, end, startZone: zone, endZone: zone });
  }

  /** Opens the editor, once the user agrees to lose the changes of the one already open. */
  async #edit(kind: 'edit' | 'copy', change: EventChange, scope: EditScope): Promise<void> {
    const { opened } = this;
    this.#close();
    // What the save of another event under way says then stays there.
    this.notice = undefined;
    if (!(await this.requestLeave())) return;
    this.#returnTo = opened?.id;
    this.#changed = opened;
    if (kind === 'edit') {
      this.editing = { kind, change, scope };
      return;
    }
    const collection = this.session?.canWrite(change.collection) === true ? change.collection : this.#usualCalendar();
    if (collection !== undefined) this.editing = { kind, change, scope, collection };
  }

  async #delete({ change, scope, reply }: Extract<Question, { kind: 'delete' }>): Promise<void> {
    const { session, opened } = this;
    if (session === undefined || opened === undefined) return;
    const name = this.#nameOf(opened, this.#messages());
    this.#close();
    this.notice = undefined;
    this.#changed = opened;
    await operate(this, async () => {
      const outcome = await session.deleteEvent(change, scope, change.notified?.as === 'attendee' && !reply ? { scheduleReply: false } : {});
      if (outcome.status === 'changed') {
        // Nothing deleted: the calendar shows the newer version (R-UX-7).
        this.notice = { message: 'event.delete.changed', alert: true };
      } else {
        const some = outcome.status === 'saved' && scope !== 'all' ? (`event.deleted.${scope}` as const) : 'event.deleted';
        this.notice = { message: some, args: { name }, alert: false, undo: outcome.change };
      }
    });
    await this.#focusView(opened.id);
  }

  /** Moves the event, all its occurrences with it, to the chosen calendar (R-PROTO-34). */
  async #move({ change, target }: Extract<Question, { kind: 'move' }>): Promise<void> {
    const { session, opened } = this;
    const state = this.#state.state;
    if (session === undefined || opened === undefined || state?.status !== 'signed-in') return;
    const name = this.#nameOf(opened, this.#messages());
    const calendar = this.#calendarName(state, change.collection);
    const targetName = this.#calendarName(state, target);
    this.#close();
    this.notice = undefined;
    await operate(
      this,
      async () => {
        const outcome = await session.moveEvent(change, target);
        switch (outcome.status) {
          case 'moved': {
            const listed = session.events?.get(target, hrefKey(writtenUrl(outcome.written))) !== undefined;
            this.notice = { message: listed ? 'event.moved' : 'event.moved.hidden', args: { name, calendar: targetName }, alert: false };
            return;
          }
          case 'copied':
            this.notice = { message: 'event.move.copied', args: { name, target: targetName, calendar }, error: outcome.cause, alert: true };
            return;
          case 'changed':
            this.notice = { message: 'event.move.changed', alert: true };
            return;
          case 'gone':
            this.notice = { message: 'event.move.gone', alert: true };
            return;
        }
      },
      (failure) => (failure.kind === 'conflict' ? { message: 'event.move.refused', args: { target: targetName }, error: failure, alert: true } : undefined),
    );
    await this.#focusView(opened.id);
  }

  /**
   * The user left an entry elsewhere in the view, or changed its length
   * (5.1): it is drawn there at once, and written once what must be asked is.
   */
  async #entryMoved(event: CustomEvent<CalendarMoveDetail>): Promise<void> {
    const { session } = this;
    const { id, start, end, allDay } = event.detail;
    const occurrence = this.#occurrences.find((candidate) => candidate.id === id);
    const timeZone = this.#drawn?.display.timeZone;
    if (session === undefined || occurrence === undefined || timeZone === undefined) return;
    if (this.placing !== undefined || this.working !== 'no') {
      this.notice = { message: 'event.place.busy', alert: true };
      return;
    }
    const to: CalendarPlacement = { start, end, allDay };
    this.notice = undefined;
    this.placing = { id, ...to };
    let question: PlaceQuestion | undefined;
    try {
      question = await this.#placeQuestion(session, occurrence, to, timeZone);
    } catch (error) {
      this.notice = failureNotice(error);
    }
    const [only] = question?.edits ?? [];
    if (question === undefined || only === undefined) {
      // Nothing to write: the entry goes back to where it was.
      this.placing = undefined;
      return;
    }
    if (question.edits.length === 1 && question.change.notified === undefined) {
      await this.#place(occurrence, question, only);
      return;
    }
    this.opened = occurrence;
    this.question = question;
    await this.#askSchedules(session, question.change);
  }

  /** What can be written for an entry left elsewhere; `undefined`, with a notice that says why, when it may not be. */
  async #placeQuestion(session: Session, occurrence: Occurrence, to: CalendarPlacement, timeZone: string): Promise<PlaceQuestion | undefined> {
    const opening = await session.startEventChange(occurrence);
    // When it takes place is the organiser's to say (R-DATA-29).
    if (opening.status === 'refused' || opening.change.role === 'attendee') {
      this.notice = {
        message: opening.status === 'refused' ? `event.refused.${opening.reason}` : 'event.place.organizer',
        args: { name: this.#nameOf(occurrence, this.#messages()) },
        alert: true,
      };
      return undefined;
    }
    const { change } = opening;
    const edits = session.placeEvent(change, occurrence, { ...to, timeZone }).filter(({ operations }) => operations.length > 0);
    return { kind: 'place', change, to, edits, splitUid: crypto.randomUUID() };
  }

  /** Writes where the user left an entry, for the occurrences that they chose. */
  async #place(occurrence: Occurrence, question: PlaceQuestion, edit: PlacedEdit): Promise<void> {
    const { session } = this;
    const formats = this.#drawn?.display.formats;
    if (session === undefined || formats === undefined) return;
    const { change, to, splitUid } = question;
    const { scope, operations, drops } = edit;
    const { uid, original, collection } = change;
    const args = { name: this.#nameOf(occurrence, this.#messages()), when: formats.when(to) };
    this.#close();
    this.notice = undefined;
    this.placing = { id: occurrence.id, ...to };
    this.#changed = occurrence;
    let { resource } = occurrence;
    let unfinished: PlaceQuestion | undefined;
    await operate(this, async () => {
      const outcome = await session.saveEvent(collection, { base: change.object, target: { uid, original, scope }, operations, splitUid, mayDrop: drops });
      switch (outcome.status) {
        case 'saved': {
          const written = outcome.created ?? outcome.written;
          resource = hrefKey(writtenUrl(written));
          const placed = change.scopes.length > 1 ? (`event.placed.${scope}` as const) : 'event.placed';
          const stale = written.status === 'stale' || outcome.written.status === 'stale';
          this.notice = { message: stale ? 'event.saved.stale' : outcome.merged ? 'event.saved.merged' : placed, args, alert: false, undo: outcome.change };
          return;
        }
        case 'partial':
          unfinished = { ...question, edits: [edit], partial: outcome.cause };
          return;
        case 'foreign':
          this.notice = { message: 'event.refused.foreign', alert: true };
          break;
        case 'gone':
        case 'deleted':
          this.notice = { message: 'event.refused.missing', alert: true };
          break;
        case 'conflict':
        case 'drops':
          // Nothing written: a gesture is soon made again, on the newer version (R-UX-6, R-UX-7).
          this.notice = { message: 'event.place.changed', alert: true };
          break;
      }
      await session.refresh();
    });
    if (unfinished !== undefined) {
      this.opened = occurrence;
      this.question = unfinished;
      return;
    }
    this.placing = undefined;
    await this.updateComplete;
    const moved = this.#occurrences.find((candidate) => candidate.resource === resource && candidate.start.equals(to.start));
    await this.#focusView((moved ?? occurrence).id);
  }

  async #saved(event: CustomEvent<EventSavedDetail>): Promise<void> {
    const { collection, resource, created, merged, stale, change, day } = event.detail;
    const state = this.#state.state;
    this.editing = undefined;
    if (state?.status !== 'signed-in') return;
    const calendar = this.#calendarName(state, collection);
    const shown = state.collections.some((candidate) => hrefKey(candidate.url) === collection && isShown(state.shown, candidate));
    if (created && collection !== state.calendarPreferences.newEventCalendar) this.#prefer({ newEventCalendar: collection });
    this.notice = {
      message: stale && shown ? 'event.saved.stale' : created ? (shown ? 'event.created' : 'event.created.hidden') : merged ? 'event.saved.merged' : 'event.saved',
      args: { calendar },
      alert: false,
      undo: change,
    };
    await this.updateComplete;
    // The calendar goes where the event went, unless it is in sight.
    if (shown && !stale && !this.#occurrences.some((occurrence) => occurrence.resource === resource)) {
      this.#go(day);
      await this.updateComplete;
    }
    const own = this.#occurrences.filter((occurrence) => occurrence.resource === resource);
    await this.#focusView((own.find((occurrence) => occurrence.start.toPlainDate().equals(day)) ?? own[0])?.id);
  }

  /** The event is back as it was, in the place where the user changed it: the calendar goes there, unless it is in sight. */
  async #undone(undone: boolean): Promise<void> {
    const changed = this.#changed;
    await this.updateComplete;
    if (undone && changed !== undefined && !this.#occurrences.some(({ id }) => id === changed.id)) this.#go(changed.start.toPlainDate());
    await this.#focusView(changed?.id);
  }

  /** The editor was left without saving. */
  async #left(): Promise<void> {
    const { editing } = this;
    const back = this.#returnTo;
    // First where the focus goes back to, where it stands beside the form, and then the end of the form (`letGo`).
    if (back === undefined || !(await this.#focusEntry(back))) this.renderRoot.querySelector<HTMLElement>('.new-event')?.focus();
    await described();
    // Meanwhile the user may have opened another form, or a menu of the page, which keeps the focus.
    if (this.editing !== editing) return;
    this.editing = undefined;
    await this.updateComplete;
    if (focusedElement() === null) await this.#focusView(back);
  }

  /** Does what the button of a command does, for a host that has keys for them (R-UX-16); false when that button is not there to be pressed. */
  command(command: Command): boolean {
    const dialog = this.renderRoot.querySelector('dialog');
    if (command === 'search') return dialog === null && enter(this.renderRoot.querySelector('.search input'));
    if (command === 'cancel') return dialog === null && this.renderRoot.querySelector<NmEventEditor>('nm-event-editor:defined')?.cancel() === true;
    const button = (dialog === null ? BUTTONS : OF_AN_EVENT)[command];
    const pressed = button !== undefined && press((dialog ?? this.renderRoot).querySelector<HTMLElement>(button));
    // Another view takes the place of the one that had the focus.
    if (pressed && dialog === null) void this.#refocusView();
    return pressed;
  }

  async #refocusView(): Promise<void> {
    const view = this.#viewElement();
    if (view?.matches(':focus-within') !== true) return;
    await this.updateComplete;
    await this.#viewElement()?.updateComplete;
    if (focusedElement() === null) await this.#viewElement()?.focusDay();
  }

  /** Gives the focus to an entry, else to what a new event is made with, else to the view. */
  async #focusView(id: string | undefined): Promise<void> {
    await this.updateComplete;
    // Meanwhile the user may have gone on: the focus is given only when nothing has it.
    if (this.shadowRoot?.activeElement != null) return;
    if (id !== undefined && (await this.#focusEntry(id))) return;
    (this.renderRoot.querySelector<HTMLElement>('.new-event') ?? this.#viewElement())?.focus();
  }

  /** Gives the focus to an entry of the view, once drawn; false when the view does not show it. */
  async #focusEntry(id: string): Promise<boolean> {
    await this.updateComplete;
    const view = this.#viewElement();
    await view?.updateComplete;
    return view?.focusEntry(id) ?? false;
  }

  #viewElement(): CalendarView | null {
    return this.renderRoot.querySelector<CalendarView>('.view');
  }

  // ----- Display options -----

  #prefer(change: Partial<CalendarPreferences>): void {
    void this.session?.setCalendarPreferences(change);
  }

  #options(t: Messages, state: SignedIn, display: Display) {
    const preferences = state.calendarPreferences;
    const calendars = sortCollections(state.collections, t.locale).filter((c) => c.kind === 'calendar' && c.eventCalendar && isShown(state.shown, c));
    const { formats, regionWeek, regionCycle, defaultZone } = display;
    const zones = (this.#zones ??= zonesByArea());
    // 5 January 1970 was a Monday.
    const weekday = (day: number, width: 'long' | 'short') => formats.weekday(new Temporal.PlainDate(1970, 1, 4 + day), width);
    const week = Array.from({ length: 7 }, (_, index) => ((display.firstDay - 1 + index) % 7) + 1);
    const clock = (cycle: HourCycle) => t.format(`calendar.option.clock.${cycle}`);
    const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
    const hourName = (hour: number) => formats.hour(hour % 24);
    return html`<div class="options">
      ${this.#select(
        'zone',
        t.format('calendar.option.zone'),
        html`${this.#option('', t.format('calendar.option.zone.default', { zone: defaultZone }), preferences.timeZone === undefined)}
        ${[...zones].map(([area, names]) => {
          const list = names.map((zone) => this.#option(zone, zone, zone === preferences.timeZone));
          return area === '' ? list : html`<optgroup label=${area}>${list}</optgroup>`;
        })}`,
        (value) => { this.#prefer({ timeZone: value === '' ? undefined : value }); },
      )}
      ${this.#select(
        'first-day',
        t.format('calendar.option.first-day'),
        html`${this.#option('', t.format('calendar.option.as-region', { value: weekday(regionWeek.firstDay, 'long') }), preferences.firstDay === undefined)}
        ${[1, 2, 3, 4, 5, 6, 7].map((day) => this.#option(String(day), weekday(day, 'long'), day === preferences.firstDay))}`,
        (value) => { this.#prefer({ firstDay: value === '' ? undefined : Number(value) }); },
      )}
      ${this.#select(
        'clock',
        t.format('calendar.option.clock'),
        html`${this.#option('', t.format('calendar.option.as-region', { value: clock(regionCycle) }), preferences.hourCycle === undefined)}
        ${(['h12', 'h23'] as const).map((cycle) => this.#option(cycle, clock(cycle), cycle === preferences.hourCycle))}`,
        (value) => { this.#prefer({ hourCycle: value === '' ? undefined : (value as HourCycle) }); },
      )}
      ${this.#select(
        'weeks',
        t.format('calendar.option.weeks'),
        hours(2, 8).map((weeks) => this.#option(String(weeks), formats.number(weeks), weeks === preferences.weeks)),
        (value) => { this.#prefer({ weeks: Number(value) }); },
      )}
      <fieldset class="weekend">
        <legend>${t.format('calendar.option.weekend')}</legend>
        ${week.map(
          (day) =>
            html`<label
              ><input
                type="checkbox"
                .checked=${display.weekend.includes(day as Weekday)}
                @change=${(event: Event) => { this.#setWeekend(display, day, (event.target as HTMLInputElement).checked); }}
              />${weekday(day, 'short')}</label
            >`,
        )}
      </fieldset>
      <fieldset class="hours">
        <legend>${t.format('calendar.option.hours')}</legend>
        ${this.#select(
          'hours-from',
          t.format('calendar.option.hours.from'),
          hours(0, preferences.businessTo - 1).map((hour) => this.#option(String(hour), hourName(hour), hour === preferences.businessFrom)),
          (value) => { this.#prefer({ businessFrom: Number(value) }); },
        )}
        ${this.#select(
          'hours-to',
          t.format('calendar.option.hours.to'),
          hours(preferences.businessFrom + 1, 24).map((hour) => this.#option(String(hour), hourName(hour), hour === preferences.businessTo)),
          (value) => { this.#prefer({ businessTo: Number(value) }); },
        )}
      </fieldset>
      ${calendars.length === 0
        ? nothing
        : html`<fieldset class="background" aria-describedby="background-hint">
            <legend>${t.format('calendar.option.background')}</legend>
            ${calendars.map((calendar) => {
              const key = hrefKey(calendar.url);
              return html`<label
                ><input
                  type="checkbox"
                  value=${key}
                  .checked=${preferences.background.includes(key)}
                  @change=${(event: Event) => { this.#setBackground(preferences, key, (event.target as HTMLInputElement).checked); }}
                /><span dir="auto">${collectionName(calendar)}</span></label
              >`;
            })}
            <p id="background-hint" class="hint">${t.format('calendar.option.background.hint')}</p>
          </fieldset>`}
    </div>`;
  }

  #select(name: string, label: string, options: unknown, choose: (value: string) => void) {
    return html`<label
      >${label}
      <select class=${name} @change=${(event: Event) => { choose((event.target as HTMLSelectElement).value); }}>
        ${options}
      </select></label
    >`;
  }

  #option(value: string, label: string, selected: boolean) {
    return html`<option value=${value} .selected=${selected}>${label}</option>`;
  }

  #setBackground({ background }: CalendarPreferences, key: string, behind: boolean): void {
    this.#prefer({ background: behind ? [...background, key] : background.filter((other) => other !== key) });
  }

  /** The weekend of the region is not kept as a choice, so that it goes on following the region. */
  #setWeekend({ weekend, regionWeek }: Display, day: number, free: boolean): void {
    const days = free ? [...weekend, day] : weekend.filter((other) => other !== day);
    const usual = days.length === regionWeek.weekend.length && regionWeek.weekend.every((other) => days.includes(other));
    this.#prefer({ weekend: usual ? undefined : days });
  }
}

/** When a new event of a day takes place until the user says otherwise. */
function usualTime(day: Temporal.PlainDate, { timeZone }: Display, { businessFrom }: CalendarPreferences): DraftTime {
  return newEventTime(day, Temporal.Now.plainDateTimeISO(timeZone), businessFrom, draftZone(timeZone));
}
