// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  type Contact,
  type ContactEditing,
  type ContactRecord,
  displayName,
  type DuplicatePair,
  type DuplicateReason,
  entryOf,
  hrefKey,
  type ItemValue,
  mergeCards,
  type MergeChoice,
  type MergedCards,
  type MergeQuestion,
  parseComponent,
  readContact,
  serialise,
  type Session,
  type SignedIn,
  weightOf,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { live } from 'lit/directives/live.js';
import { browserRegion, displayLocale } from './calendar-format.js';
import { collectionName } from './collection-format.js';
import { type MapLinks, propertyCaption, propertyHeading, telephoneText } from './contact-format.js';
import { formStyles } from './form-styles.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { icon } from './icons.js';
import { thumbnail, thumbnailStyles, valueText } from './item-values.js';
import { anew, telling } from './live-region.js';
import { focusedElement, letGo, ModalDialogs } from './modal-dialogs.js';
import type { ContactPreview } from './nm-contact-view.js';
import { failureNotice, type Notice, noticePanel, noticeStyles, operate, UndoController } from './operation.js';
import { SessionController } from './session-controller.js';

/** One of the two contacts, in the order in which they are shown. */
type Side = 0 | 1;

/** The merge that the dialog asks about (R-DATA-74). */
interface Merging {
  /** The two contacts, as they were when the dialog opened. */
  readonly pair: readonly [ContactEditing, ContactEditing];
  readonly kept: Side;
  /** Whose value stays, by the property of the question: a choice does not change with the card kept. */
  readonly choices: ReadonlyMap<string, Side | 'both'>;
}

const REASONS: Readonly<Record<DuplicateReason['kind'], MessageKey>> = {
  card: 'duplicates.reason.card',
  name: 'duplicates.reason.name',
  email: 'duplicates.reason.email',
  phone: 'duplicates.reason.phone',
};

/** Which value each question keeps, from the point of view of the card kept. */
function mergeChoices({ kept, choices }: Merging): ReadonlyMap<string, MergeChoice> {
  return new Map([...choices].map(([property, choice]) => [property, choice === 'both' ? choice : choice === kept ? 'kept' : 'other']));
}

/**
 * The contacts that may be the same person (R-DATA-73), one pair at a time:
 * why they may be, both in full, and what to do of them. A merge is
 * confirmed in a dialog that asks what must be chosen and shows the contact
 * as it will be (R-DATA-74); a pair of two people is set aside (R-DATA-75).
 *
 * @fires nm-open-url - a link is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
 */
