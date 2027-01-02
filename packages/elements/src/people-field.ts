// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The people of an event in its form (R-DATA-29): those invited, one line
 * for each, and a field in which a name, a group or an address is typed. What
 * it finds in the address books stands under it as plain buttons, which every
 * keyboard, finger and screen reader knows, rather than as a list of its own
 * making.
 */

import { OPTIONAL, readableAddress, readPerson, REQUIRED, sameAddress, UNANSWERED, writePerson, type CalendarUser, type ContactDirectory, type Correspondent, type DraftPerson, type Session } from '@nymphmist/core';
import { html, nothing, type ReactiveControllerHost } from 'lit';
import { live } from 'lit/directives/live.js';
import { answerText, browserRegion, displayLocale } from './calendar-format.js';
import { roleText } from './event-words.js';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';
import { icon } from './icons.js';
import { aboutField, telling } from './live-region.js';

/** Suggestions shown at once; more words find those beyond. */
const SHOWN = 6;
const ROLES = [REQUIRED, OPTIONAL] as const;
/** Somebody as one invites them, before anyone says otherwise. */
export function invited({ name, address }: CalendarUser): DraftPerson {
  return { name, address, role: REQUIRED, answer: UNANSWERED };
}

export const ANSWERS = ['ACCEPTED', 'TENTATIVE', 'DECLINED', UNANSWERED] as const;

export interface PeopleForm {
  readonly host: Pick<ReactiveControllerHost, 'requestUpdate'>;
  readonly session: () => Session | undefined;
  /** Takes the people as the user now has them, and puts the focus on the control that `focus` selects. */
  readonly changed: (people: readonly DraftPerson[], focus?: string) => void;
}

export class PeopleField {
  readonly #form: PeopleForm;
  /** What is typed to find or to name someone. */
  #typed = '';
  /** Those chosen, who wait for the user to give their own address: nothing says it yet. */
  #waiting: readonly CalendarUser[] | undefined;
  /** That address, as typed. */
  #own = '';
  #problem: { readonly control: 'person' | 'own-address'; readonly message: MessageKey } | undefined;

  constructor(form: PeopleForm) {
    this.#form = form;
  }

  /** Whether something is typed that is not added yet. */
  get pending(): boolean {
    return this.#waiting !== undefined || this.#typed.trim() !== '';
  }

  clear(): void {
    this.#typed = '';
    this.#waiting = undefined;
    this.#own = '';
    this.#problem = undefined;
  }

  /**
   * Settles what is typed and not added yet, before the event is saved: an
   * address invites whom it names, as if it had been added.
   *
   * @returns the people of the event; `undefined` when something is missing, which the field then says
   */
  settled(people: readonly DraftPerson[]): readonly DraftPerson[] | undefined {
    if (!this.pending) return people;
    const typed = this.#typedUser(people);
    const added = this.#waiting ?? (typed === undefined ? undefined : [typed]);
    if (added !== undefined) return this.#with(people, added);
    this.#say('person', 'event-editor.person.unknown');
    return undefined;
  }

  /** Where the focus goes when something is missing. */
  get focus(): string {
    return `[data-field="${this.#waiting === undefined ? 'person' : 'own-address'}"]`;
  }

