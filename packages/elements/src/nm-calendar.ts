// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  type BusinessHours,
  type CalendarDayDetail,
  type CalendarEntry,
  type CalendarEntryDetail,
  type CalendarRange,
  type CalendarText,
  daysRange,
  Formats,
  type HourCycle,
  monthRange,
  type Weekday,
  weekOf,
  weekRange,
  weeksRange,
} from '@nymphmist/calendar-views';
import {
  type CalendarPreferences,
  type CalendarViewName,
  hrefKey,
  isTimeZone,
  type Occurrence,
  type Session,
  type SignedIn,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { browserTimeZone, calendarText, displayLocale, entryOf, hourCycleOf } from './calendar-format.js';
import { collectionName, sortCollections } from './collection-format.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';

const VIEWS: readonly CalendarViewName[] = ['month', 'weeks', 'week', 'day', 'agenda'];

/** How many days the agenda lists. */
const AGENDA_DAYS = 28;

/** Under this width, in CSS pixels, days side by side are too narrow to read: the agenda, unless the user chose (R-UX-30). */
const NARROW = 640;

/** The detail of `nm-day-change`. */
export interface DayChangeDetail {
  readonly day: Temporal.PlainDate;
}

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

/** The zones to choose from, by continent; those without one, such as UTC, under the empty name. */
function zonesByArea(): ReadonlyMap<string, readonly string[]> {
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

/**
 * The calendar of a signed-in session (5.1), read-only: the events of the
 * calendars shown, by month, by several weeks, by week, by day or as an
 * agenda, with a small month to move about, and the chosen event in a
 * dialog. Calendars are shown and hidden in `nm-collection-list`.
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
 * @slot toolbar - further controls, at the end of the toolbar
 * @slot side - what goes under the date picker, such as the list of calendars
 * @cssprop --nm-calendar-size - the height of the toolbar and view when narrow; the element's by default
 * @csspart toolbar - the toolbar
 * @csspart view - the calendar view
 */
export class NmCalendar extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    day: { attribute: false },
    chosen: { state: true },
    narrow: { state: true },
    opened: { state: true },
    options: { state: true },
  };

  static override styles = css`
    :host {
      display: block;
      container: nm-calendar / inline-size;
    }
    :host([hidden]) {
      display: none;
    }
    .layout {
      display: grid;
      grid-template-columns: 15rem minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      gap: 1rem;
      block-size: 100%;
    }
    /* The calendar comes first for the keyboard and when narrow; beside it, the rest is where the contacts have it. */
    .side {
      grid-area: 1 / 1;
      overflow-y: auto;
      min-block-size: 0;
    }
    .main {
      grid-area: 1 / 2;
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1rem;
      margin-block-end: 0.5rem;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    [aria-pressed='true'] {
      font-weight: bold;
      text-decoration: underline;
    }
    h2 {
      font-size: 1.25rem;
      margin: 0;
      flex: 1 1 12rem;
    }
    .main > p {
      margin-block: 0 0.5rem;
      font-size: 0.875rem;
    }
    .view {
      flex: 1 1 0;
      min-block-size: 0;
    }
    /* The date picker is a popover for narrow widths only: beside the view, it is always there. */
    .picker {
      display: block;
      position: static;
      inline-size: auto;
      block-size: auto;
      margin: 0 0 1rem;
      padding: 0;
      border: 0;
      color: inherit;
      background: none;
    }
    .choose-date {
      display: none;
    }
    details {
      font-size: 0.875rem;
    }
    details[open] {
      flex-basis: 100%;
    }
    .options {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.5rem 1rem;
      padding-block: 0.5rem;
    }
    label {
      display: grid;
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
    }
    fieldset label {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    dialog {
      box-sizing: border-box;
      inline-size: min(36rem, 100vw - 2rem);
      max-block-size: calc(100dvh - 2rem);
      overflow-y: auto;
    }
    .close {
      display: flex;
      justify-content: end;
    }
    @container nm-calendar (inline-size < 48rem) {
      .layout {
        display: block;
      }
      .main {
        block-size: var(--nm-calendar-size, 100%);
      }
      .picker {
        position: fixed;
        inline-size: 17rem;
        block-size: fit-content;
        margin: auto;
        padding: 0.5rem;
        border: 1px solid;
        color: CanvasText;
        background: Canvas;
      }
      .picker:not(:popover-open) {
        display: none;
      }
      .choose-date {
        display: revert;
      }
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The language tag whose region sets how dates are written; the browser's when undefined. */
  declare locale: string | undefined;
  /** The zone to show times in until the user chooses one; the browser's when undefined. */
  declare timeZone: string | undefined;
  /** The day the calendar is at; the present one when undefined. */
  declare day: Temporal.PlainDate | undefined;
  /** The view chosen, here or in the last visit. Other tabs keep theirs. */
  declare chosen: CalendarViewName | undefined;
  declare narrow: boolean;
  /** The event shown in the dialog. */
  declare opened: Occurrence | undefined;
  /** The display options are unfolded. */
  declare options: boolean;

  readonly #state = new SessionController(this);
  readonly #resize = new ResizeObserver(([entry]) => {
    if (entry !== undefined) this.narrow = entry.contentRect.width < NARROW;
  });
  #english: Messages | undefined;
  #started = false;
  #display: { readonly key: string; readonly value: Display } | undefined;
  #text: { readonly messages: Messages; readonly value: CalendarText } | undefined;
  #entries: { readonly of: readonly unknown[]; readonly value: readonly CalendarEntry[] } | undefined;
  #occurrences: readonly Occurrence[] = [];
  /** The weeks last shown, from which the view of several weeks scrolls as little as it must. */
  #weeks: CalendarRange | undefined;
  #zones: ReadonlyMap<string, readonly string[]> | undefined;

  constructor() {
    super();
    this.day = undefined;
    this.chosen = undefined;
    this.narrow = false;
    this.opened = undefined;
    this.options = false;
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
    } else if (!this.#started) {
      this.#started = true;
      this.chosen = state.calendarPreferences.view;
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  #displayOf(preferences: CalendarPreferences, t: Messages): Display {
    const region = this.locale ?? navigator.language;
    const { timeZone, firstDay, weekend, hourCycle } = preferences;
    const key = [t.locale, region, this.timeZone, timeZone, firstDay, weekend, hourCycle].join(' ');
    if (this.#display?.key !== key) {
      const defaultZone = this.timeZone !== undefined && isTimeZone(this.timeZone) ? this.timeZone : browserTimeZone();
      const locale = displayLocale(t.locale, region);
      const regionWeek = weekOf(region);
      const regionCycle = hourCycleOf(region);
      const cycle = hourCycle ?? regionCycle;
      this.#display = {
        key,
        value: {
          timeZone: timeZone ?? defaultZone,
          defaultZone,
          formats: new Formats(locale, cycle),
          hourCycle: cycle,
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

  #view(): CalendarViewName {
    return this.chosen ?? (this.narrow ? 'agenda' : 'month');
  }

  #rangeOf(view: CalendarViewName, day: Temporal.PlainDate, weeks: number, firstDay: Weekday): CalendarRange {
    switch (view) {
      case 'month':
        return monthRange(day, firstDay);
      case 'weeks':
        return (this.#weeks = weeksRange(day, weeks, firstDay, this.#weeks));
      case 'week':
        return weekRange(day, firstDay);
      case 'day':
        return daysRange(day, 1);
      case 'agenda':
        return daysRange(day, AGENDA_DAYS);
    }
  }

  /** The events of a range as the views take them; the same array until something changes. */
  #entriesOf(state: SignedIn, range: CalendarRange, timeZone: string, t: Messages): readonly CalendarEntry[] {
    const occurrences = this.session?.events?.occurrences({ from: range.from, to: range.to, timeZone }) ?? [];
    const of = [occurrences, state.collections, t];
    if (this.#entries?.of.every((value, index) => value === of[index]) !== true) {
      const calendars = new Map(state.collections.map((collection) => [hrefKey(collection.url), collection]));
      this.#occurrences = occurrences;
      this.#entries = { of, value: occurrences.map((occurrence) => entryOf(occurrence, calendars.get(occurrence.collection), t)) };
    }
    return this.#entries.value;
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.#messages();
    const preferences = state.calendarPreferences;
    const display = this.#displayOf(preferences, t);
    const { formats, timeZone, firstDay } = display;
    const day = this.day ?? Temporal.Now.plainDateISO(timeZone);
    const view = this.#view();
    const range = this.#rangeOf(view, day, preferences.weeks, firstDay);
    const entries = this.#entriesOf(state, range, timeZone, t);
    const text = this.#textOf(t);
    const loading = !state.eventsLoaded || (entries.length === 0 && state.sync.running && state.sync.lastSuccess === undefined);
    return html`<div class="layout">
        <div class="main">
          <div class="toolbar" part="toolbar">
            <div class="buttons" role="group" aria-label=${t.format('calendar.move')}>
              <button type="button" class="earlier" @click=${() => { this.#page(view, day, -1); }}>${t.format('calendar.earlier')}</button>
              <button type="button" class="today" @click=${() => { this.#go(Temporal.Now.plainDateISO(timeZone)); }}>${t.format('calendar.today')}</button>
              <button type="button" class="later" @click=${() => { this.#page(view, day, 1); }}>${t.format('calendar.later')}</button>
              <button type="button" class="choose-date" popovertarget="picker">${t.format('calendar.picker')}</button>
            </div>
            <h2><span aria-live="polite">${this.#title(view, day, range, formats)}</span></h2>
            <div class="buttons" role="group" aria-label=${t.format('calendar.view')}>
              ${VIEWS.map(
                (name) =>
                  html`<button type="button" class=${`view-${name}`} aria-pressed=${name === view} @click=${() => { this.#choose(name); }}>
                    ${t.format(`calendar.view.${name}`)}
                  </button>`,
              )}
            </div>
            <details @toggle=${(event: Event) => { this.options = (event.currentTarget as HTMLDetailsElement).open; }}>
              <summary>${t.format('calendar.options')}</summary>
              ${this.options ? this.#options(t, preferences, display) : nothing}
            </details>
            <slot name="toolbar"></slot>
          </div>
          ${timeZone === browserTimeZone() ? nothing : html`<p class="zone">${t.format('calendar.zone', { zone: timeZone })}</p>`}
          ${this.#unreadable(state, t)}
          ${loading
            ? html`<p role="status">${t.format('calendar.loading')}</p>`
            : this.#renderView(view, day, range, entries, display, { from: preferences.businessFrom, to: preferences.businessTo }, text)}
        </div>
        <div class="side">
          <div class="picker" id="picker" popover>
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
        </div>
      </div>
      ${this.#dialog(t, display)}`;
  }

  #title(view: CalendarViewName, day: Temporal.PlainDate, range: CalendarRange, formats: Formats): string {
    if (view === 'month') return formats.month(day);
    if (view === 'day') return formats.day(day);
    return formats.days(range.from, range.to.subtract({ days: 1 }));
  }

  #renderView(
    view: CalendarViewName,
    day: Temporal.PlainDate,
    range: CalendarRange,
    entries: readonly CalendarEntry[],
    { formats, hourCycle, timeZone, weekend }: Display,
    businessHours: BusinessHours,
    text: CalendarText,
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
          @calendar-day-change=${this.#moved}
          @calendar-day-open=${this.#dayOpened}
          @calendar-entry-open=${this.#entryOpened}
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
          @calendar-day-change=${this.#moved}
          @calendar-day-open=${this.#dayOpened}
          @calendar-entry-open=${this.#entryOpened}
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

  /** Events that cannot be read are counted, not silently left out. */
  #unreadable(state: SignedIn, t: Messages) {
    const events = this.session?.events;
    if (events === undefined) return nothing;
    return sortCollections(state.collections, t.locale).map((collection) => {
      const count = events.unreadable(hrefKey(collection.url)).length;
      return count === 0 ? nothing : html`<p class="unreadable">${t.format('calendar.unreadable', { count, name: collectionName(collection) })}</p>`;
    });
  }

  #dialog(t: Messages, { formats, hourCycle, timeZone }: Display) {
    const opened = this.opened;
    if (opened === undefined) return nothing;
    return html`<dialog closedby="any" aria-label=${opened.summary === '' ? t.format('calendar.untitled') : opened.summary} @cancel=${this.#close} @close=${this.#closed}>
      <div class="close"><button type="button" autofocus @click=${this.#close}>${t.format('event-view.close')}</button></div>
      <nm-event-view
        .session=${this.session}
        .messages=${this.messages}
        .occurrence=${opened}
        .locale=${formats.locale}
        .hourCycle=${hourCycle}
        .timeZone=${timeZone}
      ></nm-event-view>
    </dialog>`;
  }

  // ----- Moving about -----

  #go(day: Temporal.PlainDate): void {
    this.day = day;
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

  /** Changes the view, and starts the next visit with it. */
  #choose(view: CalendarViewName): void {
    if (view !== 'weeks') this.#weeks = undefined;
    this.chosen = view;
    this.#prefer({ view });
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
  #dayOpened(event: CustomEvent<CalendarDayDetail>): void {
    this.chosen = 'day';
    this.#go(event.detail.day);
  }

  #entryOpened(event: CustomEvent<CalendarEntryDetail>): void {
    this.opened = this.#occurrences.find((occurrence) => occurrence.id === event.detail.id);
  }

  /**
   * Closes the event at once: a dialog says that it closed in a later task,
   * when another entry may have been opened, or the view drawn again.
   * `close()` comes first: it gives the focus back, which removal does not.
   */
  #close(): void {
    this.renderRoot.querySelector('dialog')?.close();
    this.opened = undefined;
  }

  /** Closed otherwise than by the user: that of an earlier event says nothing of the one now open. */
  #closed(event: Event): void {
    if (!(event.currentTarget as HTMLDialogElement).open) this.opened = undefined;
  }

  // ----- Display options -----

  #prefer(change: Partial<CalendarPreferences>): void {
    void this.session?.setCalendarPreferences(change);
  }

  #options(t: Messages, preferences: CalendarPreferences, display: Display) {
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

  /** The weekend of the region is not kept as a choice, so that it goes on following the region. */
  #setWeekend({ weekend, regionWeek }: Display, day: number, free: boolean): void {
    const days = free ? [...weekend, day] : weekend.filter((other) => other !== day);
    const usual = days.length === regionWeek.weekend.length && regionWeek.weekend.every((other) => days.includes(other));
    this.#prefer({ weekend: usual ? undefined : days });
  }
}
