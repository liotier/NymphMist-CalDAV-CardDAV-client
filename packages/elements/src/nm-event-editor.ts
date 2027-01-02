// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Formats, HourCycle, Weekday } from '@nymphmist/calendar-views';
import {
  askedAgain,
  type DavError,
  type DraftAlarm,
  type CalendarUser,
  type DraftPerson,
  type DraftTime,
  type DraftZone,
  type EditScope,
  emptyDraft,
  endsTooEarly,
  type EventChange,
  type EventChoice,
  type EventConflict,
  type EventDraft,
  type EventEdit,
  eventOperations,
  type EventSaveOutcome,
  fitPattern,
  hrefKey,
  isRescheduled,
  notifiedWith,
  type Repeat,
  type RepeatPattern,
  type Session,
  type StoredObject,
  timeValue,
  UNANSWERED,
  type UndoableChange,
  wallClockIn,
  type WithChange,
  writtenUrl,
  ZoneNames,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { clashesWith, clashText } from './availability.js';
import { alarmText, answerText, defaultZone, displayFormats, repeatTexts, schedulingText, weekdayName } from './calendar-format.js';
import { collectionName } from './collection-format.js';
import { cssProperty } from './directives/css-property.js';
import {
  ALARM_RELATIONS,
  ALARM_UNITS,
  type AlarmParts,
  alarmParts,
  type AlarmRelation,
  alarmTrigger,
  type AlarmUnit,
  asWholeDays,
  COLORS,
  completed,
  dayChoices,
  draftZone,
  FREQUENCIES,
  type Frequency,
  type Hours,
  hoursOf,
  lastDay,
  newEventTime,
  ordinalOf,
  patternOf,
  readDay,
  readNumber,
  readTimeOfDay,
  repeatAt,
  timeText,
  USUAL_ALARM,
  weekdayOf,
  withHours,
  withStart,
  zoneKey,
  zoneOfKey,
} from './event-editing.js';
import { busyText, colorText, conflictText, FIELD_NAMES, privacyText, statusText, zoneText } from './event-words.js';
import { formStyles } from './form-styles.js';
import type { MessageKey } from './i18n/en.js';
import { icon } from './icons.js';
import { Messages } from './i18n/messages.js';
import { LeaveGuard } from './leave-guard.js';
import { telling } from './live-region.js';
import { ModalDialogs } from './modal-dialogs.js';
import { type Notice, noticePanel, operate, type Operating, withoutChoicesOn } from './operation.js';
import { busyPeopleTexts, type BusyQuestion, PeopleBusy } from './people-busy.js';
import { ANSWERS, invited, PeopleField } from './people-field.js';
import { SessionController } from './session-controller.js';
import { press } from './shortcuts.js';
import { zonesByArea } from './time-zones.js';

/**
 * What the editor is opened for: a new event at some time; a change of the
 * event of an occurrence, in a scope (R-DATA-25); or a copy of either.
 */
export type EventTask =
  | { readonly kind: 'new'; readonly collection: string; readonly time: DraftTime; readonly people?: readonly CalendarUser[] }
  | { readonly kind: 'edit'; readonly change: EventChange; readonly scope: EditScope }
  | { readonly kind: 'copy'; readonly collection: string; readonly change: EventChange; readonly scope: EditScope };

/** The detail of `nm-event-saved`. */
export interface EventSavedDetail {
  /** The `hrefKey` of the calendar. */
  readonly collection: string;
  /** The `hrefKey` of the resource that holds the event as edited: of a series split in two, the second half. */
  readonly resource: string;
  readonly created: boolean;
  /** Someone else's changes were merged (R-UX-3). */
  readonly merged: boolean;
  /** Written, but not read back: the next refresh reads it (R-PROTO-32). */
  readonly stale: boolean;
  /** What `session.undo` takes back (R-UX-8); `undefined` for what it cannot. */
  readonly change: UndoableChange | undefined;
  /** The day on which it starts, in the zone of the display. */
  readonly day: Temporal.PlainDate;
}

/** A reminder of the form; `key` identifies it while others come and go. */
interface AlarmRow {
  readonly key: number;
  readonly alarm: DraftAlarm;
  /** `undefined` for one that the form shows but does not change. */
  readonly parts: AlarmParts | undefined;
}

/** What a save needs to know from the user before anything is written. */
type Question =
  | {
      readonly kind: 'conflict';
      readonly edit: EventEdit;
      readonly theirs: StoredObject;
      readonly conflicts: readonly EventConflict[];
      readonly choices: ReadonlyMap<number, EventChoice>;
    }
  | { readonly kind: 'gone'; readonly edit: EventEdit }
  | { readonly kind: 'drops'; readonly edit: EventEdit; readonly theirs: StoredObject; readonly count: number }
  | { readonly kind: 'deleted'; readonly edit: EventEdit };

const ERRORS: Partial<Record<DavError['kind'], MessageKey>> = {
  'too-large': 'event-editor.error.too-large',
  'precondition-failed': 'event-editor.error.changing',
  forbidden: 'event-editor.error.forbidden',
  unauthorized: 'event-editor.error.unauthorized',
};

/** How many events at the same time are named; the others are counted. */
const CLASHES_NAMED = 3;

const STATUSES = ['CONFIRMED', 'TENTATIVE', 'CANCELLED'];
const PRIVACIES = ['PUBLIC', 'PRIVATE', 'CONFIDENTIAL'];

/**
 * Creates or edits an event of a session (M6, 5.1): its title, when it
 * takes place and how it repeats, its place, reminders, description, and
 * the less common fields of R-DATA-28. What the form does not show stays as
 * it is, and so does every field that the user leaves alone (R-DATA-1,
 * R-DATA-3); a repetition that it does not offer is kept as written
 * (R-DATA-26). Someone invited changes what is theirs only (R-DATA-29).
 *
 * Before a save, it says whom the server will tell (R-PROTO-38). Saving
 * merges the edit into a version written meanwhile elsewhere, or asks the
 * user to choose (5.5). Leaving with unsaved changes asks first, and so
 * does closing the page.
 *
 * @fires nm-event-saved - the event was written; detail `EventSavedDetail`
 * @fires nm-event-closed - the editor was left without saving
 */
export class NmEventEditor extends LitElement implements Operating {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    task: { attribute: false },
    locale: {},
    hourCycle: { attribute: 'hour-cycle' },
    timeZone: { attribute: 'time-zone' },
    firstDay: { type: Number, attribute: 'first-day' },
    collection: { state: true },
    draft: { state: true },
    alarms: { state: true },
    category: { state: true },
    apart: { state: true },
    unfinished: { state: true },
    problems: { state: true },
    schedules: { state: true },
    question: { state: true },
    notice: { state: true },
    working: { state: true },
  };

  static override styles = [
    formStyles,
    css`
      :host {
        display: block;
      }
      h2 {
        margin-block-end: 0.25rem;
        overflow-wrap: anywhere;
      }
      form > p,
      .body > p {
        margin-block: 0 0.5rem;
      }
      .fields + .fields,
      .fields + .field,
      .field + .fields {
        margin-block-start: 0.5rem;
      }
      .wide,
      .wide input,
      .wide textarea {
        box-sizing: border-box;
        inline-size: 100%;
      }
      .wide {
        margin-block-end: 0.75rem;
      }
      /* A date and its time stay together. */
      .pair {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
      }
      .wide textarea {
        min-block-size: 6rem;
      }
      .fields input[type='date'],
      .fields input[type='time'],
      .fields input[type='number'] {
        min-inline-size: 0;
      }
      .fields input[type='number'] {
        inline-size: 5rem;
      }
      select {
        max-inline-size: 100%;
      }
      .weekdays {
        border: 0;
        margin: 0;
        padding: 0;
      }
      .weekdays legend {
        font-weight: inherit;
        padding: 0;
      }
      .item {
        border: 0;
        margin: 0;
        padding: 0 0 0.5rem;
      }
      .people .item {
        align-items: center;
        gap: 0.25rem 0.5rem;
      }
      .people .who {
        display: grid;
        flex: 1 1 9rem;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .people .who .hint {
        margin: 0;
      }
      .people .choices {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        max-inline-size: 100%;
        margin-inline-start: auto;
      }
      .people select {
        min-inline-size: 0;
      }
      .people .scheduling,
      .people .again:not(:empty),
      .people .busy-people p {
        margin-block-start: 0.5rem;
        overflow-wrap: break-word;
      }
      .people label {
        flex: 1 1 12rem;
      }
      .found {
        list-style: none;
        margin: 0.25rem 0 0;
        padding: 0;
      }
      .found button {
        max-inline-size: 100%;
        margin-inline-start: -0.5rem;
        padding-inline: 0.5rem;
        align-items: baseline;
        text-align: start;
        overflow-wrap: anywhere;
      }
      .categories {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        list-style: none;
        margin: 0 0 0.5rem;
        padding: 0;
      }
      .categories button {
        max-inline-size: 16rem;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      details {
        margin-block-end: 1rem;
      }
      .zones {
        margin-block-end: 0.5rem;
      }
      .zones bdi {
        margin-inline-start: 0.25rem;
        font-weight: normal;
      }
      summary {
        font-weight: 600;
      }
      code {
        overflow-wrap: anywhere;
      }
      .swatch {
        background: var(--_event-color, transparent);
        margin-inline-end: 0.25rem;
      }
    `,
  ];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** What to edit; another object starts again. */
  declare task: EventTask | undefined;
  /** The locale of the dates; the language of the messages with the browser's region when undefined. */
  declare locale: string | undefined;
  declare hourCycle: HourCycle | undefined;
  /** The zone of the display; the browser's when undefined. */
  declare timeZone: string | undefined;
  /** The first day of the week, from 1 (Monday). */
  declare firstDay: Weekday;
  /** The `hrefKey` of the calendar that a new event goes to. */
  declare collection: string | undefined;
  /** What the form holds, except the reminders; `undefined` when there is nothing to edit. */
  declare draft: EventDraft | undefined;
  declare alarms: readonly AlarmRow[];
  /** A category typed, not added yet. */
  declare category: string;
  /** The end has a time zone of its own. */
  declare apart: boolean;
  /** What is typed in the controls that hold no value yet, by control. */
  declare unfinished: ReadonlyMap<string, string>;
  /** What keeps the event from being saved, by control, since the user first tried to. */
  declare problems: ReadonlyMap<string, MessageKey> | undefined;
  /** Whether the server tells people by itself (R-PROTO-38). */
  declare schedules: boolean | 'asking' | undefined;
  declare question: Question | undefined;
  declare notice: Notice | undefined;
  declare working: Operating['working'];

  readonly #state = new SessionController(this);
  readonly #guard = new LeaveGuard(this, () => this.dirty, () => this.working !== 'no');
  readonly #names = new ZoneNames();
  #english: Messages | undefined;
  #zones: ReadonlyMap<string, readonly string[]> | undefined;
  /** What the form started from: the base of the edit. */
  #initial: EventDraft | undefined;
  /** The time of the event when its repetition was last set, by the event itself or by the user: it moves along from there. */
  #repeatSetAt: DraftTime | undefined;
  /** What a whole-day event gets when it takes hours again. */
  #hours: Hours | undefined;
  /** When those of the form are busy, asked as they and the time change (R-DATA-71). */
  readonly #busyTimes = new PeopleBusy(
    this,
    () => this.#busyQuestion(),
    async ({ people, from, to }, signal) => this.session?.busyPeople(people, { from: new Date(from), to: new Date(to) }, signal),
  );
  /** The people of the event, whose field remembers what is typed in it. */
  readonly #people = new PeopleField({
    host: this,
    session: () => this.session,
    changed: (people, focus) => { this.#peopleChanged(people, focus); },
  });
  /** The server has been asked whether it tells people by itself. */
  #schedulesAsked = false;
  /** The UID of what the edit creates: an event, or the second half of a series split in two. Drawn once, so that saving again never makes two (R-PROTO-30, R-PROTO-39). */
  #newUid = '';
  #nextKey = 0;
  /** The control to give the focus to once rendered. */
  #focusOn: string | undefined;

  constructor() {
    super();
    new ModalDialogs(this, '[type="submit"]');
    this.task = undefined;
    this.firstDay = 1;
    this.#clear();
  }

  #clear(): void {
    this.#guard.closed();
    this.#initial = undefined;
    this.#repeatSetAt = undefined;
    this.#hours = undefined;
    this.collection = undefined;
    this.draft = undefined;
    this.alarms = [];
    this.category = '';
    this.apart = false;
    this.unfinished = new Map();
    this.problems = undefined;
    this.schedules = undefined;
    this.#schedulesAsked = false;
    this.#people.clear();
    this.question = undefined;
    this.notice = undefined;
    this.working = 'no';
  }

  /** Whether the form holds changes not saved. */
  get dirty(): boolean {
    const initial = this.#initial;
    const result = this.#result();
    if (initial === undefined || result === undefined) return false;
    return this.unfinished.size > 0 || this.#people.pending || eventOperations(initial, result).length > 0;
  }

  /**
   * Asks before the editor is left (5.4): resolves true at once without
   * unsaved changes, else when the user confirms that the changes are
   * discarded, and false when the user keeps editing. A save under way is
   * waited for: true once it is done, false when the user has something to
   * read first, such as why it failed.
   */
  requestLeave(): Promise<boolean> {
    return this.#guard.request();
  }

  /** Presses "Cancel", which asks first when something was changed; false when that button is not there to be pressed, or when a question is open. */
  cancel(): boolean {
    return this.renderRoot.querySelector('dialog') === null && press(this.renderRoot.querySelector<HTMLElement>('.actions .cancel'));
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('task')) this.#start(this.task);
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const target = this.#focusOn;
    if (target !== undefined && this.question === undefined) {
      this.#focusOn = undefined;
      this.renderRoot.querySelector<HTMLElement>(target)?.focus();
    }
  }

  #start(task: EventTask | undefined): void {
    this.#clear();
    if (task === undefined) return;
    this.#newUid = crypto.randomUUID();
    const read = task.kind === 'new' ? { ...emptyDraft(task.time), people: (task.people ?? []).map(invited) } : this.session?.openEvent(task.change, task.scope);
    if (read === undefined) {
      this.notice = { message: 'event.refused.missing', alert: true };
      this.#focusOn = 'button';
      return;
    }
    // A copy invites nobody, the user included.
    const initial = task.kind === 'copy' ? { ...read, participation: undefined, people: [] } : read;
    this.#initial = initial;
    this.#repeatSetAt = initial.time;
    this.#hours = initial.time.allDay ? undefined : hoursOf(initial.time);
    this.collection = task.kind === 'edit' ? task.change.collection : task.collection;
    this.draft = initial;
    this.alarms = initial.alarms.map((alarm) => ({ key: this.#nextKey++, alarm, parts: alarm.action === 'EMAIL' ? undefined : alarmParts(alarm.trigger) }));
    this.apart = zoneKey(initial.time.startZone) !== zoneKey(initial.time.endZone);
    this.#focusOn = '.body input, .body select';
    if (initial.people.length > 0 || (task.kind === 'edit' && task.change.notified !== undefined)) void this.#askSchedules();
  }

  async #askSchedules(): Promise<void> {
    const { task } = this;
    this.#schedulesAsked = true;
    this.schedules = 'asking';
    const answer = await this.session?.schedules();
    if (this.task === task) this.schedules = answer;
  }

  #peopleChanged(people: readonly DraftPerson[], focus: string | undefined): void {
    this.#set({ people });
    if (people.length > 0 && !this.#schedulesAsked) void this.#askSchedules();
    if (focus !== undefined) this.#focusOn = focus;
  }

  // ----- What the form holds -----

  /** The repetition as the start of the event now makes it. */
  #repeat(draft: EventDraft): Repeat {
    return repeatAt(draft.repeat, this.#repeatSetAt ?? draft.time, draft.time);
  }

  /**
   * The event as edited. A repetition that the user left alone is given as
   * it was: the core moves the rule with the event, custom ones too
   * (R-DATA-26).
   */
  #result(): EventDraft | undefined {
    const draft = this.draft;
    if (draft === undefined) return undefined;
    const category = this.category.trim();
    const categories = category === '' || draft.categories.includes(category) ? draft.categories : [...draft.categories, category];
    const repeat = draft.repeat === this.#initial?.repeat ? draft.repeat : this.#repeat(draft);
    return completed({ ...draft, repeat, categories, alarms: this.alarms.map(({ alarm }) => alarm) }, this.#initial);
  }

  #set(change: Partial<EventDraft>): void {
    const { draft } = this;
    if (draft === undefined) return;
    const edited = { ...draft, ...change };
    // An answer is to a time (R-DATA-29).
    this.draft = this.#initial === undefined || (change.time ?? change.repeat) === undefined ? edited : askedAgain(this.#initial, draft, edited);
    this.#changed();
  }

  /** A change of the form: what was said of its last state may not hold any more. */
  #changed(): void {
    this.notice = undefined;
    if (this.problems !== undefined) this.problems = this.#check();
  }

  /** Another start; an end not typed in full yet goes back to what it was, moved along. */
  #setTime(time: DraftTime): void {
    this.#finish('end-date', 'end-time');
    this.#set({ time });
  }

  #setRepeat(repeat: Repeat): void {
    const draft = this.draft;
    if (draft === undefined) return;
    this.#repeatSetAt = repeat === this.#initial?.repeat ? this.#initial.time : draft.time;
    this.#set({ repeat });
  }

  #setPattern(pattern: RepeatPattern, change: Partial<RepeatPattern>): void {
    this.#setRepeat({ type: 'pattern', pattern: { ...pattern, ...change } });
  }

  #setAlarm(key: number, parts: AlarmParts): void {
    this.alarms = this.alarms.map((row) => (row.key === key ? { key, parts, alarm: { ...row.alarm, trigger: alarmTrigger(parts) } } : row));
    this.#changed();
  }

  #finish(...controls: readonly string[]): void {
    if (controls.some((control) => this.unfinished.has(control))) {
      this.unfinished = new Map([...this.unfinished].filter(([control]) => !controls.includes(control)));
    }
  }

  /** Takes what is typed in a control: a value, or not one yet, which the form keeps as it is. */
  #typed(control: string, text: string, take: (text: string) => boolean): void {
    if (take(text)) this.#finish(control);
    else this.unfinished = new Map([...this.unfinished, [control, text]]);
    this.#changed();
  }

  /** What keeps the event from being saved, in the order of the form. */
  #check(): ReadonlyMap<string, MessageKey> {
    const problems = new Map<string, MessageKey>();
    const draft = this.draft;
    if (draft === undefined) return problems;
    for (const control of this.unfinished.keys()) {
      problems.set(control, control.endsWith('-date') ? 'event-editor.problem.date' : control.endsWith('-time') ? 'event-editor.problem.time' : 'event-editor.problem.number');
    }
    if (!problems.has('end-date') && endsTooEarly(draft.time, this.#names)) problems.set('end-date', 'event-editor.problem.end');
    const repeat = this.#repeat(draft);
    if (repeat.type === 'pattern' && repeat.pattern.end.type === 'until' && Temporal.PlainDate.compare(repeat.pattern.end.day, draft.time.start.toPlainDate()) < 0) {
      if (!problems.has('until-date')) problems.set('until-date', 'event-editor.problem.until');
    }
    return problems;
  }

  // ----- Rendering -----

  override render() {
    const t = this.#messages();
    const { task, draft } = this;
    if (task === undefined) return nothing;
    if (draft === undefined) {
      return html`${noticePanel(t, this)}
        <div class="actions"><button type="button" class="cancel" @click=${this.#close}>${t.format('editor.cancel')}</button></div>`;
    }
    const formats = displayFormats(this, t, this.locale);
    const busy = this.working !== 'no';
    return html`<form novalidate @submit=${this.#submitted} aria-labelledby="editor-heading">
        <h2 id="editor-heading">${this.#heading(t, task)}</h2>
        ${this.#about(t, task, formats)}
        <div class="body" ?inert=${busy}>
          ${task.kind === 'edit' && task.change.role === 'attendee' ? this.#invited(t, draft, formats) : this.#fields(t, task, draft, formats)}
        </div>
        ${noticePanel(t, { notice: this.notice, working: 'no' })}
        <div class="actions">
          <button type="submit" aria-disabled=${busy ? 'true' : 'false'}>${t.format('editor.save')}</button>
          <button type="button" class="cancel" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#cancelled}>${t.format('editor.cancel')}</button>
          ${telling(this.working === 'shown' ? t.format('editor.saving') : nothing)}
        </div>
      </form>
      ${this.#dialogs(t, draft, formats)}`;
  }

  #heading(t: Messages, task: EventTask): string {
    if (task.kind === 'new') return t.format('event-editor.heading.new');
    const name = this.#initial?.summary.trim() || t.format('calendar.untitled');
    return t.format(task.kind === 'copy' ? 'event-editor.heading.copy' : 'event-editor.heading.edit', { name });
  }

  /** What the edit is about: which occurrences, and who else will know of it (R-DATA-25, R-PROTO-38). */
  #about(t: Messages, task: EventTask, formats: Formats) {
    return html`${task.kind === 'new' ? nothing : this.#scoped(t, task, this.draft?.people ?? [], formats)} ${this.#toldFirst(task) ? this.#told(t, task, formats) : nothing}`;
  }

  /** Whether others learn of any change of the event: said before all else then, and beside those whom the user invites otherwise. */
  #toldFirst(task: EventTask): boolean {
    return task.kind === 'edit' && task.change.notified !== undefined;
  }

  /** What to ask a server that knows when people are busy (R-DATA-71): those of the form, at its time; of an event that repeats, the first time. */
  #busyQuestion(): BusyQuestion | undefined {
    const { draft } = this;
    const state = this.#state.state;
    if (draft === undefined || draft.people.length === 0 || state?.status !== 'signed-in' || state.principal.scheduleOutbox === undefined) return undefined;
    const span = this.unfinished.size > 0 ? undefined : this.#instants(draft.time);
    return span && { ...span, people: draft.people.map(({ address }) => address) };
  }

  /** When a time is, in milliseconds since 1970; `undefined` for one that cannot be. */
  #instants(time: DraftTime): { readonly from: number; readonly to: number } | undefined {
    if (endsTooEarly(time, this.#names)) return undefined;
    const timeZone = defaultZone(this.timeZone);
    const span = time.allDay ? time : wallClockIn(time, timeZone, this.#names);
    const instant = (wall: Temporal.PlainDateTime): number => wall.toZonedDateTime(timeZone).epochMilliseconds;
    return span && { from: instant(span.start), to: instant(span.end) };
  }

  #busyPeople(t: Messages, people: readonly DraftPerson[], formats: Formats) {
    const own = this.task?.kind === 'edit' && this.#initial !== undefined ? this.#instants(this.#initial.time) : undefined;
    const texts = busyPeopleTexts(this.#busyTimes.answers, people, own && { start: own.from / 1000, end: own.to / 1000, tentative: false }, t, formats, defaultZone(this.timeZone));
    return telling(texts.length === 0 ? nothing : texts.map((text) => html`<p>${text}</p>`), { name: 'busy-people' });
  }

  /** Whether the edit gives the event another time than the one to which someone had answered (R-DATA-29). */
  #asksAgain(): boolean {
    const now = this.draft?.people ?? [];
    return this.#initial?.people.some(({ address, answer }) => answer !== UNANSWERED && now.some((person) => person.address === address && person.answer === UNANSWERED)) === true && this.draft !== undefined && isRescheduled(this.#initial, this.draft);
  }

  #told(t: Messages, task: EventTask, formats: Formats) {
    const notified = notifiedWith(task.kind === 'edit' ? task.change.notified : undefined, this.#initial?.people ?? [], this.draft?.people ?? []);
    return telling(notified === undefined ? nothing : this.schedules === 'asking' ? t.format('scheduling.asking') : schedulingText(notified, this.schedules, t, formats), { name: 'scheduling' });
  }

  #scoped(t: Messages, { kind, change, scope }: Exclude<EventTask, { kind: 'new' }>, people: readonly DraftPerson[], formats: Formats) {
    const date = this.#initial === undefined ? '' : formats.day(this.#initial.time.start.toPlainDate());
    const invited = change.role === 'attendee' || change.notified !== undefined;
    return html`${change.scopes.length > 1 ? html`<p class="scope">${t.format(`event-editor.scope.${scope}`, scope === 'all' ? {} : { date })}</p>` : nothing}
      ${kind === 'copy' && invited && people.length === 0 ? html`<p>${t.format('event-editor.copy.invites-nobody')}</p>` : nothing}`;
  }

  /** Those invited, whom the organiser alone chooses (R-DATA-29). */
  #invite(t: Messages, task: EventTask, draft: EventDraft, formats: Formats) {
    if (task.kind === 'edit' && task.change.role === 'other') {
      const { organizer } = task.change;
      return organizer === undefined ? nothing : html`<p class="hint">${t.format('event-editor.person.not-yours', { name: organizer.name })}</p>`;
    }
    return this.#people.render(t, draft.people, {
      answers: this.schedules === false || this.schedules === undefined,
      about: html`${this.#busyPeople(t, draft.people, formats)} ${telling(this.#asksAgain() ? t.format('event-editor.person.again') : nothing, { name: 'again' })}
        ${this.#toldFirst(task) ? nothing : this.#told(t, task, formats)}`,
    });
  }

  /** What belongs to someone invited, in their own copy of the event (R-DATA-29). */
  #invited(t: Messages, draft: EventDraft, formats: Formats) {
    return html`<p class="hint">${t.format('event-editor.answer.hint')}</p>
      <div class="fields">${this.#answer(t, draft)} ${this.#busy(t, draft)}</div>
      ${this.#alarms(t, formats)}`;
  }

  #fields(t: Messages, task: EventTask, draft: EventDraft, formats: Formats) {
    const text = (field: 'summary' | 'location' | 'conference', label: MessageKey, inputmode?: string) => html`<label class="wide"
      >${t.format(label)}
      <input
        type="text"
        data-field=${field}
        inputmode=${inputmode ?? nothing}
        autocomplete="off"
        .value=${live(draft[field])}
        @input=${(event: Event) => { this.#set({ [field]: (event.target as HTMLInputElement).value }); }}
      />
    </label>`;
    const single = task.kind !== 'new' && task.scope === 'this' && task.change.scopes.length > 1;
    return html`${text('summary', 'event-editor.title')} ${task.kind === 'edit' ? nothing : this.#calendars(t)}
      ${draft.participation === undefined ? nothing : html`<div class="fields">${this.#answer(t, draft)}</div>`}
      ${this.#when(t, draft, formats)} ${single ? nothing : this.#repetition(t, draft, formats)}
      ${text('location', 'event-view.location')} ${text('conference', 'event-editor.conference', 'url')} ${this.#invite(t, task, draft, formats)}
      ${this.#alarms(t, formats)}
      <label class="wide"
        >${t.format('event-view.description')}
        <textarea
          data-field="description"
          .value=${live(draft.description)}
          @input=${(event: Event) => { this.#set({ description: (event.target as HTMLTextAreaElement).value }); }}
        ></textarea>
      </label>
      ${this.#more(t, draft)}`;
  }

  #select(field: string, label: string, options: unknown, choose: (value: string) => void) {
    return html`<label
      >${label}
      <select data-field=${field} @change=${(event: Event) => { choose((event.target as HTMLSelectElement).value); }}>
        ${options}
      </select></label
    >`;
  }

  #option(value: string, label: string, selected: boolean) {
    return html`<option value=${value} .selected=${live(selected)}>${label}</option>`;
  }

  /** A choice among usual values, and the present one when it is another. */
  #choice(field: string, label: string, values: readonly string[], current: string, word: (value: string) => string, choose: (value: string) => void) {
    const offered = values.includes(current) ? values : [...values, current];
    return this.#select(field, label, offered.map((value) => this.#option(value, word(value), value === current)), choose);
  }

  /** A control whose text may not be a value yet; the problem it causes is said under it. */
  #control(
    t: Messages,
    control: string,
    label: string,
    value: string,
    take: (text: string) => boolean,
    { type = 'number', min }: { readonly type?: 'date' | 'time' | 'number'; readonly min?: number } = {},
  ) {
    const problem = this.problems?.get(control);
    const id = `problem-${control}`;
    return html`<div class="field">
      <label
        >${label}
        <input
          type=${type}
          data-field=${control}
          autocomplete="off"
          min=${min ?? nothing}
          max=${type === 'number' ? 9999 : nothing}
          .value=${live(this.unfinished.get(control) ?? value)}
          aria-invalid=${problem === undefined ? nothing : 'true'}
          aria-describedby=${problem === undefined ? nothing : id}
          @input=${(event: Event) => { this.#typed(control, (event.target as HTMLInputElement).value, take); }}
        />
      </label>
      ${problem === undefined ? nothing : html`<p class="problem" id=${id}>${t.format(problem)}</p>`}
    </div>`;
  }

  /** The calendar that a new event goes to, when several may be written. */
  #calendars(t: Messages) {
    const state = this.#state.state;
    const session = this.session;
    if (state?.status !== 'signed-in') return nothing;
    const calendars = state.collections.filter((collection) => collection.eventCalendar && session?.canWrite(hrefKey(collection.url)) === true);
    if (calendars.length < 2) return nothing;
    return html`<div class="fields">
      ${this.#select(
        'calendar',
        t.format('event-editor.calendar'),
        calendars.map((calendar) => this.#option(hrefKey(calendar.url), collectionName(calendar), hrefKey(calendar.url) === this.collection)),
        (value) => { this.collection = value; },
      )}
    </div>`;
  }

  #answer(t: Messages, draft: EventDraft) {
    return this.#choice('answer', t.format('event-editor.answer'), ANSWERS, draft.participation ?? '', (value) => answerText(value, t), (participation) => { this.#set({ participation }); });
  }

  #busy(t: Messages, draft: EventDraft) {
    return this.#select(
      'busy',
      t.format('event-editor.busy'),
      [false, true].map((free) => this.#option(String(free), busyText(free, t), free === draft.transparent)),
      (value) => { this.#set({ transparent: value === 'true' }); },
    );
  }

  // ----- When -----

  #when(t: Messages, draft: EventDraft, formats: Formats) {
    const { time } = draft;
    const { allDay, start, end } = time;
    const date = (control: 'start-date' | 'end-date', label: MessageKey, day: Temporal.PlainDate, take: (day: Temporal.PlainDate) => void) =>
      this.#control(t, control, t.format(label), day.toString(), (text) => {
        const typed = readDay(text);
        if (typed !== undefined) take(typed);
        return typed !== undefined;
      }, { type: 'date' });
    const hour = (control: 'start-time' | 'end-time', label: MessageKey, at: Temporal.PlainDateTime, take: (time: Temporal.PlainTime) => void) =>
      allDay
        ? nothing
        : this.#control(t, control, t.format(label), timeText(at), (text) => {
            const typed = readTimeOfDay(text);
            if (typed !== undefined) take(typed);
            return typed !== undefined;
          }, { type: 'time' });
    return html`<fieldset>
      <legend>${t.format('event-view.when')}</legend>
      <label class="check"
        ><input type="checkbox" data-field="all-day" .checked=${live(allDay)} @change=${(event: Event) => { this.#setAllDay((event.target as HTMLInputElement).checked); }} />${t.format(
          'calendar.all-day',
        )}</label
      >
      <div class="fields">
        <div class="pair">${date('start-date', allDay ? 'event-editor.first-day' : 'event-editor.start-date', start.toPlainDate(), (day) => { this.#setTime(withStart(time, day.toPlainDateTime(start))); })}
        ${hour('start-time', 'event-editor.start-time', start, (at) => { this.#setTime(withStart(time, start.withPlainTime(at))); })}</div>
        <div class="pair">${date('end-date', allDay ? 'event-editor.last-day' : 'event-editor.end-date', lastDay(time), (day) => {
          this.#set({ time: { ...time, end: allDay ? day.add({ days: 1 }).toPlainDateTime() : day.toPlainDateTime(end) } });
        })}
        ${hour('end-time', 'event-editor.end-time', end, (at) => { this.#set({ time: { ...time, end: end.withPlainTime(at) } }); })}</div>
      </div>
      ${this.unfinished.size > 0 || Temporal.PlainDateTime.compare(start, end) > 0 ? nothing : html`<p class="hint when">${formats.when(time, { year: true })}</p>`}
      ${allDay ? nothing : this.#zonesOf(t, time, formats)} ${telling(this.#clashes(t, draft, formats) ?? nothing, { name: 'hint clashes' })}
    </fieldset>`;
  }

  /** What takes place at the same time (R-DATA-70); of an event that repeats, the first time. */
  #clashes(t: Messages, { time, transparent }: EventDraft, formats: Formats): string | undefined {
    const { session, task } = this;
    const state = this.#state.state;
    if (transparent || state?.status !== 'signed-in' || session?.events === undefined || this.unfinished.size > 0 || endsTooEarly(time, this.#names)) return undefined;
    const timeZone = defaultZone(this.timeZone);
    const span = time.allDay ? time : wallClockIn(time, timeZone, this.#names);
    if (span === undefined) return undefined;
    // The event itself, wherever it is edited: its copy is another one.
    const own = task?.kind === 'edit' ? { resource: hrefKey(task.change.object.url), uid: task.change.uid } : undefined;
    const others = clashesWith(session.events, span, timeZone).filter(({ resource, uid }) => resource !== own?.resource || uid !== own.uid);
    if (others.length === 0) return undefined;
    const named = others.slice(0, CLASHES_NAMED).map((other) =>
      clashText(other, state.collections.find(({ url }) => hrefKey(url) === other.collection), t, formats),
    );
    return t.format('event-editor.clashes', { events: formats.list(named), others: others.length - named.length });
  }

  #zonesOf(t: Messages, time: DraftTime, formats: Formats) {
    const timeZone = defaultZone(this.timeZone);
    const here = wallClockIn(time, timeZone, this.#names);
    const elsewhere = here !== undefined && !(here.start.equals(time.start) && here.end.equals(time.end));
    // Most events are in the zone of the display: theirs is named, and the fields unfold for who needs them, or from the start for another zone.
    const initial = this.#initial?.time;
    const other = initial !== undefined && !initial.allDay && [initial.startZone, initial.endZone].some((zone) => zoneKey(zone) !== zoneKey(draftZone(timeZone)));
    return html`<details class="zones" ?open=${other}>
      <summary>${t.format('event-editor.zone')} <bdi>${zoneText(time.startZone, t)}</bdi></summary>
      <div class="fields">
        ${this.#zone('zone', t.format('event-editor.zone'), time.startZone, t, (zone) => { this.#set({ time: { ...time, startZone: zone, endZone: this.apart ? time.endZone : zone } }); })}
        ${this.apart ? this.#zone('end-zone', t.format('event-editor.zone.end'), time.endZone, t, (zone) => { this.#set({ time: { ...time, endZone: zone } }); }) : nothing}
      </div>
      <label class="check"
        ><input
          type="checkbox"
          data-field="zones-apart"
          .checked=${live(this.apart)}
          @change=${(event: Event) => {
            this.apart = (event.target as HTMLInputElement).checked;
            if (!this.apart) this.#set({ time: { ...time, endZone: time.startZone } });
          }}
        />${t.format('event-editor.zone.apart')}</label
      >
    </details>
      ${elsewhere
        ? html`<p class="hint here">${t.format('event-editor.zone.here', { zone: timeZone, when: formats.when({ allDay: false, ...here }, { year: true }) })}</p>`
        : nothing}`;
  }

  #zone(control: string, label: string, zone: DraftZone, t: Messages, choose: (zone: DraftZone) => void) {
    const zones = (this.#zones ??= zonesByArea());
    const current = zoneKey(zone);
    const listed = zone.type !== 'zoned' || [...zones.values()].some((names) => names.includes(zone.tzid));
    const option = (name: string) => {
      const key = zoneKey(draftZone(name));
      return this.#option(key, name, key === current);
    };
    return this.#select(
      control,
      label,
      html`${this.#option('floating', zoneText({ type: 'floating' }, t), current === 'floating')}
      ${zone.type === 'zoned' && !listed ? this.#option(current, zone.tzid, true) : nothing}
      ${[...zones].map(([area, names]) => (area === '' ? names.map(option) : html`<optgroup label=${area}>${names.map(option)}</optgroup>`))}`,
      (value) => { choose(zoneOfKey(value)); },
    );
  }

  /** Whole days, or hours again: those the event had, else an hour from the start of the business hours. */
  #setAllDay(allDay: boolean): void {
    const time = this.draft?.time;
    const state = this.#state.state;
    if (time === undefined || time.allDay === allDay) return;
    if (allDay) {
      this.#hours = hoursOf(time);
      this.#finish('start-time', 'end-time');
      this.#set({ time: asWholeDays(time) });
      return;
    }
    const timeZone = defaultZone(this.timeZone);
    const from = state?.status === 'signed-in' ? state.calendarPreferences.businessFrom : 9;
    const usual = hoursOf(newEventTime(time.start.toPlainDate(), Temporal.Now.plainDateTimeISO(timeZone), from, draftZone(timeZone)));
    this.#set({ time: withHours(time, this.#hours ?? usual) });
    this.apart = this.#hours !== undefined && zoneKey(this.#hours.startZone) !== zoneKey(this.#hours.endZone);
  }

  // ----- Repetition -----

  #repetition(t: Messages, draft: EventDraft, formats: Formats) {
    const repeat = this.#repeat(draft);
    const own = this.#initial?.repeat;
    const frequencies: readonly string[] = ['none', ...FREQUENCIES, ...(own?.type === 'custom' ? ['custom'] : [])];
    const current = repeat.type === 'pattern' ? repeat.pattern.frequency : repeat.type;
    const start = draft.time.start.toPlainDate();
    return html`<fieldset class="repetition">
      <legend>${t.format('event-editor.repeat')}</legend>
      <div class="fields">
        ${this.#choice('repeat', t.format('event-editor.repeat.frequency'), frequencies, current, (value) => t.format(`event-editor.repeat.${value as Frequency | 'none' | 'custom'}`), (value) => {
          this.#finish('repeat-interval', 'repeat-count', 'until-date');
          if (value === 'custom' && own !== undefined) this.#setRepeat(own);
          else this.#setRepeat(value === 'none' ? { type: 'none' } : { type: 'pattern', pattern: patternOf(value as Frequency, start, this.firstDay, repeat) });
        })}
        ${repeat.type === 'pattern' ? this.#pattern(t, fitPattern(repeat.pattern, timeValue(draft.time, 'start')), start, formats) : nothing}
      </div>
      ${repeat.type === 'custom' ? html`<p class="hint">${t.format('event-editor.repeat.custom.kept')} <code>${repeat.text}</code></p>` : nothing}
      ${telling(repeat.type === 'pattern' && !this.unfinished.has('until-date') ? repeatTexts(repeat, draft.time, t, formats).join('. ') : nothing, { name: 'hint in-words' })}
    </fieldset>`;
  }

  #pattern(t: Messages, pattern: RepeatPattern, start: Temporal.PlainDate, formats: Formats) {
    const { frequency, interval, weekdays, on, end } = pattern;
    const whole = (take: (value: number) => void) => (text: string) => {
      const value = readNumber(text, 1);
      if (value !== undefined) take(value);
      return value !== undefined;
    };
    const own = weekdayOf(start);
    const week = Array.from({ length: 7 }, (_, index) => (this.firstDay - 1 + index) % 7);
    const choices = dayChoices(frequency, start);
    const dayName = (choice: RepeatPattern['on']): string => {
      const weekday = weekdayName(own, formats);
      if (choice === 'date') return frequency === 'YEARLY' ? t.format('event-editor.repeat.on.date') : t.format('event-editor.repeat.on.day', { day: start.day });
      return t.format(`event-editor.repeat.on.${choice}`, choice === 'weekday' ? { ordinal: ordinalOf(start), weekday } : choice === 'last-weekday' ? { weekday } : {});
    };
    return html`${this.#control(t, 'repeat-interval', t.format(`event-editor.repeat.interval.${frequency}`), String(interval), whole((value) => { this.#setPattern(pattern, { interval: value }); }), { min: 1 })}
      ${frequency === 'WEEKLY'
        ? html`<fieldset class="weekdays">
            <legend>${t.format('event-editor.repeat.weekdays')}</legend>
            <div class="fields">
              ${week.map(
                (day) => html`<label class="check"
                  ><input
                    type="checkbox"
                    data-weekday=${day}
                    .checked=${live(weekdays.includes(day))}
                    ?disabled=${day === own}
                    @change=${(event: Event) => {
                      const others = weekdays.filter((other) => other !== day);
                      this.#setPattern(pattern, { weekdays: (event.target as HTMLInputElement).checked ? [...others, day].sort((a, b) => a - b) : others });
                    }}
                  />${weekdayName(day, formats, 'short')}</label
                >`,
              )}
            </div>
          </fieldset>`
        : nothing}
      ${choices.length < 2
        ? nothing
        : this.#select('repeat-on', t.format('event-editor.repeat.on'), choices.map((choice) => this.#option(choice, dayName(choice), choice === on)), (value) => {
            this.#setPattern(pattern, { on: value as RepeatPattern['on'] });
          })}
      ${this.#select(
        'repeat-end',
        t.format('event-editor.repeat.end'),
        (['never', 'until', 'count'] as const).map((type) => this.#option(type, t.format(`event-editor.repeat.end.${type}`), type === end.type)),
        (value) => {
          this.#finish('repeat-count', 'until-date');
          // A year of it, or ten times, until the user says otherwise.
          this.#setPattern(pattern, { end: value === 'until' ? { type: 'until', day: start.add({ years: 1 }) } : value === 'count' ? { type: 'count', count: 10 } : { type: 'never' } });
        },
      )}
      ${end.type === 'until'
        ? this.#control(t, 'until-date', t.format('event-editor.repeat.until'), end.day.toString(), (text) => {
            const day = readDay(text);
            if (day !== undefined) this.#setPattern(pattern, { end: { type: 'until', day } });
            return day !== undefined;
          }, { type: 'date' })
        : nothing}
      ${end.type === 'count' ? this.#control(t, 'repeat-count', t.format('event-editor.repeat.count'), String(end.count), whole((count) => { this.#setPattern(pattern, { end: { type: 'count', count } }); }), { min: 1 }) : nothing}`;
  }

  // ----- Reminders -----

  #alarms(t: Messages, formats: Formats) {
    return html`<fieldset class="alarms">
      <legend>${t.format('event-view.alarms')}</legend>
      ${repeat(
        this.alarms,
        ({ key }) => key,
        (row, index) => this.#alarm(t, row, index + 1, formats),
      )}
      <button type="button" class="quiet" data-add="alarm" @click=${this.#addAlarm}>${icon('plus')}${t.format('event-editor.alarm.add')}</button>
    </fieldset>`;
  }

  #alarm(t: Messages, { key, alarm, parts }: AlarmRow, position: number, formats: Formats) {
    const control = `alarm-${String(key)}`;
    return html`<div class="item" role="group" aria-label=${t.format('event-editor.alarm', { position })}>
      ${parts === undefined
        ? html`<span>${alarmText(alarm, t, formats, defaultZone(this.timeZone))}</span>`
        : html`${this.#control(t, control, t.format('event-editor.alarm.amount'), String(parts.amount), (text) => {
              const amount = readNumber(text, 0);
              if (amount !== undefined) this.#setAlarm(key, { ...parts, amount });
              return amount !== undefined;
            }, { min: 0 })}
            ${this.#select(`${control}-unit`, t.format('event-editor.alarm.unit'), ALARM_UNITS.map((unit) => this.#option(unit, t.format(`event-editor.alarm.unit.${unit}`), unit === parts.unit)), (unit) => {
              this.#setAlarm(key, { ...parts, unit: unit as AlarmUnit });
            })}
            ${this.#select(
              `${control}-relation`,
              t.format('event-editor.alarm.relation'),
              ALARM_RELATIONS.map((relation) => this.#option(relation, t.format(`event-editor.alarm.relation.${relation}`), relation === parts.relation)),
              (relation) => { this.#setAlarm(key, { ...parts, relation: relation as AlarmRelation }); },
            )}`}
      <button type="button" class="quiet" aria-label=${t.format('event-editor.alarm.remove', { position })} @click=${() => { this.#removeAlarm(key); }}>${t.format('editor.remove')}</button>
    </div>`;
  }

  #addAlarm(): void {
    const key = this.#nextKey++;
    this.alarms = [...this.alarms, { key, parts: USUAL_ALARM, alarm: { origin: undefined, action: 'DISPLAY', trigger: alarmTrigger(USUAL_ALARM) } }];
    this.#focusOn = `[data-field="alarm-${String(key)}"]`;
    this.#changed();
  }

  #removeAlarm(key: number): void {
    this.alarms = this.alarms.filter((row) => row.key !== key);
    this.#finish(`alarm-${String(key)}`);
    this.#focusOn = '[data-add="alarm"]';
    this.#changed();
  }

  // ----- Less common fields -----

  /** Unfolded at first when one of them says something. */
  #more(t: Messages, draft: EventDraft) {
    const initial = this.#initial;
    const used = initial !== undefined && (initial.url !== '' || initial.categories.length > 0 || initial.transparent || initial.classification !== 'PUBLIC' || initial.status !== '' || initial.color !== '');
    return html`<details class="more" ?open=${used}>
      <summary>${t.format('event-editor.more')}</summary>
      ${this.#categories(t, draft)}
      <label class="wide"
        >${t.format('event-editor.url')}
        <input type="text" data-field="url" inputmode="url" autocomplete="off" .value=${live(draft.url)} @input=${(event: Event) => { this.#set({ url: (event.target as HTMLInputElement).value }); }} />
      </label>
      <div class="fields">
        ${this.#busy(t, draft)}
        ${this.#choice('status', t.format('event-view.status'), ['', ...STATUSES], draft.status, (value) => statusText(value, t), (status) => { this.#set({ status }); })}
        ${this.#choice('privacy', t.format('event-editor.privacy'), PRIVACIES, draft.classification, (value) => privacyText(value, t), (classification) => { this.#set({ classification }); })}
        ${this.#choice(
          'color',
          t.format('event-editor.color'),
          ['', ...COLORS],
          draft.color,
          (value) => colorText(value, t),
          (color) => { this.#set({ color }); },
        )}
        ${(COLORS as readonly string[]).includes(draft.color) ? html`<span class="swatch" ${cssProperty('--_event-color', draft.color)}></span>` : nothing}
      </div>
    </details>`;
  }

  #categories(t: Messages, draft: EventDraft) {
    const known = this.collection === undefined ? [] : (this.session?.events?.categories(this.collection) ?? []);
    const add = (): void => {
      const category = this.category.trim();
      this.category = '';
      if (category !== '' && !draft.categories.includes(category)) this.#set({ categories: [...draft.categories, category] });
    };
    return html`<fieldset>
      <legend>${t.format('event-view.categories')}</legend>
      ${draft.categories.length === 0
        ? nothing
        : html`<ul class="categories">
            ${draft.categories.map(
              (name) => html`<li>
                <button
                  type="button"
                  aria-label=${t.format('event-editor.category.remove', { name })}
                  @click=${() => {
                    this.#set({ categories: draft.categories.filter((other) => other !== name) });
                    this.#focusOn = '[data-field="category"]';
                  }}
                >
                  <bdi>${name}</bdi> <span aria-hidden="true">×</span>
                </button>
              </li>`,
            )}
          </ul>`}
      <div class="fields">
        <label
          >${t.format('event-editor.category')}
          <input
            type="text"
            data-field="category"
            list="known-categories"
            autocomplete="off"
            .value=${live(this.category)}
            @input=${(event: Event) => {
              this.category = (event.target as HTMLInputElement).value;
              this.#changed();
            }}
            @keydown=${(event: KeyboardEvent) => {
              // Enter adds the category; it does not save the event yet.
              if (event.key !== 'Enter' || event.isComposing || this.category.trim() === '') return;
              event.preventDefault();
              add();
            }}
          />
        </label>
        <button type="button" class="quiet" data-add="category" @click=${add}>${icon('plus')}${t.format('event-editor.category.add')}</button>
      </div>
      <datalist id="known-categories">${known.filter((name) => !draft.categories.includes(name)).map((name) => html`<option value=${name}></option>`)}</datalist>
    </fieldset>`;
  }

  // ----- Questions -----

  #dialogs(t: Messages, draft: EventDraft, formats: Formats): TemplateResult | typeof nothing {
    const leaving = this.#guard.dialog(t, 'event-editor.discard.question', () => { this.#close(); });
    if (leaving !== nothing) return leaving;
    const question = this.question;
    if (question === undefined) return nothing;
    if (question.kind === 'conflict') return this.#conflicts(t, question, draft, formats);
    const { edit } = question;
    const button = (label: MessageKey, act: () => void) => html`<button type="button" @click=${act}>${t.format(label)}</button>`;
    const discard = button('conflict.discard', () => { this.#close(); });
    const ask = (heading: MessageKey, explanation: string, buttons: readonly TemplateResult[]) => html`<dialog
      class=${question.kind}
      aria-labelledby="question-heading"
      aria-describedby="question-explanation"
      @cancel=${this.#backToEditing}
    >
      <h3 id="question-heading">${t.format(heading)}</h3>
      <p id="question-explanation">${explanation}</p>
      <div class="actions">${buttons}</div>
    </dialog>`;
    switch (question.kind) {
      case 'deleted':
        return ask('event-editor.deleted.heading', t.format('conflict.recreate.explanation'), [button('conflict.recreate', () => { void this.#persist(edit, 'recreate'); }), discard]);
      case 'gone':
        return ask('event-editor.gone.heading', t.format('event-editor.gone.explanation'), [
          button('event-editor.gone.keep', () => { void this.#create({ object: edit.base, target: edit.target }); }),
          discard,
        ]);
      case 'drops': {
        const { theirs, count } = question;
        return ask('event-editor.drops.heading', t.format('event-editor.drops.explanation', { count }), [
          button('event-editor.drops.confirm', () => { void this.#persist({ ...edit, theirs, mayDrop: count }); }),
          button('conflict.cancel', () => { this.#backToEditing(); }),
        ]);
      }
    }
  }

  #conflicts(t: Messages, question: Extract<Question, { kind: 'conflict' }>, draft: EventDraft, formats: Formats) {
    const { edit, theirs, conflicts, choices } = question;
    const kept = edit.operations.length - conflicts.length;
    const complete = conflicts.every(({ operation }) => choices.has(operation));
    return html`<dialog class="conflict" aria-labelledby="question-heading" aria-describedby="question-explanation" @cancel=${this.#backToEditing}>
      <h3 id="question-heading">${t.format('event-editor.conflict.heading')}</h3>
      <p id="question-explanation">${t.format(edit.choices === undefined ? 'conflict.explanation' : 'conflict.again')}</p>
      ${conflicts.map((conflict) => {
        const { operation, field, mine, several } = conflict;
        const said = (side: 'mine' | 'theirs') => conflictText(conflict, side, draft.time, t, formats, defaultZone(this.timeZone));
        const radio = (choice: EventChoice, text: string) =>
          html`<label
            ><input
              type="radio"
              name=${`conflict-${String(operation)}`}
              value=${choice}
              .checked=${choices.get(operation) === choice}
              @change=${() => { this.question = { ...question, choices: new Map([...choices, [operation, choice]]) }; }}
            />${text}</label
          >`;
        return html`<fieldset data-field=${field}>
          <legend>${t.format(FIELD_NAMES[field])}</legend>
          ${radio('mine', t.format('conflict.mine', { value: said('mine') }))}
          ${radio('theirs', t.format('conflict.theirs', { value: said('theirs') }))}
          ${several && mine !== undefined && conflict.theirs !== undefined ? radio('both', t.format('conflict.both')) : nothing}
        </fieldset>`;
      })}
      ${kept === 0 ? nothing : html`<p>${t.format('conflict.kept', { count: kept })}</p>`}
      <div class="actions">
        <button type="button" ?disabled=${!complete} @click=${() => { void this.#persist({ ...edit, theirs, choices }); }}>${t.format('conflict.save')}</button>
        <button type="button" @click=${this.#backToEditing}>${t.format('conflict.cancel')}</button>
      </div>
    </dialog>`;
  }

  #backToEditing(event?: Event): void {
    event?.preventDefault();
    this.question = undefined;
  }

  // ----- Actions -----

  #submitted(event: SubmitEvent): void {
    event.preventDefault();
    void this.#save();
  }

  async #save(): Promise<void> {
    const { task } = this;
    const initial = this.#initial;
    if (task === undefined || initial === undefined || this.draft === undefined || this.working !== 'no') return;
    const people = this.#people.settled(this.draft.people);
    if (people === undefined) {
      this.#focusOn = this.#people.focus;
      return;
    }
    if (people !== this.draft.people) this.#set({ people });
    const result = this.#result();
    if (result === undefined) return;
    this.problems = this.#check();
    const [first] = this.problems.keys();
    if (first !== undefined) {
      this.#focusOn = `[data-field="${first}"]`;
      return;
    }
    if (task.kind !== 'edit') {
      const { uid, original } = task.kind === 'copy' ? task.change : { uid: '', original: undefined };
      await this.#create(task.kind === 'copy' ? { object: task.change.object, target: { uid, original, scope: task.scope } } : undefined);
      return;
    }
    const operations = eventOperations(initial, result);
    if (operations.length === 0) {
      this.#close();
      return;
    }
    const { change, scope } = task;
    await this.#persist({ base: change.object, target: { uid: change.uid, original: change.original, scope }, operations, splitUid: this.#newUid });
  }

  /** Creates an event: a new one, a copy, or the edit of an occurrence that is not there any more. */
  async #create(copyOf: Parameters<Session['createEvent']>[2]): Promise<void> {
    const { session, collection } = this;
    const draft = this.#result();
    const uid = this.#newUid;
    if (session === undefined || collection === undefined || draft === undefined) return;
    await this.#run(async () => {
      const { id, stale, change } = await session.createEvent(collection, draft, copyOf, uid);
      return () => { this.#saved({ collection, resource: id, created: true, merged: false, stale, change, day: this.#dayOf(draft) }); };
    });
  }

  async #persist(edit: EventEdit, how: 'save' | 'recreate' = 'save'): Promise<void> {
    const { session, collection } = this;
    const draft = this.#result();
    if (session === undefined || collection === undefined || draft === undefined) return;
    await this.#run(async () => {
      const outcome = await (how === 'save' ? session.saveEvent(collection, edit) : session.recreateEvent(collection, edit));
      return () => { this.#follow(edit, outcome, collection, draft); };
    });
  }

  /** What the outcome of a save asks for. */
  #follow(edit: EventEdit, outcome: WithChange<EventSaveOutcome>, collection: string, draft: EventDraft): void {
    switch (outcome.status) {
      case 'saved': {
        const written = outcome.created ?? outcome.written;
        const stale = written.status === 'stale' || outcome.written.status === 'stale';
        this.#saved({ collection, resource: hrefKey(writtenUrl(written)), created: false, merged: outcome.merged, stale, change: outcome.change, day: this.#dayOf(draft) });
        return;
      }
      case 'conflict':
        // A choice that no longer holds is a conflict again, to be made anew: the user has not seen that value yet.
        this.question = { kind: 'conflict', edit, theirs: outcome.theirs, conflicts: outcome.conflicts, choices: withoutChoicesOn(outcome.conflicts, edit.choices) };
        return;
      case 'drops':
        this.question = { kind: 'drops', edit, theirs: outcome.theirs, count: outcome.count };
        return;
      case 'gone':
      case 'deleted':
        this.question = { kind: outcome.status, edit };
        return;
      case 'foreign':
        this.notice = { message: 'event.refused.foreign', alert: true };
        return;
      case 'partial':
        this.notice = { message: 'event-editor.error.partial', error: outcome.cause, alert: true };
        return;
    }
  }

  /**
   * Runs what writes the event that the form holds, then does what the
   * outcome asks for. A host may give the editor something else to edit in
   * the meantime: the outcome is not about that.
   */
  async #run(task: () => Promise<() => void>): Promise<void> {
    const form = this.#initial;
    const current = () => this.#initial === form;
    this.question = undefined;
    this.notice = undefined;
    await operate(
      this,
      async () => {
        const follow = await task();
        if (current()) follow();
      },
      (error) => {
        const known = ERRORS[error.kind];
        return { message: known ?? 'event-editor.error', error, alert: true, advice: known === undefined };
      },
      current,
    );
    // What had the focus lost it while the form was inert.
    if (current()) this.#focusOn = '[type="submit"]';
  }

  /** The day on which an event starts, in the zone of the display. */
  #dayOf({ time }: EventDraft): Temporal.PlainDate {
    return (wallClockIn(time, defaultZone(this.timeZone), this.#names)?.start ?? time.start).toPlainDate();
  }

  #saved(detail: EventSavedDetail): void {
    this.#clear();
    this.dispatchEvent(new CustomEvent<EventSavedDetail>('nm-event-saved', { detail, bubbles: true, composed: true }));
  }

  #close(): void {
    this.#clear();
    this.dispatchEvent(new CustomEvent('nm-event-closed', { bubbles: true, composed: true }));
  }

  #cancelled(): void {
    if (this.working === 'no' && this.#guard.cancel()) this.#close();
  }
}