export class NmDuplicates extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    mapLinks: { attribute: false },
    locale: {},
    at: { state: true },
    merging: { state: true },
    notice: { state: true },
    working: { state: true },
  };

  static override styles = [noticeStyles, formStyles, thumbnailStyles, css`
    :host {
      display: block;
      container: nm-duplicates / inline-size;
    }
    h2 {
      margin-block-end: 0.25rem;
    }
    h2:focus {
      outline: none;
    }
    .top {
      margin-block-end: 1rem;
    }
    .place {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem;
      color: var(--_muted);
    }
    .position {
      font-variant-numeric: tabular-nums;
      margin-inline-end: 0.25rem;
    }
    .reasons {
      list-style: none;
      margin: 0 0 0.75rem;
      padding: 0;
      overflow-wrap: anywhere;
    }
    .choices {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.5rem;
    }
    .pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    .pair nm-contact-view + nm-contact-view {
      border-inline-start: 1px solid var(--_edge);
      padding-inline-start: 1rem;
    }
    dialog {
      box-sizing: border-box;
      inline-size: min(40rem, 90vw);
      max-block-size: 90dvh;
      padding-block-end: 0;
    }
    dialog label {
      overflow-wrap: anywhere;
    }
    .preview {
      border: 1px solid var(--_edge);
      border-radius: var(--_card-radius);
      padding: 0.75rem;
      margin-block-end: 1rem;
    }
    /* Too narrow for two columns of a label and a value: one contact above the other. */
    @container nm-duplicates (inline-size < 36rem) {
      .pair {
        grid-template-columns: minmax(0, 1fr);
      }
      .pair nm-contact-view + nm-contact-view {
        border-inline-start: 0;
        border-block-start: 1px solid var(--_edge);
        padding: 1rem 0 0;
      }
    }
    @media print {
      .notice,
      .choices {
        display: none;
      }
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Where map links lead; none when undefined. */
  declare mapLinks: MapLinks | undefined;
  /** The region whose habits dates follow; the browser's by default. */
  declare locale: string | undefined;
  /** The place of the pair shown among all. */
  declare at: number;
  declare merging: Merging | undefined;
  declare notice: Notice | undefined;
  /** A merge or its undo runs; shown after a while (5.4). */
  declare working: 'no' | 'quiet' | 'shown';

  readonly #state = new SessionController(this);
  readonly #undo = new UndoController(this, (_change, undone) => { this.#undone(undone); });
  #english: Messages | undefined;
  /** The two contacts shown, which stay when pairs before them come or go. */
  #shown: string | undefined;
  #listed: readonly DuplicatePair[] | undefined;
  /** Those that the last merge made one. */
  #merged: string | undefined;
  /** The heading is to take the focus, unless something has it. */
  #focusWanted = false;
  /** Who waits for the end of what is being written. */
  readonly #waiting: (() => void)[] = [];

  constructor() {
    super();
    new ModalDialogs(this, 'h2');
    this.mapLinks = undefined;
    this.at = 0;
    this.merging = undefined;
    this.notice = undefined;
    this.working = 'no';
  }

  /**
   * Resolves once nothing is being written any more: true when the element
   * may be removed, false when the user has something to read first, such as
   * why a merge failed.
   */
  async requestLeave(): Promise<boolean> {
    if (this.working === 'no') return true;
    await new Promise<void>((resolve) => {
      this.#waiting.push(resolve);
    });
    return this.notice?.alert !== true;
  }

  /** Gives the focus to the question, from where the pair is read (R-UX-15). */
  focusHeading(): void {
    this.renderRoot.querySelector<HTMLElement>('h2')?.focus();
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed);
    this.focusHeading();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (this.#state.state?.status !== 'signed-in') {
      this.merging = undefined;
      this.notice = undefined;
      return;
    }
    // The pair shown stays the same one while pairs come and go; once it is gone, what comes after it takes its place.
    const pairs = this.#pairs();
    const place = pairs.findIndex((pair) => pair.ids.join('\n') === this.#shown);
    this.at = Math.max(0, Math.min(place === -1 ? this.at : place, pairs.length - 1));
    this.#shown = pairs[this.at]?.ids.join('\n');
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (this.working === 'no') for (const resolve of this.#waiting.splice(0)) resolve();
    // Until the work is done, the pairs are those of before, whose heading goes with the last of them.
    if (!this.#focusWanted || this.working !== 'no' || this.renderRoot.querySelector('dialog') !== null) return;
    this.#focusWanted = false;
    const focused = focusedElement();
    // A button that goes with the pair gives it up too: the next pair is another question.
    if (focused === null || this.renderRoot.contains(focused)) this.focusHeading();
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  /** A merge is several writes, which change the pairs one after the other: those of before stay until it is done. */
  #pairs(): readonly DuplicatePair[] {
    if (this.working === 'no' || this.#listed === undefined) this.#listed = this.session?.duplicates(this.#messages().locale) ?? [];
    return this.#listed;
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.#messages();
    const pairs = this.#pairs();
    const pair = pairs[this.at];
    return html`${noticePanel(t, this, this.#undo)}
      ${pair === undefined ? this.#nothingLeft(t, state) : this.#pairOf(t, pair, pairs.length)}
      ${this.merging === undefined ? nothing : this.#dialog(t, state, this.merging)}`;
  }

  #nothingLeft(t: Messages, state: SignedIn) {
    if (!state.contactsLoaded) return html`<h2 tabindex="-1">${t.format('contact-list.loading')}</h2>`;
    const aside = state.contactPreferences.distinct.length;
    return html`<h2 tabindex="-1">${t.format('duplicates.none')}</h2>
      <p>${t.format('duplicates.none.scope')}</p>
      ${aside === 0
        ? nothing
        : html`<p>${t.format('duplicates.set-aside', { count: aside })}</p>
            <button type="button" class="propose-again" @click=${this.#proposeAgain}>${t.format('duplicates.propose-again')}</button>`}`;
  }

  #pairOf(t: Messages, { ids, reasons }: DuplicatePair, count: number) {
    const [busy, first, last] = [this.working !== 'no', this.at === 0, this.at === count - 1];
    const reason = ({ kind, text }: DuplicateReason) => t.format(REASONS[kind], { text: kind === 'phone' ? telephoneText(text) : text });
    const step = (by: 1 | -1, disabled: boolean) =>
      html`<button
        type="button"
        class="quiet only-icon ${by === 1 ? 'next' : 'previous'}"
        aria-disabled=${disabled || busy ? 'true' : 'false'}
        aria-label=${t.format(by === 1 ? 'duplicates.next' : 'duplicates.previous')}
        title=${t.format(by === 1 ? 'duplicates.next' : 'duplicates.previous')}
        @click=${() => {
          if (!disabled && !busy) this.#go(this.at + by);
        }}
      >
        ${icon(by === 1 ? 'next' : 'previous')}
      </button>`;
    return html`<div class="top">
        <h2 tabindex="-1">${t.format('duplicates.question')}</h2>
        ${telling(
          anew(
            [this.at, count, ...ids].join('\n'),
            html`<div class="position">${t.format('duplicates.position', { at: this.at + 1, count })}</div>
              <ul class="reasons">
                ${reasons.map((one) => html`<li>${reason(one)}</li>`)}
              </ul>`,
          ),
        )}
        <div class="choices">
          <button type="button" class="primary merge" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#askMerge}>${t.format('duplicates.merge')}</button>
          <button type="button" class="distinct" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#setDistinct}>${t.format('duplicates.distinct')}</button>
          ${count === 1 ? nothing : html`<span class="place">${step(-1, first)}${step(1, last)}</span>`}
        </div>
      </div>
      <div class="pair">
        ${ids.map(
          (id) =>
            html`<nm-contact-view .session=${this.session} .messages=${t} .mapLinks=${this.mapLinks} .locale=${this.locale} .contact=${id}></nm-contact-view>`,
        )}
      </div>`;
  }

  #dialog(t: Messages, state: SignedIn, merging: Merging) {
    const { pair, kept } = merging;
    const { merged, preview } = this.#outcome(t, merging);
    const books = pair.map(({ collection }) => state.collections.find((c) => hrefKey(c.url) === collection));
    return html`<dialog aria-labelledby="merge-heading" aria-describedby="merge-explanation" @cancel=${this.#keepBoth}>
      <h3 id="merge-heading">${t.format('duplicates.merge.heading')}</h3>
      <p id="merge-explanation">${t.format('duplicates.merge.explanation')}</p>
      ${pair[0].collection === pair[1].collection
        ? nothing
        : html`<fieldset>
            <legend>${t.format('duplicates.merge.book')}</legend>
            ${books.map((book, side) =>
              this.#radio('book', side === kept, book === undefined ? '' : collectionName(book), () => {
                this.merging = { ...merging, kept: side as Side };
              }),
            )}
          </fieldset>`}
      ${merged.questions.map((question) => this.#question(t, merging, question))}
      ${merged.lost.length === 0
        ? nothing
        : html`<p class="lost">
            ${t.format('duplicates.merge.lost', {
              properties: new Intl.ListFormat(t.locale, { type: 'unit' }).format(merged.lost.map((property) => propertyCaption(property, t))),
            })}
          </p>`}
      <fieldset class="result">
        <legend>${t.format('duplicates.merge.preview')}</legend>
        <nm-contact-view class="preview" .session=${this.session} .messages=${t} .mapLinks=${this.mapLinks} .locale=${this.locale} .preview=${preview}></nm-contact-view>
      </fieldset>
      <div class="actions">
        <button type="button" class="primary confirm-merge" @click=${this.#merge}>${t.format('duplicates.merge.confirm')}</button>
        <button type="button" @click=${this.#keepBoth}>${t.format('duplicates.merge.cancel')}</button>
      </div>
    </dialog>`;
  }

  /** The two values in the order of the contacts behind the dialog, whichever is kept. */
  #question(t: Messages, merging: Merging, { property, compared, kept, other, several }: MergeQuestion) {
    const chosen = merging.choices.get(property) ?? merging.kept;
    const choose = (choice: Side | 'both') => (): void => {
      this.merging = { ...merging, choices: new Map([...merging.choices, [property, choice]]) };
    };
    const values = merging.kept === 0 ? [kept, other] : [other, kept];
    const text = (value: ItemValue) => valueText(t, value, compared, displayLocale(t.locale, this.locale ?? browserRegion()));
    return html`<fieldset>
      <legend>${t.format('conflict.field', { field: propertyHeading(property, t) })}</legend>
      ${values.map((value, side) =>
        this.#radio(`choice-${property}`, chosen === side, html`<bdi>${text(value)}</bdi>${property === 'PHOTO' ? thumbnail(value) : nothing}`, choose(side as Side)),
      )}
      ${several ? this.#radio(`choice-${property}`, chosen === 'both', t.format('conflict.both'), choose('both')) : nothing}
    </fieldset>`;
  }

  #radio(name: string, checked: boolean, content: unknown, choose: () => void) {
    return html`<label><input type="radio" name=${name} .checked=${live(checked)} @change=${choose} />${content}</label>`;
  }

  /** What the merge makes with the choices of the moment. */
  #outcome(t: Messages, merging: Merging): { readonly merged: MergedCards; readonly preview: ContactPreview } {
    const [kept, other] = merging.kept === 0 ? merging.pair : ([merging.pair[1], merging.pair[0]] as const);
    const merged = mergeCards(parseComponent(kept.object.text), parseComponent(other.object.text), mergeChoices(merging));
    const contact: Contact = readContact(merged.card);
    const record: ContactRecord = { entry: entryOf(kept.collection, { ...kept.object, text: serialise(merged.card) }), contact };
    const directory = this.session?.contacts;
    const groups = directory?.groups(t.locale).filter(({ id }) => {
      const members = directory.members(id, t.locale);
      return members?.has(kept.id) === true || members?.has(other.id) === true;
    });
    return { merged, preview: { record, groups: groups?.map(({ name }) => name) ?? [] } };
  }

  #go(at: number): void {
    this.notice = undefined;
    this.#shown = undefined;
    this.at = at;
    this.requestUpdate();
  }

  readonly #askMerge = async (): Promise<void> => {
    const { session } = this;
    const pair = this.#pairs()[this.at];
    if (session === undefined || pair === undefined || this.working !== 'no') return;
    this.notice = undefined;
    try {
      const starts = await Promise.all(pair.ids.map((id) => session.startEdit(id)));
      const [one, other] = starts.map((start) => (start.status === 'editable' ? start.editing : undefined));
      if (one === undefined || other === undefined) {
        const refused = starts.find((start) => start.status === 'refused');
        if (refused !== undefined) this.notice = { message: `editor.refused.${refused.reason}`, alert: true };
        return;
      }
      const [weight, otherWeight] = [one, other].map(({ object }) => weightOf(parseComponent(object.text))) as [number, number];
      this.merging = { pair: [one, other], kept: otherWeight > weight ? 1 : 0, choices: new Map() };
    } catch (error) {
      this.notice = failureNotice(error);
    }
  };

  readonly #keepBoth = (event: Event): void => {
    event.preventDefault();
    this.merging = undefined;
  };

  readonly #merge = async (): Promise<void> => {
    const { session, merging } = this;
    if (session === undefined || merging === undefined || this.working !== 'no') return;
    const [kept, other] = merging.kept === 0 ? merging.pair : [merging.pair[1], merging.pair[0]];
    const ids = this.#pairs()[this.at]?.ids.join('\n');
    this.merging = undefined;
    await operate(this, async () => {
      const outcome = await session.mergeContacts(kept, other, mergeChoices(merging));
      await this.#leaveLast();
      this.#focusWanted = true;
      switch (outcome.status) {
        case 'merged':
          this.#merged = ids;
          this.notice = { message: 'duplicates.merged', args: { name: this.#nameOf(outcome.id) }, alert: false, undo: outcome.change };
          break;
        case 'changed':
          this.notice = { message: 'duplicates.changed', alert: true };
          break;
        case 'both':
          this.notice =
            outcome.cause === undefined ? { message: 'duplicates.both.changed', alert: true } : { message: 'duplicates.both', error: outcome.cause, alert: true, advice: false };
          break;
      }
    });
  };

  /** With the last pair goes all that was shown of it, and what has the focus. */
  async #leaveLast(): Promise<void> {
    if (this.#pairs().length === 1) await letGo();
  }

  /** Both are back, and are shown again. */
  #undone(undone: boolean): void {
    if (undone) this.#shown = this.#merged;
    this.#focusWanted = true;
    this.requestUpdate();
  }

  readonly #setDistinct = async (): Promise<void> => {
    const { session } = this;
    const pair = this.#pairs()[this.at];
    if (session === undefined || pair === undefined || this.working !== 'no') return;
    await this.#leaveLast();
    // The button was pressed twice.
    if (this.#pairs()[this.at]?.ids.join('\n') !== pair.ids.join('\n')) return;
    this.#focusWanted = true;
    await session.setDistinct(pair.ids);
    this.notice = { message: 'duplicates.distinct.done', alert: false };
  };

  readonly #proposeAgain = async (): Promise<void> => {
    await letGo();
    this.notice = undefined;
    this.#focusWanted = true;
    this.at = 0;
    await this.session?.setContactPreferences({ distinct: [] });
  };

  #nameOf(id: string): string {
    const state = this.#state.state;
    const entry = this.session?.contacts?.get(id);
    const order = state?.status === 'signed-in' ? state.contactPreferences.nameOrder : 'formatted';
    return (entry === undefined ? undefined : displayName(entry, order)) ?? this.#messages().format('contact-list.no-name');
  }
}
