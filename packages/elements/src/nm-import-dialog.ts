// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { Formats } from '@nymphmist/calendar-views';
import {
  asDavError,
  chosenItems,
  countPlan,
  DavError,
  type Duplicate,
  type DuplicatePolicy,
  hrefKey,
  ImportError,
  type ImportFailure,
  type ImportItem,
  type ImportPlan,
  type ImportReport,
  type ReadFile,
  type Session,
  type SkippedItem,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { browserRegion, browserTimeZone, displayLocale, hourCycleOf, issueTexts } from './calendar-format.js';
import { collectionName, sortCollections } from './collection-format.js';
import { controlStyles } from './control-styles.js';
import { diagnose } from './diagnosis.js';
import { failureDetails } from './failure.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { checkSize, type ImportReader, readOnPage } from './import-reader.js';
import { alerting, alertStyles, telling } from './live-region.js';
import { SessionController } from './session-controller.js';

/** Items shown at first, and added at each request for more: a file may hold thousands. */
const SHOWN_ITEMS = 100;

const POLICIES: readonly DuplicatePolicy[] = ['skip', 'update', 'copy'];

/** Why a file was not taken. */
type FileProblem = ImportError['kind'] | 'failed' | 'encoding';

/** Where the user is, from the choice of a file to the report. */
type Stage =
  | { readonly step: 'choose'; readonly problem?: FileProblem; readonly name?: string; /** Why the reading failed. */ readonly error?: DavError }
  | { readonly step: 'reading'; readonly name: string }
  /** The encoding is a guess, which the user has to confirm (R-DATA-42). */
  | { readonly step: 'encoding'; readonly name: string; readonly file: ReadFile }
  | { readonly step: 'preview'; readonly name: string; readonly file: ReadFile }
  | { readonly step: 'writing'; readonly name: string; readonly file: ReadFile; readonly target: string; readonly done: number; readonly total: number; readonly stopping: boolean }
  | { readonly step: 'report'; readonly file: ReadFile; readonly target: string; readonly report: ImportReport };

/** What the import would do to an item, for the list. */
type Outcome = 'new' | 'same' | 'skip' | 'update' | 'older' | 'copy' | 'kept';

function outcomeOf(duplicate: Duplicate | undefined, policy: DuplicatePolicy): Outcome {
  if (duplicate === undefined) return 'new';
  if (duplicate.same) return 'same';
  if (policy !== 'update') return policy;
  if (duplicate.kept) return 'kept';
  return duplicate.older ? 'older' : 'update';
}

/**
 * Imports a file of events or contacts (R-DATA-40 to R-DATA-47), in a modal
 * dialog that `show()` opens: the choice of a file, its encoding if that is
 * a guess, a preview that says what would be written and where, with the
 * choices to make, then the progress and a report. Nothing is written before
 * the user has seen the preview.
 *
 * The file is read by `reader`, which an application gives to have it done
 * in a Web Worker (R-DATA-46); without one it is read on the page. An
 * import goes on until it ends or the user stops it: its host keeps the
 * element in the document meanwhile, and closing the page asks first.
 */
export class NmImportDialog extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    reader: { attribute: false },
    locale: { attribute: false },
    timeZone: { attribute: false },
    stage: { state: true },
    target: { state: true },
    plan: { state: true },
    failure: { state: true },
    policy: { state: true },
    notify: { state: true },
    schedules: { state: true },
    shown: { state: true },
    shownSkipped: { state: true },
  };

  static override styles = [alertStyles, controlStyles, css`
    dialog {
      /* Its buttons stay at its foot. */
      scroll-padding-block-end: 4rem;
      inline-size: min(48rem, 90vw);
      box-sizing: border-box;
      max-block-size: 90dvh;
    }
    h2 {
      margin-block: 0 0.75rem;
      overflow-wrap: anywhere;
    }
    h2:focus {
      outline: none;
    }
    p,
    ul {
      margin-block: 0 0.75rem;
    }
    ul {
      padding-inline-start: 1.25rem;
    }
    .samples {
      font-family: monospace;
      overflow-wrap: anywhere;
    }
    .field {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.25rem 0.5rem;
      margin-block-end: 0.75rem;
    }
    fieldset {
      min-inline-size: 0;
      border: 0;
      margin: 0 0 0.75rem;
      padding: 0;
    }
    fieldset p {
      margin-block: 0.25rem;
    }
    label.check {
      display: flex;
      align-items: baseline;
      gap: 0.375rem;
      min-block-size: 1.75rem;
    }
    legend {
      padding: 0;
      font-weight: 600;
    }
    .list {
      max-block-size: 40dvh;
      overflow: auto;
      border: 1px solid var(--_edge);
      border-radius: var(--_radius);
      margin-block-end: 0.75rem;
    }
    table {
      border-collapse: collapse;
      inline-size: 100%;
    }
    caption {
      text-align: start;
      font-weight: 600;
      padding: 0.25rem 0.5rem;
    }
    th,
    td {
      text-align: start;
      vertical-align: top;
      padding: 0.25rem 0.5rem;
      border-block-start: 1px solid var(--_edge);
      overflow-wrap: anywhere;
    }
    td.number {
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    td .issue {
      display: block;
    }
    .more {
      margin: 0.5rem;
    }
    progress {
      inline-size: 100%;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      position: sticky;
      inset-block-end: 0;
      background: Canvas;
      padding-block: 0.75rem;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Reads the file; on the page itself when undefined. */
  declare reader: ImportReader | undefined;
  /** The locale whose region says how dates are written, as in `nm-calendar`. */
  declare locale: string | undefined;
  /** The time zone of the deployment, as in `nm-calendar`. */
  declare timeZone: string | undefined;
  declare stage: Stage | undefined;
  /** The key of the collection to import into. */
  declare target: string | undefined;
  /** What the target already holds of the file; undefined while they are compared. */
  declare plan: ImportPlan | undefined;
  /** Why they could not be compared, or the import not begin. */
  declare failure: DavError | undefined;
  declare policy: DuplicatePolicy;
  declare notify: boolean;
  /** Whether the server tells people by itself (R-PROTO-38); undefined when it cannot be told. */
  declare schedules: boolean | undefined;
  /** How many items the list shows. */
  declare shown: number;
  /** How many of those left out the other list shows. */
  declare shownSkipped: number;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** Ends what is going on: the reading, the comparison or the writing. */
  #task: AbortController | undefined;
  /** The last target of each kind, offered again. */
  readonly #last = new Map<ReadFile['kind'], string>();
  readonly #beforeUnload = (event: BeforeUnloadEvent): void => {
    if (this.stage?.step === 'writing') event.preventDefault();
  };

  constructor() {
    super();
    this.stage = undefined;
    this.target = undefined;
    this.plan = undefined;
    this.failure = undefined;
    this.policy = 'skip';
    this.notify = false;
    this.schedules = undefined;
    this.shown = SHOWN_ITEMS;
    this.shownSkipped = SHOWN_ITEMS;
  }

  /** Opens the dialog, unless it is open; a file given is read at once, where none was chosen yet. */
  show(file?: File): void {
    this.stage ??= { step: 'choose' };
    if (file !== undefined && this.stage.step === 'choose') void this.#read(file);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('beforeunload', this.#beforeUnload);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('beforeunload', this.#beforeUnload);
    this.#leave();
  }

  protected override willUpdate(): void {
    // Signed out: what the file was compared with is gone.
    if (this.stage !== undefined && this.#state.state?.status !== 'signed-in') this.#leave();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog === null) return;
    if (!dialog.open) dialog.showModal();
    // The controls of one step give way to those of the next, and the focus
    // goes with them: to the heading, which is then read out (5.6).
    if (changed.has('stage') && changed.get('stage')?.step !== this.stage?.step) {
      dialog.querySelector<HTMLElement>('[data-first], h2')?.focus();
    }
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  override render() {
    const stage = this.stage;
    if (stage === undefined) return nothing;
    const t = this.#messages();
    return html`<dialog aria-labelledby="heading" @cancel=${this.#cancelled} @close=${this.#closed}>${this.#step(t, stage)}</dialog>`;
  }

  #step(t: Messages, stage: Stage): TemplateResult {
    switch (stage.step) {
      case 'choose':
        return this.#choice(t, stage);
      case 'reading':
        return html`<h2 id="heading" tabindex="-1">${t.format('import.heading')}</h2>
          <p>${t.format('import.reading', { name: stage.name })}</p>
          <div class="actions"><button type="button" class="cancel" @click=${this.#again}>${t.format('import.cancel')}</button></div>`;
      case 'encoding':
        return this.#encoding(t, stage);
      case 'preview':
        return this.#preview(t, stage);
      case 'writing':
        return this.#writing(t, stage);
      case 'report':
        return this.#report(t, stage);
    }
  }

  // ----- The file -----

  #choice(t: Messages, { problem, name = '', error }: Extract<Stage, { step: 'choose' }>) {
    const { bytes = 0, items = 0 } = this.session?.importOptions().limits ?? {};
    return html`<h2 id="heading" tabindex="-1">${t.format('import.heading')}</h2>
      <p>${t.format('import.intro')}</p>
      ${alerting(problem === undefined ? undefined : html`<p>${t.format(`import.error.${problem}`, { name, megabytes: bytes / 1_000_000, items })}</p>${error === undefined ? nothing : html`<p>${t.format(diagnose(error).advice)}</p>`}`)}
      ${error === undefined ? nothing : failureDetails(t, error)}
      <label class="field">${t.format('import.file')} <input data-first type="file" accept=".ics,.ical,.ifb,.vcf,.vcard,text/calendar,text/vcard,text/x-vcard" @change=${this.#chosen} /></label>
      <div class="actions"><button type="button" class="cancel" @click=${this.#leave}>${t.format('import.cancel')}</button></div>`;
  }

  #encoding(t: Messages, { name, file }: Extract<Stage, { step: 'encoding' }>) {
    return html`<h2 id="heading" tabindex="-1">${t.format('import.heading.named', { name })}</h2>
      <p>${t.format('import.encoding')}</p>
      <ul class="samples">
        ${file.samples.map((sample) => html`<li>${sample}</li>`)}
      </ul>
      <p id="encoding-question">${t.format('import.encoding.question')}</p>
      <div class="actions" role="group" aria-labelledby="encoding-question">
        <button
          type="button"
          class="primary accept"
          @click=${() => {
            this.#look(name, file);
          }}
        >
          ${t.format('import.encoding.yes')}
        </button>
        <button
          type="button"
          class="refuse"
          @click=${() => {
            this.stage = { step: 'choose', problem: 'encoding', name };
          }}
        >
          ${t.format('import.encoding.no')}
        </button>
      </div>`;
  }

  #chosen(event: Event): void {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file !== undefined) void this.#read(file);
  }

  async #read(file: File): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    const { name } = file;
    const task = this.#begin();
    this.stage = { step: 'reading', name };
    try {
      const options = session.importOptions();
      checkSize(file, options);
      const read = await (this.reader ?? readOnPage)(file, options, task.signal);
      if (task.signal.aborted) return;
      if (read.encoding === 'windows-1252') this.stage = { step: 'encoding', name, file: read };
      else this.#look(name, read);
    } catch (error) {
      if (task.signal.aborted) return;
      this.stage = error instanceof ImportError ? { step: 'choose', problem: error.kind, name } : { step: 'choose', problem: 'failed', name, error: asDavError(error) };
    }
  }

  // ----- The preview -----

  /** Shows what the file holds, for the collection it names, else the last one imported into, else the first. */
  #look(name: string, file: ReadFile): void {
    const targets = this.#targets(file.kind);
    const target =
      targets.find((collection) => file.name !== undefined && collectionName(collection) === file.name.trim()) ??
      targets.find((collection) => hrefKey(collection.url) === this.#last.get(file.kind)) ??
      targets[0];
    this.stage = { step: 'preview', name, file };
    this.policy = 'skip';
    this.notify = false;
    this.shown = SHOWN_ITEMS;
    this.shownSkipped = SHOWN_ITEMS;
    this.target = target && hrefKey(target.url);
    if (file.items.some((item) => item.notified !== undefined)) void this.#askSchedules();
    void this.#compare(file);
  }

  #targets(kind: ReadFile['kind']) {
    return sortCollections(this.session?.importTargets(kind) ?? [], this.#messages().locale);
  }

  async #askSchedules(): Promise<void> {
    this.schedules = undefined;
    this.schedules = await this.session?.schedules();
  }

  /** Compares the file with the target (R-DATA-43). */
  async #compare(file: ReadFile): Promise<void> {
    const task = this.#begin();
    const { session, target } = this;
    this.plan = undefined;
    this.failure = undefined;
    if (session === undefined || target === undefined || file.items.length === 0) return;
    try {
      const plan = await session.planImport(file, target, task.signal);
      if (!task.signal.aborted) this.plan = plan;
    } catch (error) {
      if (!task.signal.aborted) this.failure = asDavError(error);
    }
  }

  #preview(t: Messages, { name, file }: Extract<Stage, { step: 'preview' }>) {
    const { target, policy, plan, failure } = this;
    const targets = this.#targets(file.kind);
    const chosen = plan === undefined ? [] : chosenItems(plan, policy);
    const nameOf = this.#nameOf(target);
    return html`<form
      @submit=${(event: SubmitEvent) => {
        event.preventDefault();
        if (plan !== undefined && chosen.length > 0) void this.#import(name, file, plan, chosen.length);
      }}
    >
      <h2 id="heading" tabindex="-1">${t.format('import.heading.named', { name })}</h2>
      <p>${t.format(`import.count.${file.kind}`, { count: file.items.length })}</p>
      ${file.items.length === 0
        ? nothing
        : targets.length === 0
          ? html`<p class="alert">${t.format(`import.no-target.${file.kind}`)}</p>`
          : html`<label class="field"
                >${t.format('import.target')}
                <select
                  class="target"
                  @change=${(event: Event) => {
                    this.target = (event.target as HTMLSelectElement).value;
                    this.policy = 'skip';
                    void this.#compare(file);
                  }}
                >
                  ${targets.map((collection) => {
                    const key = hrefKey(collection.url);
                    return html`<option value=${key} ?selected=${key === target}>${collectionName(collection)}</option>`;
                  })}
                </select></label
              >
              ${telling(plan !== undefined ? this.#counts(t, plan) : failure === undefined ? html`<p>${t.format('import.comparing', { name: nameOf })}</p>` : nothing)}
              ${alerting(failure === undefined ? undefined : html`<p>${t.format('import.compare.failed', { name: nameOf })}</p><p>${t.format(diagnose(failure).message)} ${t.format(diagnose(failure).advice)}</p>`)}
              ${failure === undefined ? nothing : failureDetails(t, failure)}
              ${plan === undefined ? nothing : this.#policy(t, plan)} ${plan === undefined ? nothing : this.#notification(t, file, chosen)}`}
      ${file.items.length === 0 ? nothing : this.#list(t, file, plan)} ${this.#skipped(t, file)}
      <div class="actions">
        <button type="submit" class="import" ?disabled=${chosen.length === 0}>${t.format(`import.submit.${file.kind}`, { count: chosen.length })}</button>
        <button type="button" class="quiet other-file" @click=${this.#again}>${t.format('import.other-file')}</button>
        <button type="button" class="cancel" @click=${this.#leave}>${t.format('import.cancel')}</button>
      </div>
    </form>`;
  }

  #counts(t: Messages, plan: ImportPlan) {
    const counts = countPlan(plan);
    const line = (key: MessageKey, count: number) => (count === 0 ? nothing : html`<li>${t.format(key, { count })}</li>`);
    return html`<ul class="counts">
      ${line('import.new', counts.added)} ${line('import.same', counts.same)} ${line('import.differing', counts.differing)}
    </ul>`;
  }

  /** What becomes of the items that are there already, and differ (R-DATA-44). */
  #policy(t: Messages, plan: ImportPlan) {
    const { differing, older, kept } = countPlan(plan);
    if (differing === 0) return nothing;
    return html`<fieldset class="policy">
      <legend>${t.format('import.policy')}</legend>
      ${POLICIES.map(
        (policy) =>
          html`<label class="check"
            ><input
              type="radio"
              name="policy"
              value=${policy}
              .checked=${policy === this.policy}
              @change=${() => {
                this.policy = policy;
              }}
            />${t.format(`import.policy.${policy}`)}</label
          >`,
      )}
      ${older === 0 ? nothing : html`<p>${t.format('import.older', { count: older })}</p>`} ${kept === 0 ? nothing : html`<p>${t.format('import.kept', { count: kept })}</p>`}
    </fieldset>`;
  }

  /** Whom the server would write to, which is not wanted unless the user says so (R-DATA-47). */
  #notification(t: Messages, file: ReadFile, chosen: readonly number[]) {
    const { schedules } = this;
    if (schedules === false) return nothing;
    const count = (who: ImportItem['notified']) => chosen.filter((index) => file.items[index]?.notified === who).length;
    const [attendees, organizer] = [count('attendees'), count('organizer')];
    if (attendees + organizer === 0) return nothing;
    return html`<fieldset class="notify">
      <legend>${t.format('import.notify')}</legend>
      ${attendees === 0 ? nothing : html`<p>${t.format('import.notify.attendees', { count: attendees })}</p>`}
      ${organizer === 0 ? nothing : html`<p>${t.format('import.notify.organizer', { count: organizer })}</p>`}
      <p>${t.format(schedules === true ? 'import.notify.yes' : 'import.notify.maybe')}</p>
      <label class="check"
        ><input
          type="checkbox"
          aria-describedby="notify-hint"
          .checked=${this.notify}
          @change=${(event: Event) => {
            this.notify = (event.target as HTMLInputElement).checked;
          }}
        />${t.format('import.notify.option')}</label
      >
      <p class="hint" id="notify-hint">${t.format('import.notify.hint')}</p>
    </fieldset>`;
  }

  /** The items, with what the import would do to each. */
  #list(t: Messages, file: ReadFile, plan: ImportPlan | undefined) {
    const { items, kind } = file;
    const when = kind === 'calendar' ? this.#timeFormat(t) : undefined;
    // Focusable, so that the keyboard can scroll it in every browser.
    return html`<div class="list" role="region" tabindex="0" aria-labelledby="list-caption">
      <table>
        <caption id="list-caption">
          ${t.format('import.list')}
        </caption>
        <thead>
          <tr>
            <th scope="col">${t.format(`import.list.title.${kind}`)}</th>
            ${when === undefined ? nothing : html`<th scope="col">${t.format('import.list.when')}</th>`}
            <th scope="col">${t.format('import.list.outcome')}</th>
          </tr>
        </thead>
        <tbody>
          ${items.slice(0, this.shown).map(
            (item, index) =>
              html`<tr>
                <td>
                  <bdi>${this.#titleOf(t, file, item.title)}</bdi> ${issueTexts(new Set(item.issues), t).map((text) => html`<span class="issue">${text}</span>`)}
                </td>
                ${when === undefined ? nothing : html`<td>${when(item)}</td>`}
                <td>${plan === undefined ? nothing : t.format(`import.outcome.${outcomeOf(plan.duplicates[index], this.policy)}`)}</td>
              </tr>`,
          )}
        </tbody>
      </table>
      ${this.#more(t, items.length - this.shown, () => (this.shown += SHOWN_ITEMS))}
    </div>`;
  }

  #more(t: Messages, left: number, show: () => void) {
    return left > 0 ? html`<button type="button" class="more" @click=${show}>${t.format('import.more', { count: left })}</button>` : nothing;
  }

  /** What is not imported, with the reason and where it is in the file (R-DATA-43). */
  #skipped(t: Messages, { kind, skipped }: ReadFile) {
    if (skipped.length === 0) return nothing;
    const reason = ({ reason }: SkippedItem) => t.format(reason === 'incomplete' ? `import.skip.incomplete.${kind}` : `import.skip.${reason}`);
    return html`<details class="skipped">
      <summary>${t.format('import.skipped', { count: skipped.length })}</summary>
      <div class="list" role="region" tabindex="0" aria-label=${t.format('import.skipped', { count: skipped.length })}>
        <table>
          <thead>
            <tr>
              <th scope="col">${t.format('import.skipped.line')}</th>
              <th scope="col">${t.format('import.skipped.title')}</th>
              <th scope="col">${t.format('import.skipped.reason')}</th>
            </tr>
          </thead>
          <tbody>
            ${skipped.slice(0, this.shownSkipped).map(
              (item) =>
                html`<tr>
                  <td class="number">${item.line}</td>
                  <td><bdi>${item.title}</bdi></td>
                  <td>${reason(item)}</td>
                </tr>`,
            )}
          </tbody>
        </table>
        ${this.#more(t, skipped.length - this.shownSkipped, () => (this.shownSkipped += SHOWN_ITEMS))}
      </div>
    </details>`;
  }

  #titleOf(t: Messages, { kind }: ReadFile, title: string): string {
    if (title !== '') return title;
    return t.format(kind === 'calendar' ? 'calendar.untitled' : 'contact-list.no-name');
  }

  /** The name of a collection, empty when it is no longer listed. */
  #nameOf(key: string | undefined): string {
    const state = this.#state.state;
    const collection = state?.status === 'signed-in' ? state.collections.find((c) => hrefKey(c.url) === key) : undefined;
    return collection === undefined ? '' : collectionName(collection);
  }

  /** Writes when events are, as the calendar does: in its time zone, with its clock. */
  #timeFormat(t: Messages): (item: ImportItem) => string {
    const state = this.#state.state;
    const preferences = state?.status === 'signed-in' ? state.calendarPreferences : undefined;
    const region = this.locale ?? browserRegion();
    const formats = new Formats(displayLocale(t.locale, region), preferences?.hourCycle ?? hourCycleOf(region));
    const zone = preferences?.timeZone ?? this.timeZone ?? browserTimeZone();
    return ({ time }) => {
      if (time === undefined) return '';
      const at = (ms: number) => Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(time.kind === 'instant' ? zone : 'UTC').toPlainDateTime();
      const when = formats.when({ start: at(time.start), end: at(time.end), allDay: time.kind === 'date' }, { year: true });
      return time.recurring ? formats.list([when, t.format('calendar.note.repeats')]) : when;
    };
  }

  // ----- The writing and its report -----

  async #import(name: string, file: ReadFile, plan: ImportPlan, total: number): Promise<void> {
    const { session } = this;
    if (session === undefined) return;
    const task = this.#begin();
    const target = plan.collection;
    this.#last.set(file.kind, target);
    this.stage = { step: 'writing', name, file, target, done: 0, total, stopping: false };
    // A server that tells nobody needs not be told to keep quiet: the events stay as the file has them.
    const notify = this.notify || this.schedules === false;
    // Gone meanwhile when the user signed out, or the element was taken from the page.
    const goOn = (next: (now: Extract<Stage, { step: 'writing' }>) => Stage): void => {
      if (this.stage?.step === 'writing') this.stage = next(this.stage);
    };
    try {
      const report = await session.importItems(file, plan, { policy: this.policy, notify }, {
        signal: task.signal,
        onProgress: ({ done }) => {
          goOn((now) => ({ ...now, done }));
        },
      });
      goOn(() => ({ step: 'report', file, target, report }));
    } catch (error) {
      // Nothing was written: the collection is no longer there, for instance.
      this.plan = undefined;
      this.failure = asDavError(error);
      goOn(() => ({ step: 'preview', name, file }));
    }
  }

  #writing(t: Messages, { target, done, total, stopping }: Extract<Stage, { step: 'writing' }>) {
    return html`<h2 id="heading" tabindex="-1">${t.format('import.writing', { name: this.#nameOf(target) })}</h2>
      <progress max=${total} value=${done} aria-labelledby="heading"></progress>
      <p>${t.format('common.progress', { done, total })}</p>
      <div class="actions">
        <button type="button" class="stop" aria-disabled=${stopping ? 'true' : 'false'} @click=${this.#stop}>${t.format(stopping ? 'common.stopping' : 'common.stop')}</button>
      </div>`;
  }

  #stop(): void {
    if (this.stage?.step === 'writing') this.stage = { ...this.stage, stopping: true };
    this.#task?.abort();
  }

  #report(t: Messages, { file, target, report }: Extract<Stage, { step: 'report' }>) {
    const { created, updated, ended } = report;
    // The item that ended the import is one to try again, not one that the server refused.
    const stopped = ended !== undefined && ended !== 'aborted' ? report.failures.at(-1) : undefined;
    const failures = stopped === undefined ? report.failures : report.failures.slice(0, -1);
    const left = report.left + (stopped === undefined ? 0 : 1);
    return html`<h2 id="heading" tabindex="-1">${t.format(`import.report.created.${file.kind}`, { count: created, name: this.#nameOf(target) })}</h2>
      ${updated === 0 ? nothing : html`<p>${t.format('import.report.updated', { count: updated })}</p>`}
      ${ended === undefined
        ? nothing
        : html`<div class="alert">
            <p>${this.#ending(t, ended, stopped)}</p>
            ${left === 0 ? nothing : html`<p>${t.format('import.report.left', { count: left })}</p>`}
          </div>`}
      ${failures.length === 0
        ? nothing
        : html`<p>${t.format('import.report.failed', { count: failures.length })}</p>
            ${this.#failures(t, file, failures)}`}
      <div class="actions">
        <button type="button" class="primary close" @click=${this.#leave}>${t.format('import.close')}</button>
        <button type="button" class="quiet other-file" @click=${this.#again}>${t.format('import.other-file')}</button>
      </div>`;
  }

  /** Why an import ended before its end. */
  #ending(t: Messages, kind: DavError['kind'], stopped: ImportFailure | undefined): string {
    if (kind === 'aborted') return t.format('import.ended.aborted');
    if (stopped?.status === 507) return t.format('import.ended.full');
    if (stopped?.status === 429 || stopped?.status === 503) return t.format('import.ended.busy');
    return t.format(diagnose(new DavError(kind, '')).message);
  }

  #failures(t: Messages, file: ReadFile, failures: readonly ImportFailure[]) {
    return html`<div class="list" role="region" tabindex="0" aria-label=${t.format('import.report.failed', { count: failures.length })}>
      <table>
        <thead>
          <tr>
            <th scope="col">${t.format(`import.list.title.${file.kind}`)}</th>
            <th scope="col">${t.format('import.skipped.reason')}</th>
            <th scope="col">${t.format('import.failure.answer')}</th>
          </tr>
        </thead>
        <tbody>
          ${failures.map(
            ({ index, kind, status }) =>
              html`<tr>
                <td><bdi>${this.#titleOf(t, file, file.items[index]?.title ?? '')}</bdi></td>
                <td>${t.format(FAILURES[kind] ?? 'import.failure.refused')}</td>
                <td>${status === undefined ? nothing : `HTTP ${String(status)}`}</td>
              </tr>`,
          )}
        </tbody>
      </table>
    </div>`;
  }

  // ----- Moving between the steps -----

  /** Ends what is going on, and starts something else. */
  #begin(): AbortController {
    this.#task?.abort();
    return (this.#task = new AbortController());
  }

  /** Back to the choice of a file. */
  #again(): void {
    this.#task?.abort();
    this.stage = { step: 'choose' };
  }

  /** Closes the dialog. */
  #leave(): void {
    this.#task?.abort();
    // Closed first, it gives the focus back; removed, it would not.
    this.renderRoot.querySelector('dialog')?.close();
    this.stage = undefined;
    this.plan = undefined;
    this.failure = undefined;
  }

  /** Escape leaves what is only read or shown, not a writing, which is stopped on purpose. */
  #cancelled(event: Event): void {
    // A file input tells in the same way that no file was chosen.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (this.stage?.step === 'reading') this.#again();
    else if (this.stage?.step !== 'writing') this.#leave();
  }

  /** Browsers let the user close a dialog that refuses to: one that writes opens again. */
  #closed(event: Event): void {
    const dialog = event.currentTarget as HTMLDialogElement;
    if (this.stage === undefined || dialog.open) return;
    if (this.stage.step === 'writing') dialog.showModal();
    else this.#leave();
  }
}

const FAILURES: Partial<Record<ImportFailure['kind'], MessageKey>> = {
  'precondition-failed': 'import.failure.changed',
  'too-large': 'import.failure.too-large',
  'server-error': 'import.failure.failed',
};