  #say(control: 'person' | 'own-address', message: MessageKey): void {
    this.#problem = { control, message };
    this.#form.host.requestUpdate();
  }

  /** The people with those added whom the event does not have yet; `undefined` when nothing says who invites them. */
  #with(people: readonly DraftPerson[], added: readonly CalendarUser[]): readonly DraftPerson[] | undefined {
    const session = this.#form.session();
    if (session === undefined) return undefined;
    if (session.organizer() === undefined) {
      const own = readPerson(this.#own);
      if (own === undefined) {
        // Asked for at first; missing the second time.
        if (this.#waiting !== undefined) this.#say('own-address', 'event-editor.own-address.missing');
        this.#waiting = added;
        return undefined;
      }
      void session.setApplicationPreferences({ address: writePerson(own) });
    }
    const known = [...session.ownAddresses(), ...people.map(({ address }) => address)];
    const fresh: DraftPerson[] = [];
    for (const { name, address } of added) {
      if (known.some((other) => sameAddress(other, address))) continue;
      known.push(address);
      fresh.push(invited({ name, address }));
    }
    this.clear();
    return [...people, ...fresh];
  }

  #add(people: readonly DraftPerson[], added: readonly CalendarUser[]): void {
    const all = this.#with(people, added);
    this.#form.changed(all ?? people, this.focus);
  }

  /** Whom the address typed names, as the contact who has it is called, unless a name was typed with it. */
  #typedUser(people: readonly DraftPerson[]): CalendarUser | undefined {
    const typed = readPerson(this.#typed);
    if (typed === undefined || typed.name !== '') return typed;
    const known = this.#find(readableAddress(typed.address), people, browserRegion()).found.flatMap((one) => one.people);
    return known.find(({ address }) => sameAddress(address, typed.address)) ?? typed;
  }

  /** Those of the contacts who answer a search and are not invited yet. */
  #find(search: string, people: readonly DraftPerson[], locale: string): ReturnType<ContactDirectory['correspondents']> {
    const session = this.#form.session();
    const state = session?.state;
    if (session?.contacts === undefined || state?.status !== 'signed-in' || search === '') return { found: [], total: 0 };
    return session.contacts.correspondents({
      search,
      preferences: state.contactPreferences,
      locale,
      limit: SHOWN,
      except: [...session.ownAddresses(), ...people.map(({ address }) => address)],
    });
  }

  /** An address typed names someone; else one name found is meant, and among several the user chooses. */
  #enter(people: readonly DraftPerson[], found: readonly Correspondent[]): void {
    const typed = this.#typedUser(people);
    const [first, second] = found;
    if (typed !== undefined) this.#add(people, [typed]);
    else if (first === undefined) {
      this.#say('person', 'event-editor.person.unknown');
      this.#form.changed(people, this.focus);
    } else if (second === undefined) this.#add(people, first.people);
    else this.#form.changed(people, '.found button');
  }

  /** The arrows go from the field to what it found, and along it. */
  #moved(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const target = event.currentTarget as HTMLElement;
    const stops = [...(target.closest('fieldset')?.querySelectorAll<HTMLElement>('[data-field="person"], .found button') ?? [])];
    const next = stops[stops.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next === undefined) return;
    event.preventDefault();
    next.focus();
  }

  /**
   * @param options.answers whether the organiser notes the answers themself, where no server does
   * @param options.about what is to be said beside them
   */
  render(t: Messages, people: readonly DraftPerson[], { answers, about }: { readonly answers: boolean; readonly about: unknown }) {
    const organizer = this.#form.session()?.organizer();
    return html`<fieldset class="people">
      <legend>${t.format('event-view.attendees')}</legend>
      ${people.map((person, index) => this.#person(t, people, person, index, answers))}
      ${this.#waiting === undefined ? this.#search(t, people) : this.#ownAddress(t, people, this.#waiting)}
      ${organizer === undefined || people.length === 0 ? nothing : html`<p class="hint">${t.format('event-editor.person.as', { address: readableAddress(organizer.address) })}</p>`}
      ${about}
    </fieldset>`;
  }

  #person(t: Messages, people: readonly DraftPerson[], person: DraftPerson, index: number, answers: boolean) {
    const mail = readableAddress(person.address);
    const name = person.name || mail;
    const change = (part: Partial<DraftPerson>): void => {
      this.#form.changed(people.map((other) => (other === person ? { ...other, ...part } : other)));
    };
    const choice = (field: 'role' | 'answer', label: MessageKey, usual: readonly string[], word: (value: string) => string) => html`<select
      data-field=${`${field}-${String(index)}`}
      aria-label=${t.format(label)}
      @change=${(event: Event) => { change({ [field]: (event.target as HTMLSelectElement).value }); }}
    >
      ${(usual.includes(person[field]) ? usual : [...usual, person[field]]).map((value) => html`<option value=${value} .selected=${live(value === person[field])}>${word(value)}</option>`)}
    </select>`;
    const answer = (value: string): string => answerText(value, t);
    return html`<div class="item" role="group" aria-label=${name}>
      <span class="who">${name}${person.name === '' ? nothing : html` <span class="hint">${mail}</span>`}</span>
      <span class="choices">
        ${choice('role', 'event-editor.person.role', ROLES, (value) => roleText(value, t))}
        ${answers ? choice('answer', 'event-editor.person.answer', ANSWERS, answer) : html`<span class="answer">${answer(person.answer)}</span>`}
        <button
          type="button"
          class="quiet only-icon"
          aria-label=${t.format('event-editor.person.remove', { name })}
          @click=${() => { this.#form.changed(people.filter((other) => other !== person), this.focus); }}
        >
          ${icon('close')}
        </button>
      </span>
    </div>`;
  }

  /** A field, the button that takes what is typed in it, and what is to be known about it under them. */
  #control(
    t: Messages,
    control: 'person' | 'own-address',
    { label, hint, value, typed, enter }: { readonly label: MessageKey; readonly hint: MessageKey; readonly value: string; readonly typed: (text: string) => void; readonly enter: () => void },
  ) {
    const problem = this.#problem?.control === control ? this.#problem.message : undefined;
    return html`<div class="fields">
        <label
          >${t.format(label)}
          <input
            type="text"
            inputmode=${control === 'person' ? nothing : 'email'}
            data-field=${control}
            autocomplete=${control === 'person' ? 'off' : 'email'}
            spellcheck="false"
            .value=${live(value)}
            aria-invalid=${problem === undefined ? nothing : 'true'}
            aria-describedby="about-person"
            @input=${(event: Event) => {
              this.#problem = undefined;
              typed((event.target as HTMLInputElement).value);
              this.#form.host.requestUpdate();
            }}
            @keydown=${(event: KeyboardEvent) => {
              this.#moved(event);
              // Enter adds the person; it does not save the event yet.
              if (event.key !== 'Enter' || event.isComposing || !this.pending) return;
              event.preventDefault();
              enter();
            }}
          />
        </label>
        <button type="button" class="quiet" data-add="person" @click=${enter}>${icon('plus')}${t.format('event-editor.person.add')}</button>
      </div>
      ${aboutField('about-person', t.format(hint), problem === undefined ? undefined : t.format(problem))}`;
  }

  /** Asked once, when the first person is chosen (R-PROTO-50). */
  #ownAddress(t: Messages, people: readonly DraftPerson[], waiting: readonly CalendarUser[]) {
    return this.#control(t, 'own-address', {
      label: 'preferences.address',
      hint: 'preferences.address.hint',
      value: this.#own,
      typed: (text) => { this.#own = text; },
      enter: () => { this.#add(people, waiting); },
    });
  }

  #search(t: Messages, people: readonly DraftPerson[]) {
    const asked = this.#typed.trim();
    const { found, total } = this.#find(asked, people, displayLocale(t.locale, browserRegion()));
    const said =
      asked === '' || this.#problem !== undefined || (total === 0 && readPerson(asked) !== undefined)
        ? nothing
        : html`<p class="hint">${total > found.length ? t.format('event-editor.person.found.first', { count: total, shown: found.length }) : t.format('event-editor.person.found', { count: total })}</p>`;
    return html`${this.#control(t, 'person', {
        label: 'event-editor.person',
        hint: 'event-editor.person.hint',
        value: this.#typed,
        typed: (text) => { this.#typed = text; },
        enter: () => {
          if (this.pending) this.#enter(people, found);
          else this.#form.changed(people, this.focus);
        },
      })}
      ${found.length === 0
        ? nothing
        : html`<ul class="found">
            ${found.map(
              (one) => html`<li>
                <button type="button" class="quiet" @click=${() => { this.#add(people, one.people); }} @keydown=${(event: KeyboardEvent) => { this.#moved(event); }}>${this.#suggestion(t, one)}</button>
              </li>`,
            )}
          </ul>`}
      ${telling(said, { name: 'found-count' })}`;
  }

  #suggestion(t: Messages, { kind, name, people }: Correspondent) {
    const [first] = people;
    if (kind === 'group' || first === undefined) return html`${name} <span class="hint">${t.format('event-editor.person.group', { count: people.length })}</span>`;
    const mail = readableAddress(first.address);
    return name === '' ? mail : html`${name} <span class="hint">${mail}</span>`;
  }
}
