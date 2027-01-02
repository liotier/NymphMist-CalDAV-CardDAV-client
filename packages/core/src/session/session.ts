// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readDetails, readRecurrence, type EventDetails, type EventRecurrence } from '../calendar/details.js';
import { EventDirectory, type Occurrence, type Reminder } from '../calendar/directory.js';
import type { EventDraft } from '../calendar/draft.js';
import { editScopes, isForeign, openDraft, putBack, type EditScope, type EventTarget, type EventWrite } from '../calendar/edit.js';
import {
  createEvent as createEventOnServer,
  deleteFromServer as deleteEventOnServer,
  moveEvent as moveEventOnServer,
  recreateEvent as recreateEventOnServer,
  saveEvent as saveEventOnServer,
  type EventDeleteOutcome,
  type EventEdit,
  type EventSaveOutcome,
} from '../calendar/save.js';
import { busyChange, readBusyTimesStatus, type BusyTimesFailure, type BusyTimesStatus } from '../calendar/busy-calendar.js';
import { type PersonBusy, queryFreeBusy, requestFreeBusy } from '../calendar/free-busy.js';
import { placeOccurrence, type Placed, type PlacedEdit, type Placement } from '../calendar/place.js';
import { isMail, readPerson, readUser, roleOf, type CalendarUser } from '../calendar/people.js';
import { autoSchedules, notifiedOf, type Notified } from '../calendar/scheduling.js';
import { ZoneNames } from '../calendar/zones.js';
import { ContactDirectory, type ContactEntry } from '../contacts/directory.js';
import { distinctPair, type DuplicatePair } from '../contacts/duplicates.js';
import { draftItems, stamp, type DraftItem } from '../contacts/edit.js';
import { planGroups, type GroupChange, type GroupMover, type GroupWrite } from '../contacts/group-plan.js';
import { cardModels, groupKey, newGroupCard, withCategory, withMember, withMemberReplaced, type GroupModel } from '../contacts/groups.js';
import type { MergeChoices } from '../contacts/merge.js';
import { CALENDAR_PREFERENCES, readCalendarPreferences, type CalendarPreferences } from '../calendar/preferences.js';
import { CONTACT_PREFERENCES, readContactPreferences, type ContactPreferences } from '../contacts/names.js';
import {
  createContact as createOnServer,
  deleteContact as deleteOnServer,
  moveContact as moveOnServer,
  recreateContact as recreateOnServer,
  saveChange,
  saveContact as saveOnServer,
  type ChangeOutcome,
  type ContactEdit,
  type SaveOutcome,
} from '../contacts/save.js';
import { memberKey, readContact, type Contact } from '../contacts/vcard.js';
import {
  colorValue,
  countContents,
  createCollection as createCollectionOnServer,
  deleteCollection as deleteCollectionOnServer,
  updateCollection as updateCollectionOnServer,
  type CollectionChange,
  type CollectionContents,
  type CollectionKind,
  type CollectionWrite,
} from '../dav/collections.js';
import { discover, readPrincipal, vcardVersion, type CollectionInfo, type Principal } from '../dav/discovery.js';
import { asDavError, DavError } from '../dav/errors.js';
import { hrefKey } from '../dav/href.js';
import { type AllowedServers, readServer } from '../dav/server.js';
import { DavTransport, type Credentials } from '../dav/transport.js';
import type { XmlParser } from '../dav/xml.js';
import { deleteObject, recreateObject, updateObject, writtenUrl, type Written } from '../dav/objects.js';
import { WritesAhead } from './ahead.js';
import { files, merging } from './later.js';
import { type LeftAlone, severalAtOnce, type SeveralOptions, type SeveralOutcome, type SeveralReport } from './several.js';
import { createVersion, currentObject, deleteVersion, moveBack, onVersion, sameText, withLineEnds, type DeleteOutcome, type MoveOutcome } from '../dav/writes.js';
import { ContentLineError } from '../model/content-line.js';
import type { ExportedFile } from '../io/export.js';
import { DEFAULT_IMPORT_LIMITS, type ImportFile, type ImportLimits, type ImportOptions } from '../io/item.js';
import type { ImportChoices, ImportPlan } from '../io/plan.js';
import type { ImportProgress, ImportReport } from '../io/write.js';
import { addAll } from '../lists.js';
import { findComponents, firstProperty } from '../model/edit.js';
import { parseComponent, serialise, type Component } from '../model/content-line.js';
import { sanitiseInput } from '../model/text.js';
import { productId } from '../product.js';
import { MemoryCache, memoryCacheProvider, type AccountCache, type CacheProvider } from '../sync/cache.js';
import { databaseName } from '../sync/indexeddb-store.js';
import type { StoreChange, StoredObject } from '../sync/store.js';
import { refresh, type RefreshResult } from '../sync/sync.js';
import { isRefusal, PREFERENCE_PROPERTIES, preferencesOf, writePreferences } from './preference-server.js';
import {
  APPLICATION_PREFERENCES,
  changedTexts,
  preferenceTexts,
  readApplicationPreferences,
  readKeptTexts,
  readPreferenceTexts,
  settleTexts,
  type ApplicationPreferences,
  type Preferences,
  type PreferenceTexts,
} from './preferences.js';
import { singleTab, type TabCoordinator, type TabMessage } from './tabs.js';

/**
 * Where the credentials of a session are kept between page loads: memory
 * and `sessionStorage` in the application (R-SEC-10, ADR 0014), nothing in
 * tests. Injected, because the core touches no storage itself (R-ARCH-1).
 */
export interface CredentialStore {
  load(): KeptCredentials | undefined;
  save(credentials: KeptCredentials): void;
  clear(): void;
}

/**
 * Who signs in. Without a password, the session sends none: the `fetch` of
 * its host says who the user is (R-EMB-5), and the user name only names the
 * cache of the account.
 */
export interface SignInCredentials {
  readonly username: string;
  readonly password?: string;
}

/** Credentials, and where they belong: they are sent nowhere else (R-SEC-12). */
export interface KeptCredentials extends Credentials {
  /** Pinned mode: the DAV base. Open mode: the address of the principal, from which a reload starts again (7.2). */
  readonly server?: string;
}

/**
 * Something that went wrong without keeping the user from anything, such as
 * a browser that no longer takes the local copy (R-SEC-41). Its error may
 * hold addresses, and the user name with them; never the password.
 */
export interface Diagnostic {
  /** What was being done: telling a subscriber, using the local copy, keeping the preferences on the server, or asking whether it sends invitations. */
  readonly during: 'listener' | 'cache' | 'preferences' | 'scheduling';
  readonly error: DavError;
}

/** One of `base` and `servers` is given (7.2). */
export interface SessionOptions {
  /** Pinned mode: the DAV base; credentials go to its origin only (R-SEC-12). */
  readonly base?: string | URL;
  /** Open mode: the servers that the user may name at sign-in; credentials go to that one only. */
  readonly servers?: AllowedServers;
  /** Sends every request; a host may add its own authentication here (R-EMB-5). */
  readonly fetch: typeof fetch;
  readonly xml: XmlParser;
  readonly credentialStore?: CredentialStore;
  /** Timeout of each request, in milliseconds; the transport's default otherwise. */
  readonly timeoutMs?: number;
  /** Where synchronised data is kept (2.5); in memory, for this session only, otherwise. */
  readonly cache?: CacheProvider;
  /** Coordination with other tabs (R-ARCH-8); none otherwise. */
  readonly tabs?: TabCoordinator;
  /** The clock, in milliseconds, that paces the publication of a long synchronisation and dates writes; `Date.now` otherwise. */
  readonly now?: () => number;
  /** The application's version, written in PRODID (R-DATA-6); "0.0.0" otherwise. */
  readonly version?: string;
  /** What a file to import may hold (R-DATA-46); `DEFAULT_IMPORT_LIMITS` otherwise. */
  readonly importLimits?: ImportLimits;
  /**
   * Hears of what goes wrong without stopping anything, for a log that the
   * user can look at (R-SEC-41). Without it, what a subscriber throws is an
   * uncaught error, as that of an event listener is, and the rest is dropped.
   */
  readonly onDiagnostic?: (diagnostic: Diagnostic) => void;
}

export interface SignInOptions {
  /**
   * A principal or collection URL typed by the user when discovery from the
   * base fails (7.2, "advanced"). It must be on the base's origin.
   */
  readonly start?: string | URL;
  /** Open mode: the server, as the user typed it (`readServer`). */
  readonly server?: string;
}

/** The last refresh of a signed-in session (R-ARCH-5). */
export interface SyncStatus {
  readonly running: boolean;
  /** When the last refresh that succeeded ended. */
  readonly lastSuccess: Date | undefined;
  /** Why the last refresh failed; `undefined` after a success. */
  readonly error: DavError | undefined;
  /** The collections that `error` is about (keys, `hrefKey`), the others being up to date; none when it is about the whole refresh. */
  readonly failed: readonly string[];
}

/**
 * The server refused the credentials during the session (R-SIGN-10): the
 * password must be typed again, over the current screen.
 */
export type Reauthentication =
  | { readonly status: 'needed' }
  | { readonly status: 'checking' }
  | { readonly status: 'failed'; readonly error: DavError };

export interface SignedIn {
  readonly status: 'signed-in';
  readonly username: string;
  readonly principal: Principal;
  /** The collections of the last listing, by discovery or by a refresh. */
  readonly collections: readonly CollectionInfo[];
  /**
   * Keys (`hrefKey`) of the collections the user chose to show (7.3), or
   * `undefined` until the first choice: then every selectable collection is
   * shown. Only shown collections are synchronised.
   */
  readonly shown: ReadonlySet<string> | undefined;
  readonly sync: SyncStatus;
  /** Grows whenever the cache changes, here or in another tab: views read it again. */
  readonly revision: number;
  readonly reauthentication: Reauthentication | undefined;
  /** The contacts of the cache are in `Session.contacts`; until then, the contact list is loading. */
  readonly contactsLoaded: boolean;
  /** The events of the cache are in `Session.events`; until then, the calendar is loading. */
  readonly eventsLoaded: boolean;
  readonly contactPreferences: ContactPreferences;
  readonly calendarPreferences: CalendarPreferences;
  readonly applicationPreferences: ApplicationPreferences;
  /**
   * Where the preferences are kept (R-PROTO-50): on the server; on this
   * browser until the server can be reached again; or on this browser
   * alone, because the server refuses them.
   */
  readonly preferencesKept: 'server' | 'pending' | 'browser';
  /** The reminders that the user dismissed, by `Reminder.id`, with the instant when each rang. Kept on this browser. */
  readonly dismissedReminders: ReadonlyMap<string, number>;
  /** How the calendars are that say when their owner is busy, and nothing more (R-DATA-71), by their key; none that was not asked for yet. */
  readonly busyTimes: ReadonlyMap<string, BusyTimesStatus>;
}

/** A contact read from the cache for display (5.2). */
export interface ContactRecord {
  readonly entry: ContactEntry;
  /** `undefined` when the resource is not a readable vCard. */
  readonly contact: Contact | undefined;
}

/** An occurrence's event read from the cache for display (5.1). */
export interface EventRecord {
  readonly occurrence: Occurrence;
  readonly details: EventDetails;
  /** How the event repeats, as its master says, for an override too; `undefined` when it does not. */
  readonly recurrence: EventRecurrence | undefined;
  /** It may be edited: its calendar can be written, and it holds nothing but events (5.4, R-DATA-23). */
  readonly writable: boolean;
}

/** A contact as an editor starts from (M4): the version in the cache, and its editable items. */
export interface ContactEditing {
  readonly id: string;
  /** The `hrefKey` of its address book. */
  readonly collection: string;
  /** The version the edit starts from: its base (R-UX-1). */
  readonly object: StoredObject;
  /** Written back in its own version (R-DATA-10). */
  readonly version: '3.0' | '4.0';
  readonly items: readonly DraftItem[];
}

/**
 * Why a contact cannot be edited: gone from the cache; in an address book
 * the account may not write (5.4); not read back since the last write, so
 * the cache does not hold the server's version (R-PROTO-32); not a vCard
 * that could be read; or a vCard version other than 3.0 and 4.0 (R-DATA-10,
 * R-DATA-11).
 */
export type EditRefusal = 'missing' | 'read-only' | 'stale' | 'unreadable' | 'version';

export type EditStart = { readonly status: 'editable'; readonly editing: ContactEditing } | { readonly status: 'refused'; readonly reason: EditRefusal };

/**
 * A contact as a deletion or a move starts from (R-PROTO-33, R-PROTO-34):
 * the version in the cache, whatever it holds; or why it cannot be changed.
 */
export type ChangeStart =
  | { readonly status: 'ready'; readonly collection: string; readonly object: StoredObject }
  | { readonly status: 'refused'; readonly reason: Extract<EditRefusal, 'missing' | 'read-only' | 'stale'> };

/** A card that can be edited here (R-DATA-10), or why it cannot. */
function editableCard(text: string): { readonly card: Component; readonly version: '3.0' | '4.0' } | 'unreadable' | 'version' {
  let card;
  try {
    card = parseComponent(text);
  } catch {
    return 'unreadable';
  }
  if (card.name.toUpperCase() !== 'VCARD') return 'unreadable';
  const version = firstProperty(card, 'VERSION')?.value.trim();
  return version === '3.0' || version === '4.0' ? { card, version } : 'version';
}

/** How the merge of two contacts ended (R-PROTO-44). */
export type MergeOutcome =
  /** One contact is left, `id`. */
  | { readonly status: 'merged'; readonly id: string }
  /** Someone changed or deleted one of them meanwhile: nothing was written, and the cache has what is there now. */
  | { readonly status: 'changed' }
  /** The merged card is written, but the other could not be deleted after it, or was changed meanwhile (`cause` is then `undefined`): both are there. */
  | { readonly status: 'both'; readonly id: string; readonly cause: DavError | undefined };

/** A change made here that `Session.undo` can take back (R-UX-8): of one resource, but for a merge and for an action on several contacts. */
export interface UndoableChange {
  /** The `hrefKey` of its calendar or address book. */
  readonly collection: string;
  /** What the server held; `undefined` for what was created. */
  readonly before: StoredObject | undefined;
  /** What it holds since; `undefined` for what was deleted. */
  readonly after: StoredObject | undefined;
  /** The `hrefKey` of the collection that `after` was moved to. */
  readonly movedTo?: string;
  /** What was written before it, the last first: of a merge, whose deletion is taken back first. */
  readonly also?: readonly UndoableChange[];
  /** `also` is what was done to the other contacts of an action on several (R-PROTO-45): no part waits for another. */
  readonly several?: true;
  /** A part is missing, since the server did not say what it holds of it: the rest alone can be taken back. */
  readonly incomplete?: true;
}

/**
 * How a write ended, with the change that `Session.undo` can take back
 * (R-UX-8): that of one resource, read back since, into which nobody else's
 * change was merged, and of which the server has told nobody. Otherwise
 * `change` is `undefined`.
 */
export type WithChange<Outcome> = Outcome & { readonly change?: UndoableChange | undefined };

/** What was created (R-PROTO-30). */
export interface Created {
  /** The `hrefKey` of the new resource. */
  readonly id: string;
  /** It could not be read back (R-PROTO-32): it is listed once a refresh has brought it. */
  readonly stale: boolean;
}

/** An event as an edit, a deletion or a move starts from (M6). */
export interface EventChange {
  /** The `hrefKey` of its calendar. */
  readonly collection: string;
  /** The version in the cache: the base of the edit (R-UX-1). */
  readonly object: StoredObject;
  readonly uid: string;
  /** The occurrence the user chose, `EventTarget.original`. */
  readonly original: number;
  /** What a change may be about, the narrowest first; never empty (R-DATA-25). */
  readonly scopes: readonly EditScope[];
  /** What the user is to the event (R-DATA-29). */
  readonly role: 'organizer' | 'attendee' | 'other';
  /** Whom the event names as its organiser. */
  readonly organizer: CalendarUser | undefined;
  /** Whom a scheduling server would tell (R-PROTO-38); see `Session.schedules`. */
  readonly notified: Notified | undefined;
}

/**
 * Why an event cannot be changed: gone from the cache; in a calendar the
 * account may not write (5.4); not read back since the last write
 * (R-PROTO-32); not readable; or in an object that holds something else
 * than events (R-DATA-22, R-DATA-23).
 */
export type EventChangeStart =
  | { readonly status: 'ready'; readonly change: EventChange }
  | { readonly status: 'refused'; readonly reason: Extract<EditRefusal, 'missing' | 'read-only' | 'stale' | 'unreadable'> | 'foreign' };

/** How a change of group membership ended: made, or not, the contact having been deleted meanwhile. */
export type MembershipOutcome = WithChange<{ readonly status: 'saved' } | { readonly status: 'gone' }>;

/**
 * How the deletion of a collection ended (R-PROTO-40, R-PROTO-42): deleted;
 * or not, because it no longer holds what the user was told, which is given
 * to ask again.
 */
export type CollectionDeletion = { readonly status: 'deleted' } | { readonly status: 'changed'; readonly contents: CollectionContents };

/** What a session is doing; every change is published to subscribers (R-ARCH-5). */
export type SessionState =
  | { readonly status: 'signed-out' }
  | { readonly status: 'signing-in'; readonly username: string }
  | { readonly status: 'failed'; readonly username: string; readonly error: DavError }
  | SignedIn;

/** The local preference that holds the shown collections (7.3). */
export const SHOWN_COLLECTIONS = 'shown-collections';

/** The local copy of the preferences as the server last had them, from which those not yet written there are told (R-PROTO-50). */
export const SERVER_PREFERENCES = 'server-preferences';

/** The local record of the busy times of a calendar, by its key (R-DATA-71). */
const busyPreference = (key: string): string => `busy ${key}`;

/** How many calendars are asked for their busy times at once. */
const BUSY_AT_ONCE = 4;

/** The local record of the reminders dismissed. */
const DISMISSED_REMINDERS = 'dismissed-reminders';

/** An alarm that rang while no one was there to see it is still shown this long after. */
export const REMINDER_REACH_MS = 24 * 60 * 60 * 1000;

/** A reminder of an event that is over is shown this long after its alarm: one may be set for the end. */
const REMINDER_LEAST_MS = 60 * 60 * 1000;

/**
 * During a synchronisation, changes are published at most this often, the
 * first time this long after it started, so that a list of thousands of
 * contacts fills visibly without being sorted again for every batch (9.4).
 */
export const PROGRESS_INTERVAL_MS = 300;

/**
 * Whether a collection can be shown: address books and event calendars.
 * Task-only calendars are listed apart and never shown (7.3, R-DATA-21).
 */
export function isSelectable(collection: CollectionInfo): boolean {
  return collection.kind === 'addressbook' || collection.eventCalendar;
}

/** Whether a collection is shown, given the user's choice (7.3). */
export function isShown(shown: ReadonlySet<string> | undefined, collection: CollectionInfo): boolean {
  return isSelectable(collection) && (shown === undefined || shown.has(hrefKey(collection.url)));
}

export type SessionListener = (state: SessionState) => void;

/** What hangs off a signed-in account, for as long as it is signed in. */
interface Account {
  transport: DavTransport;
  readonly cache: AccountCache;
  /** Aborted at sign-out: requests in flight stop, late results are ignored. */
  readonly ended: AbortController;
  readonly stopListening: () => void;
  /** Discovery's listing, which the first refresh reuses (R-PROTO-22). */
  listing: readonly CollectionInfo[] | undefined;
  refreshing: Promise<void> | undefined;
  /**
   * Counts the changes that a refresh must take into account (the choice of
   * collections): a refresh that started before the last one runs again.
   */
  generation: number;
  /** The contacts of the shown address books (5.2). */
  readonly directory: ContactDirectory;
  /** The events of the shown calendars (5.1). */
  readonly events: EventDirectory;
  /** Runs refreshes and loads of the directories one after the other, so that a load never undoes a refresh's changes. */
  queue: Promise<void>;
  /** When synchronisation progress was last published. */
  published: number;
  /** Whether the server sends invitations by itself (R-PROTO-38), asked once. */
  schedules: Promise<boolean | undefined> | undefined;
  /** The UIDs drawn for groups whose creation has not succeeded yet, by address book and name (R-PROTO-30). */
  readonly newGroups: Map<string, string>;
  /** What was written since and the cache does not hold yet. */
  readonly ahead: WritesAhead;
  /** The collections that other tabs changed, to be read again; or all. */
  changedElsewhere: Set<string> | 'all' | undefined;
  readingAgain: Promise<void> | undefined;
  /** The settings that the server held when it was last asked (R-PROTO-50). */
  serverTexts: PreferenceTexts;
  /** The keys of the preferences that the cache did not take: those of this tab are then the ones to keep on the server. */
  readonly untaken: Set<string>;
  /** Preferences changed on this browser that the server may not have (R-PROTO-50). */
  unkept: boolean;
  /** They could not be written: to try again after a refresh that succeeds. */
  waiting: boolean;
  keeping: Promise<void> | undefined;
  /** The question for the busy times in progress (R-DATA-71). */
  asking: Promise<void> | undefined;
}

/**
 * What the cache keeps of a write (R-PROTO-32): the object as read back, or,
 * when that read failed, the text written under its new URL with an empty
 * entity tag, which no edit starts from and the next refresh replaces.
 */
function written(result: Written, known: StoredObject): StoreChange {
  return { upserts: [result.status === 'stored' ? result.object : { url: result.url, etag: '', text: known.text }] };
}

/** What the cache keeps of what `saveChange` did, as `Keep` takes it. */
function changedCache(collection: string, outcome: ChangeOutcome, known: StoredObject): Parameters<Keep> {
  switch (outcome.status) {
    case 'saved':
      return [[[collection, written(outcome.written, known)]], outcome.written.status === 'stale'];
    case 'unchanged':
      return [outcome.object.etag === known.etag ? [] : [[collection, { upserts: [outcome.object] }]]];
    case 'gone':
      return [[[collection, { removals: [hrefKey(known.url)] }]]];
  }
}

/** What the writes of one action leave to take back, and whether that is all of it. */
class Undoable {
  readonly parts: UndoableChange[] = [];
  incomplete = false;

  wrote(collection: string, before: StoredObject | undefined, answer: Written): void {
    if (answer.status === 'stored') this.parts.push({ collection, before, after: answer.object });
    else this.incomplete = true;
  }

  changed(collection: string, outcome: ChangeOutcome): void {
    if (outcome.status !== 'saved') return;
    if (outcome.over === undefined) this.incomplete = true;
    else this.wrote(collection, outcome.over, outcome.written);
  }
}

/** One of several contacts, as the action on them starts from it. */
interface SeveralStart {
  readonly id: string;
  readonly collection: string;
  readonly object: StoredObject;
}

/** How often, in milliseconds, what is seen follows an action on several contacts, here and in the other tabs. */
const FOLLOW_MS = 500;

/** What writes left, of several collections, in order. */
type Changes = readonly (readonly [collection: string, change: StoreChange])[];

/** Takes what a write left; `stale` when it could not be read back. */
type Keep = (changes: Changes, stale?: boolean) => void;

/**
 * One signed-in account and everything that hangs off it (R-ARCH-3,
 * ADR 0011). Several sessions may coexist in one page; none shares state
 * with another.
 *
 * The password is kept in the injected credential store, and encoded in the
 * transport; it is never part of a published state (R-EMB-7).
 */
export class Session {
  /** The servers that the user may name at sign-in, in open mode (7.2); `undefined` in pinned mode. */
  readonly servers: AllowedServers | undefined;
  #base: URL | undefined;
  readonly #options: SessionOptions;
  readonly #cache: CacheProvider;
  readonly #tabs: TabCoordinator;
  readonly #listeners = new Set<SessionListener>();
  /** The states that not every subscriber has heard of yet, in order. */
  readonly #published: SessionState[] = [];
  readonly #zones = new ZoneNames();
  #state: SessionState = { status: 'signed-out' };
  #attempt: AbortController | undefined;
  #account: Account | undefined;
  /** The changes taken back already, of those that write several resources. */
  readonly #undone = new WeakSet<UndoableChange>();

  constructor(options: SessionOptions) {
    // Validates the base once (HTTPS or loopback, no credentials in the URL).
    this.#base = options.base === undefined ? undefined : new DavTransport({ base: options.base, fetch: options.fetch, xml: options.xml }).base;
    this.servers = options.servers;
    if ((this.#base === undefined) === (this.servers === undefined)) throw new TypeError('A session has either a base or a choice of servers');
    this.#options = options;
    this.#cache = options.cache ?? memoryCacheProvider();
    this.#tabs = options.tabs ?? singleTab();
  }

  /**
   * The DAV base. In open mode, the principal of the account signed in, or
   * of the last one, and `undefined` before.
   */
  get base(): URL | undefined {
    return this.#base;
  }

  get state(): SessionState {
    return this.#state;
  }

  /**
   * The contacts of the shown address books (5.2), `undefined` when signed
   * out. The directory changes as the cache does; the state's `revision`
   * grows with it, which is when views read it again.
   */
  get contacts(): ContactDirectory | undefined {
    return this.#account?.directory;
  }

  /**
   * The events of the shown calendars (5.1), `undefined` when signed out. It
   * changes as `contacts` does.
   */
  get events(): EventDirectory | undefined {
    return this.#account?.events;
  }

  /**
   * Reads the event of an occurrence from the cache, in full, for display;
   * `undefined` if it is no longer there, or no longer as it was when the
   * occurrence was computed.
   */
  async event(occurrence: Occurrence): Promise<EventRecord | undefined> {
    const account = this.#account;
    const entry = account?.events.get(occurrence.collection, occurrence.resource);
    if (account === undefined || entry === undefined || entry.etag !== occurrence.etag) return undefined;
    const object = await this.#object(account, occurrence.collection, occurrence.resource);
    if (object === undefined || object.etag !== occurrence.etag) return undefined;
    const versions = findComponents(parseComponent(object.text), 'VEVENT');
    const event = versions[occurrence.index];
    if (event === undefined) return undefined;
    const uid = firstProperty(event, 'UID')?.value;
    const master = versions.find((other) => firstProperty(other, 'UID')?.value === uid && firstProperty(other, 'RECURRENCE-ID') === undefined);
    const state = this.#state;
    const calendar = state.status === 'signed-in' ? state.collections.find((c) => hrefKey(c.url) === occurrence.collection) : undefined;
    return {
      occurrence,
      details: readDetails(event),
      recurrence: master === undefined ? undefined : readRecurrence(master),
      writable: calendar !== undefined && !calendar.readOnly && !entry.foreign,
    };
  }

  /** Reads a listed contact from the cache, in full, for display; `undefined` if it is no longer there. */
  async contact(id: string): Promise<ContactRecord | undefined> {
    const account = this.#account;
    const entry = account?.directory.get(id);
    if (account === undefined || entry === undefined) {
      return undefined;
    }
    const object = await this.#object(account, entry.collection, id);
    if (object === undefined) {
      return undefined;
    }
    try {
      return { entry, contact: readContact(parseComponent(object.text)) };
    } catch {
      return { entry, contact: undefined };
    }
  }

  /**
   * The reminders to show at an instant (5.1), in milliseconds since 1970:
   * the alarms that have rung, within a day, for the events of the
   * calendars shown, until the user dismisses them or the event is over.
   * Those of calendars in the background do not ring.
   *
   * @throws RangeError when the platform does not know the zone
   */
  reminders(now: number, timeZone: string): readonly Reminder[] {
    const state = this.#state;
    if (this.#account === undefined || state.status !== 'signed-in' || state.applicationPreferences.reminders === 'none') return [];
    const { background } = state.calendarPreferences;
    return this.#account.events
      .reminders({ from: now - REMINDER_REACH_MS, to: now + 1, timeZone, except: new Set(background) })
      .filter(({ id, at, occurrence }) => Math.max(occurrence.endsAt, at + REMINDER_LEAST_MS) > now && !state.dismissedReminders.has(id));
  }

  /**
   * Dismisses reminders, in every tab. The events are not touched
   * (R-PROTO-37): saying it in them (ACKNOWLEDGED, RFC 9074 section 6.1)
   * would change what the user did not edit.
   */
  async dismissReminders(reminders: readonly Pick<Reminder, 'id' | 'at'>[]): Promise<void> {
    const account = this.#account;
    const state = this.#state;
    if (account === undefined || state.status !== 'signed-in') return;
    const oldest = (this.#options.now ?? Date.now)() - REMINDER_REACH_MS;
    const dismissed = new Map([...state.dismissedReminders, ...reminders.map(({ id, at }) => [id, at] as const)].filter(([, at]) => at >= oldest));
    this.#update(account, (current) => ({ ...current, dismissedReminders: dismissed }));
    await this.#keepHere(account, DISMISSED_REMINDERS, Object.fromEntries(dismissed));
  }

  /** Records the user's choices for the contact list (5.2), as `#setPreferences` does. */
  async setContactPreferences(change: Partial<ContactPreferences>): Promise<void> {
    await this.#setPreferences(CONTACT_PREFERENCES, (state) => {
      const contactPreferences = readContactPreferences({ ...state.contactPreferences, ...change });
      return [contactPreferences, { ...state, contactPreferences }];
    });
  }

  /** Records the user's choices for the calendar (5.1), likewise; `undefined` goes back to the default. */
  async setCalendarPreferences(change: Partial<CalendarPreferences>): Promise<void> {
    await this.#setPreferences(CALENDAR_PREFERENCES, (state) => {
      const calendarPreferences = readCalendarPreferences({ ...state.calendarPreferences, ...change });
      return [calendarPreferences, { ...state, calendarPreferences }];
    });
  }

  /** Records the user's choices for the application, likewise. */
  async setApplicationPreferences(change: Partial<ApplicationPreferences>): Promise<void> {
    await this.#setPreferences(APPLICATION_PREFERENCES, (state) => {
      const applicationPreferences = readApplicationPreferences({ ...state.applicationPreferences, ...change });
      return [applicationPreferences, { ...state, applicationPreferences }];
    });
  }

  /** Makes a change of preferences: at once in the state, then on this browser, for the other tabs too, then on the server. */
  async #setPreferences(key: string, change: (state: SignedIn) => readonly [value: unknown, state: SignedIn]): Promise<void> {
    const account = this.#account;
    const state = this.#state;
    if (account === undefined || state.status !== 'signed-in') return;
    const [value, next] = change(state);
    this.#update(account, () => next);
    await this.#keepHere(account, key, value);
    void this.#keepPreferences(account);
  }

  /**
   * Keeps a choice of the user on this browser, for its other tabs and for
   * the next sign-in. Where the browser does not take it, it still holds in
   * this tab, and for the server.
   */
  async #keepHere(account: Account, key: string, value: unknown): Promise<void> {
    try {
      await account.cache.setPreference(key, value);
      account.untaken.delete(key);
      this.#tabs.announce({ type: 'changed', cache: account.cache.name, preferences: [key] });
    } catch (error) {
      account.untaken.add(key);
      this.#note('cache', error);
    }
  }

  /** What this browser keeps under a key; `undefined` too when it cannot be read. */
  async #keptHere(cache: AccountCache, key: string): Promise<unknown> {
    try {
      return await cache.preference(key);
    } catch (error) {
      this.#note('cache', error);
      return undefined;
    }
  }

  /** The preferences on this browser. */
  async #preferencesHere(cache: AccountCache): Promise<Preferences> {
    return {
      calendar: readCalendarPreferences(await cache.preference(CALENDAR_PREFERENCES)),
      contacts: readContactPreferences(await cache.preference(CONTACT_PREFERENCES)),
      application: readApplicationPreferences(await cache.preference(APPLICATION_PREFERENCES)),
      shown: readShown(await cache.preference(SHOWN_COLLECTIONS)),
    };
  }

  /** The preferences to keep on the server: those that the tabs of this browser share, but for what it could not take or give, which this tab has. */
  async #preferencesToKeep(account: Account, state: SignedIn): Promise<Preferences> {
    const own: Preferences = { calendar: state.calendarPreferences, contacts: state.contactPreferences, application: state.applicationPreferences, shown: state.shown };
    let here: Preferences;
    try {
      here = await this.#preferencesHere(account.cache);
    } catch (error) {
      this.#note('cache', error);
      return own;
    }
    const taken = (key: string): Preferences => (account.untaken.has(key) ? own : here);
    return {
      calendar: taken(CALENDAR_PREFERENCES).calendar,
      contacts: taken(CONTACT_PREFERENCES).contacts,
      application: taken(APPLICATION_PREFERENCES).application,
      shown: taken(SHOWN_COLLECTIONS).shown,
    };
  }

  /**
   * Settles, at sign-in, the preferences of this browser and those of the
   * server (R-PROTO-50). Texts of the server that this version does not
   * understand count as no choice, and are left there. Nothing is written
   * to the server here.
   */
  async #settlePreferences(
    cache: AccountCache,
    principal: URL,
    server: PreferenceTexts,
  ): Promise<{ readonly preferences: Preferences; readonly serverTexts: PreferenceTexts; readonly unkept: boolean }> {
    const understood = preferenceTexts(readPreferenceTexts(server, principal), principal);
    try {
      const here = preferenceTexts(await this.#preferencesHere(cache), principal);
      const texts = settleTexts(here, readKeptTexts(await cache.preference(SERVER_PREFERENCES)), understood);
      const preferences = readPreferenceTexts(texts, principal);
      if (changedTexts(here, texts).size > 0) {
        await cache.setPreference(CALENDAR_PREFERENCES, preferences.calendar);
        await cache.setPreference(CONTACT_PREFERENCES, preferences.contacts);
        await cache.setPreference(APPLICATION_PREFERENCES, preferences.application);
        if (preferences.shown !== undefined) await cache.setPreference(SHOWN_COLLECTIONS, [...preferences.shown]);
        this.#tabs.announce({
          type: 'changed',
          cache: cache.name,
          preferences: [CALENDAR_PREFERENCES, CONTACT_PREFERENCES, APPLICATION_PREFERENCES, SHOWN_COLLECTIONS],
        });
      }
      await cache.setPreference(SERVER_PREFERENCES, understood);
      return { preferences, serverTexts: understood, unkept: changedTexts(understood, texts).size > 0 };
    } catch (error) {
      // Unreadable cache: what the server has is all there is.
      this.#note('cache', error);
      return { preferences: readPreferenceTexts(understood, principal), serverTexts: understood, unkept: false };
    }
  }

  /**
   * Writes to the server the preferences that it does not have yet
   * (R-PROTO-50): after each change, and after a refresh when they could
   * not be written before. Changes made meanwhile are written in turn.
   */
  #keepPreferences(account: Account): Promise<void> {
    account.unkept = true;
    account.keeping ??= (async () => {
      try {
        while (account.unkept && !account.ended.signal.aborted) {
          account.unkept = false;
          await this.#keepOnce(account);
        }
      } finally {
        account.keeping = undefined;
      }
    })();
    return account.keeping;
  }

  async #keepOnce(account: Account): Promise<void> {
    const state = this.#state;
    // Refused once, they are not offered again before the next sign-in.
    if (state.status !== 'signed-in' || state.preferencesKept === 'browser') return;
    const principal = state.principal.url;
    const { cache } = account;
    const { signal } = account.ended;
    try {
      // One tab at a time compares, writes and notes what the server has.
      await this.#tabs.exclusive(`${cache.name}:preferences`, async () => {
        signal.throwIfAborted();
        const here = preferenceTexts(await this.#preferencesToKeep(account, state), principal);
        const known = readKeptTexts(await this.#keptHere(cache, SERVER_PREFERENCES)) ?? account.serverTexts;
        const changes = changedTexts(known, here);
        if (changes.size === 0) return;
        await writePreferences(account.transport, principal, known, changes, signal);
        account.serverTexts = here;
        await cache.setPreference(SERVER_PREFERENCES, here).catch((error: unknown) => {
          this.#note('cache', error);
        });
      });
      this.#update(account, (current) => ({ ...current, preferencesKept: 'server' }));
    } catch (error) {
      if (signal.aborted) return;
      const failure = asDavError(error);
      this.#note('preferences', failure);
      const refused = isRefusal(failure);
      this.#update(account, (current) => ({ ...current, preferencesKept: refused ? 'browser' : 'pending' }));
      if (failure.kind === 'unauthorized') this.#refusedPassword(account);
      // Tried again after the next refresh that succeeds, which tells that
      // the server is back; a request that makes it fail would again (500).
      account.waiting = !refused && failure.status !== 500;
    }
  }

  /** A collection as last listed, if the account is signed in. */
  #collection(key: string): CollectionInfo | undefined {
    const state = this.#state;
    return state.status === 'signed-in' ? state.collections.find((c) => hrefKey(c.url) === key) : undefined;
  }

  /** The address book of `collection` as last listed, if the account is signed in. */
  #addressBook(collection: string): CollectionInfo | undefined {
    const found = this.#collection(collection);
    return found?.kind === 'addressbook' ? found : undefined;
  }

  /** Whether contacts, or events, can be created and edited in a collection (5.4). */
  canWrite(collection: string): boolean {
    const found = this.#collection(collection);
    return found !== undefined && !found.readOnly && isSelectable(found);
  }

  /**
   * The vCard version of contacts created in an address book (R-DATA-10):
   * 4.0 where `supported-address-data` advertises it, 3.0 otherwise.
   */
  newContactVersion(collection: string): '3.0' | '4.0' {
    const book = this.#addressBook(collection);
    return book !== undefined && vcardVersion(book) === '4.0' ? '4.0' : '3.0';
  }

  /**
   * Reads a listed contact from the cache to delete or move it, or says why
   * it cannot be: unlike an edit, neither needs to read the vCard.
   */
  async startChange(id: string): Promise<ChangeStart> {
    const account = this.#account;
    const entry = account?.directory.get(id);
    if (account === undefined || entry === undefined) return { status: 'refused', reason: 'missing' };
    if (!this.canWrite(entry.collection)) return { status: 'refused', reason: 'read-only' };
    const object = await this.#object(account, entry.collection, id);
    if (object === undefined) return { status: 'refused', reason: 'missing' };
    if (object.etag === '') return { status: 'refused', reason: 'stale' };
    return { status: 'ready', collection: entry.collection, object };
  }

  /** Reads a listed contact from the cache to edit it, or says why it cannot be edited. */
  async startEdit(id: string): Promise<EditStart> {
    const start = await this.startChange(id);
    if (start.status === 'refused') return start;
    const { collection, object } = start;
    const read = editableCard(object.text);
    if (typeof read === 'string') return { status: 'refused', reason: read };
    return { status: 'editable', editing: { id, collection, object, version: read.version, items: draftItems(read.card) } };
  }

  /**
   * Saves an edit (R-PROTO-31), merging it into a newer version when there
   * is one (R-UX-2, R-UX-3). The cache, the contact list and the other tabs
   * follow what the server holds after the write (R-PROTO-32).
   *
   * @throws DavError when the server refuses or cannot be reached; a 401
   *   also asks for the password again (R-SIGN-10), and the edit can then
   *   be saved again
   */
  async saveContact(collection: string, edit: ContactEdit): Promise<WithChange<SaveOutcome>> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => saveOnServer(account.transport, edit, this.#stamp(), this.#writeOptions(account, collection)));
    if (outcome.status !== 'saved') return outcome;
    const known = edit.theirs ?? edit.base;
    this.#stored(account, collection, outcome.written, known);
    return outcome.merged ? outcome : { ...outcome, change: await this.#undoable(account, collection, known, outcome.written) };
  }

  /** Re-creates a contact deleted elsewhere while it was edited, with the edit (R-UX-5). */
  async recreateContact(collection: string, edit: ContactEdit): Promise<SaveOutcome> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => recreateOnServer(account.transport, edit, this.#stamp(), this.#writeOptions(account, collection)));
    if (outcome.status === 'saved') this.#stored(account, collection, outcome.written, edit.base);
    return outcome;
  }

  /**
   * Creates a contact in an address book (R-PROTO-30), in the version that
   * the address book takes (R-DATA-10). `uid` is a UUID drawn once for it,
   * so that saving again after a failure without an answer never makes two.
   */
  async createContact(collection: string, items: readonly DraftItem[], uid: string = crypto.randomUUID()): Promise<WithChange<Created>> {
    const account = this.#signedInAccount();
    const book = this.#addressBook(collection);
    if (book === undefined || book.readOnly) {
      throw new DavError('forbidden', 'This address book cannot be written', { url: collection, method: 'PUT' });
    }
    const written = await this.#writing(account, () =>
      createOnServer(account.transport, book.url, items, this.#stamp(), { ...this.#writeOptions(account, collection), version: this.newContactVersion(collection), id: uid }),
    );
    return this.#created(account, collection, written);
  }

  async #created(account: Account, collection: string, written: Written): Promise<WithChange<Created>> {
    this.#stored(account, collection, written, undefined);
    return { id: hrefKey(writtenUrl(written)), stale: written.status === 'stale', change: await this.#undoable(account, collection, undefined, written) };
  }

  /**
   * Deletes the version of a contact the user saw (R-PROTO-33). When
   * someone changed it meanwhile, nothing is deleted: the cache takes the
   * newer version, for the user to see and confirm again (R-UX-7).
   */
  async deleteContact(collection: string, object: StoredObject): Promise<WithChange<DeleteOutcome>> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => deleteOnServer(account.transport, object, this.#writeOptions(account, collection)));
    if (outcome.status === 'changed') {
      this.#took(account, [[collection, { upserts: [outcome.current] }]]);
      return outcome;
    }
    this.#took(account, [[collection, { removals: [hrefKey(object.url)] }]]);
    return { ...outcome, change: await this.#undoable(account, collection, object, undefined) };
  }

  /** The change of one resource as `undo` takes it back, if it can be: see `WithChange`. */
  async #undoable(account: Account, collection: string, before: StoredObject | undefined, written: Written | undefined, movedTo?: string): Promise<UndoableChange | undefined> {
    if (written?.status === 'stale') return undefined;
    const after = written?.object;
    if (movedTo === undefined && before !== undefined && before.etag === after?.etag) return undefined;
    const invites = [before, after].some((object) => object !== undefined && /^ATTENDEE[;:]/imu.test(object.text));
    if (invites && (await this.#schedules(account)) !== false) return undefined;
    return { collection, before, after, ...(movedTo === undefined ? {} : { movedTo }) };
  }

  /**
   * Takes back a change made here (R-UX-8): what it replaced, or deleted, is
   * written as a new revision, what it created is deleted, and what it moved
   * returns; unless someone has changed it since, in which case nothing is
   * written. Of a merge, what was deleted comes back first; where someone
   * has changed one of the other resources since, that one stays as it is
   * (`partly`), as does each contact of an action on several.
   *
   * @throws DavError when the server refuses or cannot be reached, or the
   *   user stops it: it can then be asked again, and goes on where it stopped
   */
  async undo(change: UndoableChange, options: SeveralOptions = {}): Promise<'undone' | 'changed' | 'partly'> {
    const parts = [change, ...(change.also ?? [])].filter((part) => !this.#undone.has(part));
    if (change.several === true) return this.#undoSeveral(change, parts, options);
    let changed = false;
    for (const part of parts) {
      const account = this.#signedInAccount();
      const keep: Keep = (changes, stale) => {
        this.#took(account, changes, stale);
      };
      const outcome = await this.#writing(account, () => this.#undoOne(account, part, keep));
      if (outcome === 'changed') {
        this.#refreshAgain(account);
        if (part === change) return 'changed';
        changed = true;
      }
      this.#undone.add(part);
    }
    return changed ? 'partly' : 'undone';
  }

  async #undoSeveral(change: UndoableChange, parts: readonly UndoableChange[], options: SeveralOptions): Promise<'undone' | 'changed' | 'partly'> {
    const account = this.#signedInAccount();
    let changed = 0;
    const { failures, ended } = await this.#several(
      account,
      parts,
      async (part, keep) => {
        if ((await this.#undoOne(account, part, keep)) === 'changed') changed += 1;
        this.#undone.add(part);
      },
      options,
    );
    const [failure] = failures.values();
    if (ended !== undefined || failure !== undefined) throw ended ?? failure ?? new Error('unreachable');
    if (changed > 0) this.#refreshAgain(account);
    return changed === 0 && change.incomplete !== true ? 'undone' : changed === parts.length ? 'changed' : 'partly';
  }

  /** Takes back the change of one resource. */
  async #undoOne(account: Account, { collection, before, after, movedTo }: UndoableChange, keep: Keep): Promise<'undone' | 'changed'> {
    const { transport } = account;
    const options = this.#writeOptions(account, collection);
    try {
      if (before === undefined) {
        if (after === undefined) return 'undone';
        await deleteObject(transport, after, { signal: options.signal });
        keep([[collection, { removals: [hrefKey(after.url)] }]]);
        return 'undone';
      }
      const type = this.#addressBook(collection) === undefined ? 'icalendar' : 'vcard';
      if (movedTo !== undefined && after !== undefined) {
        const back = await moveBack(transport, type, after, before.url, options);
        keep(
          [
            [movedTo, { removals: [hrefKey(after.url)] }],
            [collection, written(back, after)],
          ],
          back.status === 'stale',
        );
        return 'undone';
      }
      const text = type === 'vcard' ? this.#cardPutBack(before.text) : serialise(putBack(parseComponent(before.text), after && parseComponent(after.text), this.#eventWrite()));
      const back = await (after === undefined ? recreateObject(transport, before.url, type, text, options) : updateObject(transport, after, type, text, options));
      keep([[collection, written(back, after ?? before)]], back.status === 'stale');
      return 'undone';
    } catch (error) {
      if (!(error instanceof DavError) || (error.kind !== 'precondition-failed' && !(movedTo !== undefined && error.kind === 'not-found'))) throw error;
      return 'changed';
    }
  }

  /** A card that is only ever deleted here, such as a vCard 2.1, goes back as it was. */
  #cardPutBack(text: string): string {
    const read = editableCard(text);
    return typeof read === 'string' ? withLineEnds(text) : serialise(stamp(read.card, this.#stamp()));
  }

  /**
   * The collections a contact or an event of `collection` can be moved to
   * (R-PROTO-34): the others of the same kind that the account may write,
   * shown or not; none when its own may not be written.
   */
  moveTargets(collection: string): readonly CollectionInfo[] {
    const state = this.#state;
    if (state.status !== 'signed-in' || !this.canWrite(collection)) return [];
    const kind = this.#collection(collection)?.kind;
    return state.collections.filter((c) => c.kind === kind && hrefKey(c.url) !== collection && this.canWrite(hrefKey(c.url)));
  }

  /** Whether the account may be offered to create a calendar or an address book: discovery found where they live (3.6). */
  canCreateCollection(kind: CollectionKind): boolean {
    return this.#home(kind) !== undefined;
  }

  #home(kind: CollectionKind): URL | undefined {
    const state = this.#state;
    return state.status === 'signed-in' ? state.principal[kind === 'calendar' ? 'calendarHomes' : 'addressbookHomes'][0] : undefined;
  }

  /**
   * Creates a calendar or an address book in the first home of its kind
   * (R-PROTO-41, R-PROTO-43), under a fresh UUID as its resource name, so that
   * two creations never collide and the name typed never reaches a URL; then
   * lists it. When the user has chosen the collections to show (7.3), the new
   * one is shown. Returns its key (`hrefKey`), and whether the server kept
   * its colour.
   *
   * @throws DavError when the server refuses; a 401 also asks for the
   *   password again (R-SIGN-10)
   */
  async createCollection(kind: CollectionKind, name: string, color: string | undefined): Promise<{ readonly key: string; readonly colorKept: boolean }> {
    const account = this.#signedInAccount();
    const home = this.#home(kind);
    if (home === undefined) throw new DavError('not-supported', 'The account has no place for a new collection of this kind');
    const parent = home.pathname.endsWith('/') ? home : new URL(`${home.pathname}/`, home);
    const url = new URL(`${crypto.randomUUID()}/`, parent);
    const change: CollectionChange = { displayName: oneLine(name), ...(color === undefined ? {} : { color }) };
    const { colorKept } = await this.#writing(account, () => createCollectionOnServer(account.transport, kind, url, change, { signal: account.ended.signal }));
    const key = hrefKey(url);
    const current = this.#state;
    if (current.status === 'signed-in' && current.shown !== undefined) {
      await this.setShown([...current.shown, key]);
    } else {
      account.generation += 1;
      await this.refresh();
    }
    return { key, colorKept };
  }

  /** The collection of this key, or a failure when discovery no longer lists it. */
  #listed(collection: string): CollectionInfo {
    const found = this.#collection(collection);
    if (found === undefined) throw new DavError('not-found', 'The collection is no longer listed');
    return found;
  }

  /**
   * Renames or recolours a calendar or an address book (R-PROTO-41); a colour
   * of `null` removes it. The list shows the change at once; a refresh then
   * reads the collection as the server holds it. Says whether the server
   * kept the colour: one that stores none renames all the same.
   *
   * @throws DavError when the server refuses, which changes nothing
   */
  async updateCollection(collection: string, change: CollectionChange): Promise<CollectionWrite> {
    const account = this.#signedInAccount();
    const { kind, url } = this.#listed(collection);
    const clean: CollectionChange = {
      ...(change.displayName === undefined ? {} : { displayName: oneLine(change.displayName) }),
      ...(change.color === undefined ? {} : { color: change.color }),
    };
    const written = await this.#writing(account, () => updateCollectionOnServer(account.transport, kind, url, clean, { signal: account.ended.signal }));
    this.#update(account, (state) => ({
      ...state,
      collections: state.collections.map((c) =>
        hrefKey(c.url) !== collection
          ? c
          : {
              ...c,
              ...(clean.displayName === undefined ? {} : { displayName: clean.displayName === '' ? undefined : clean.displayName }),
              ...(clean.color === undefined || !written.colorKept ? {} : { color: clean.color === null ? undefined : colorValue(clean.color) }),
            },
      ),
    }));
    account.generation += 1;
    void this.refresh();
    return written;
  }

  /** The calendars whose owners share when they are busy, and nothing more (R-DATA-71): they are asked for, not synchronised. */
  #busyOnly(): readonly CollectionInfo[] {
    const state = this.#state;
    return state.status === 'signed-in' ? state.collections.filter(({ busyOnly }) => busyOnly) : [];
  }

  /** Asks for the busy times of the calendars shown, after a refresh that succeeded, and beside it: they keep nothing waiting. */
  #refreshBusyTimes(account: Account): Promise<void> {
    account.asking ??= (async () => {
      try {
        // One tab at a time: the next finds the times just told.
        await this.#tabs.exclusive(`${account.cache.name}:busy`, async () => {
          const state = this.#state;
          const queue = this.#busyOnly().filter((c) => state.status === 'signed-in' && isShown(state.shown, c));
          const lane = async (): Promise<void> => {
            for (let next = queue.shift(); next !== undefined && !account.ended.signal.aborted; next = queue.shift()) await this.#askBusyTimes(account, next);
          };
          await Promise.all(Array.from({ length: BUSY_AT_ONCE }, lane));
        });
      } catch (error) {
        // An unreadable cache, or a lock not granted at sign-out: the next refresh tries again.
        this.#note('cache', error, account);
      } finally {
        account.asking = undefined;
      }
    })();
    return account.asking;
  }

  /** Asks when the owner of a calendar is busy, over the months that people look at: the last one, and those of a year. */
  async #askBusyTimes(account: Account, { url }: CollectionInfo): Promise<void> {
    const { signal } = account.ended;
    const now = new Date((this.#options.now ?? Date.now)());
    const month = (from: number): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + from, 1));
    const key = hrefKey(url);
    try {
      const periods = await queryFreeBusy(account.transport, url, { from: month(-1), to: month(13) }, { signal });
      // Its owner may have stopped sharing it while it was asked.
      if (this.#collection(key) === undefined) return;
      const change = busyChange(url, periods, await this.#objects(account, key));
      if (change !== undefined || (await account.cache.state(key)) === undefined) {
        this.#took(account, [[key, { ...change, state: { syncToken: undefined, ctag: undefined } }]]);
      }
      // A calendar that appeared on the server since sign-in is not held yet.
      if (!account.events.has(key)) await this.#serial(account, () => this.#loadDirectories(account, 'missing'));
      await this.#keepBusyStatus(account, key, { fetchedAt: now, failure: undefined });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof DavError && error.kind === 'unauthorized') this.#refusedPassword(account);
      // Without an answer, the next refresh of the account has none either, and tells it.
      else if (error instanceof ContentLineError || (error instanceof DavError && error.status !== undefined)) {
        const failure: BusyTimesFailure = error instanceof DavError && (error.status === 403 || error.status === 404) ? 'refused' : 'failed';
        await this.#keepBusyStatus(account, key, { fetchedAt: (await this.#busyStatus(account, key))?.fetchedAt, failure });
      }
    }
  }

  async #busyStatus(account: Account, key: string): Promise<BusyTimesStatus | undefined> {
    return readBusyTimesStatus(await this.#keptHere(account.cache, busyPreference(key)));
  }

  async #keepBusyStatus(account: Account, key: string, status: BusyTimesStatus): Promise<void> {
    this.#tellBusyStatus(account, key, status);
    await this.#keepHere(account, busyPreference(key), status);
  }

  #tellBusyStatus(account: Account, key: string, status: BusyTimesStatus): void {
    this.#update(account, (state) => {
      const before = state.busyTimes.get(key);
      if (before !== undefined && before.fetchedAt?.getTime() === status.fetchedAt?.getTime() && before.failure === status.failure) return state;
      return { ...state, busyTimes: new Map(state.busyTimes).set(key, status) };
    });
  }

  /** What a collection holds, as the server lists it now: what deleting it would lose (R-PROTO-40, R-PROTO-42). */
  async collectionContents(collection: string): Promise<CollectionContents> {
    const account = this.#signedInAccount();
    const found = this.#listed(collection);
    return this.#writing(account, () => countContents(account.transport, found, { signal: account.ended.signal }));
  }

  /**
   * Deletes a calendar or an address book with everything in it (R-PROTO-40,
   * R-PROTO-42), if it still holds what the user confirmed (`expected`);
   * otherwise nothing is deleted and what it holds now is returned, to ask
   * again. Its events or contacts leave the views at once; the refresh that
   * follows forgets them in the cache.
   *
   * @throws DavError when the server refuses
   */
  async deleteCollection(collection: string, expected: CollectionContents): Promise<CollectionDeletion> {
    const account = this.#signedInAccount();
    const found = this.#collection(collection);
    if (found === undefined) return { status: 'deleted' };
    const contents = await this.collectionContents(collection);
    if (contents.items !== expected.items || contents.tasks !== expected.tasks || contents.journals !== expected.journals) return { status: 'changed', contents };
    await this.#writing(account, () => deleteCollectionOnServer(account.transport, found.url, { signal: account.ended.signal }));
    this.#update(account, (state) => ({ ...state, collections: state.collections.filter((c) => hrefKey(c.url) !== collection) }));
    if (this.#dropHidden(account)) this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    account.generation += 1;
    void this.refresh();
    return { status: 'deleted' };
  }

  /**
   * Moves the version of a contact the user saw to another address book of
   * the account (R-PROTO-34). The cache, the contact list and the other tabs
   * follow both address books: the contact leaves the source unless the
   * move was only a copy (`copied`), and enters the target as read back.
   * When someone changed it meanwhile, nothing is moved: the cache takes the
   * newer version, for the user to see and confirm again (R-UX-7).
   *
   * @throws DavError when the server refuses, which leaves both address
   *   books unchanged; a 401 also asks for the password again (R-SIGN-10)
   */
  async moveContact(collection: string, object: StoredObject, target: string): Promise<WithChange<MoveOutcome>> {
    return this.#move(collection, object, target, moveOnServer);
  }

  async #move(collection: string, object: StoredObject, target: string, move: typeof moveOnServer): Promise<WithChange<MoveOutcome>> {
    const account = this.#signedInAccount();
    const destination = this.moveTargets(collection).find((c) => hrefKey(c.url) === target);
    if (destination === undefined) {
      throw new DavError('forbidden', 'The object cannot be moved to this collection', { url: target, method: 'MOVE' });
    }
    const outcome = await this.#writing(account, () => move(account.transport, object, destination.url, this.#writeOptions(account, target)));
    const source = hrefKey(object.url);
    switch (outcome.status) {
      case 'moved': {
        const changes: Changes = [
          [collection, { removals: [source] }],
          [target, written(outcome.written, object)],
        ];
        this.#took(account, changes, outcome.written.status === 'stale');
        return { ...outcome, change: await this.#undoable(account, collection, object, outcome.written, target) };
      }
      case 'copied':
        // The source stays; it may have changed, which the refresh brings.
        this.#took(account, [[target, written(outcome.written, object)]], true);
        break;
      case 'changed':
        this.#took(account, [[collection, { upserts: [outcome.current] }]]);
        break;
      case 'gone':
        this.#took(account, [[collection, { removals: [source] }]]);
        break;
    }
    return outcome;
  }

  /**
   * Reads the event of an occurrence from the cache to edit, delete or move
   * it, or says why it cannot be changed. For a `copy` it is only read, which
   * any event that can be read allows.
   */
  async startEventChange(occurrence: Pick<Occurrence, 'collection' | 'resource' | 'uid' | 'original'>, use: 'change' | 'copy' = 'change'): Promise<EventChangeStart> {
    const refused = (reason: Extract<EventChangeStart, { status: 'refused' }>['reason']): EventChangeStart => ({ status: 'refused', reason });
    const { collection, resource, uid, original } = occurrence;
    const object = this.#account && (await this.#object(this.#account, collection, resource));
    if (object === undefined) return refused('missing');
    if (use === 'change' && !this.canWrite(collection)) return refused('read-only');
    if (use === 'change' && object.etag === '') return refused('stale');
    let calendar: Component;
    try {
      calendar = parseComponent(object.text);
    } catch {
      return refused('unreadable');
    }
    if (use === 'change' && isForeign(calendar)) return refused('foreign');
    const context = this.#eventWrite();
    // The object may have changed since the occurrence was computed.
    const scopes = editScopes(calendar, uid, original, context.names).filter((scope) => openDraft(calendar, { uid, original, scope }, context) !== undefined);
    if (scopes.length === 0) return refused('missing');
    const own = findComponents(calendar, 'VEVENT').filter((event) => firstProperty(event, 'UID')?.value.trim() === uid);
    const event = own.find((item) => firstProperty(item, 'RECURRENCE-ID') === undefined) ?? own[0];
    const organizer = event && firstProperty(event, 'ORGANIZER');
    return {
      status: 'ready',
      change: {
        collection,
        object,
        uid,
        original,
        scopes,
        role: event === undefined ? 'other' : roleOf(event, context.me),
        organizer: organizer && readUser(organizer),
        notified: event === undefined ? undefined : notifiedOf(event, context.me),
      },
    };
  }

  /** What an editor starts from, in one of the scopes of a change (R-DATA-25). */
  openEvent(change: EventChange, scope: EditScope): EventDraft | undefined {
    const { uid, original } = change;
    return openDraft(parseComponent(change.object.text), { uid, original, scope }, this.#eventWrite());
  }

  /**
   * The edits that put the occurrence of a change where the user left it in
   * a view (5.1), one for each scope that can: `saveEvent` takes their
   * operations, the editor their time.
   */
  placeEvent(change: EventChange, occurrence: Placed, to: Placement & { readonly timeZone: string }): readonly PlacedEdit[] {
    return placeOccurrence(parseComponent(change.object.text), occurrence, change.scopes, to, this.#eventWrite());
  }

  /**
   * Whether the server tells the people invited by itself when an event is
   * written or deleted (R-PROTO-38); `undefined` when it cannot be told. It is
   * asked once for the account, when an event with attendees first needs it.
   */
  schedules(): Promise<boolean | undefined> {
    return this.#schedules(this.#signedInAccount());
  }

  #schedules(account: Account): Promise<boolean | undefined> {
    account.schedules ??= autoSchedules(account.transport, this.#ownCalendar() ?? account.transport.base, { signal: account.ended.signal }).catch((error: unknown) => {
      // Asked again next time.
      account.schedules = undefined;
      this.#note('scheduling', error, account);
      return undefined;
    });
    return account.schedules;
  }

  /**
   * When people are busy, as the server says (R-DATA-71), in a range of
   * instants; whoever it does not speak of is not in the answer. `undefined`
   * where it cannot be asked, for want of a scheduling outbox.
   *
   * @throws DavError when it refuses or cannot be reached
   */
  async busyPeople(people: readonly string[], range: { readonly from: Date; readonly to: Date }, signal?: AbortSignal): Promise<readonly PersonBusy[] | undefined> {
    const account = this.#signedInAccount();
    const state = this.#state;
    const organizer = this.organizer();
    const outbox = state.status === 'signed-in' ? state.principal.scheduleOutbox : undefined;
    if (outbox === undefined || organizer?.source !== 'server') return undefined;
    const ended = account.ended.signal;
    return requestFreeBusy(account.transport, outbox, { ...this.#stamp(), ...range, people, organizer: organizer.address, uid: crypto.randomUUID() }, { signal: signal === undefined ? ended : AbortSignal.any([signal, ended]) });
  }

  #ownCalendar(): URL | undefined {
    const state = this.#state;
    return state.status === 'signed-in' ? state.collections.find((c) => c.eventCalendar)?.url : undefined;
  }

  /**
   * Saves an edit (R-PROTO-31), merging it into a newer version when there
   * is one (R-UX-2, R-UX-3), as `saveContact` does.
   *
   * @throws DavError when the server refuses or cannot be reached; `internal`
   *   when the edit makes no event, such as one that ends before it starts
   *   (`endsTooEarly`)
   */
  async saveEvent(collection: string, edit: EventEdit): Promise<WithChange<EventSaveOutcome>> {
    const account = this.#signedInAccount();
    const outcome = this.#storedEvent(account, collection, edit, await this.#writing(account, () => saveEventOnServer(account.transport, edit, this.#eventWrite(), this.#writeOptions(account, collection))));
    if (outcome.status !== 'saved' || outcome.created !== undefined || outcome.merged) return outcome;
    return { ...outcome, change: await this.#undoable(account, collection, edit.theirs ?? edit.base, outcome.written) };
  }

  /** Re-creates an event deleted elsewhere while it was edited, with the edit (R-UX-5). */
  async recreateEvent(collection: string, edit: EventEdit): Promise<EventSaveOutcome> {
    const account = this.#signedInAccount();
    return this.#storedEvent(account, collection, edit, await this.#writing(account, () => recreateEventOnServer(account.transport, edit, this.#eventWrite(), this.#writeOptions(account, collection))));
  }

  /** The cache follows a save, whose two halves it holds when a series was split. */
  #storedEvent(account: Account, collection: string, edit: EventEdit, outcome: EventSaveOutcome): EventSaveOutcome {
    if ((outcome.status === 'saved' || outcome.status === 'partial') && outcome.created !== undefined) this.#stored(account, collection, outcome.created, undefined);
    if (outcome.status === 'saved') this.#stored(account, collection, outcome.written, edit.theirs ?? edit.base);
    // What the server holds is not known.
    else if (outcome.status === 'partial') this.#refreshAgain(account);
    return outcome;
  }

  /**
   * Creates an event in a calendar (R-PROTO-30), as a copy of another one or
   * not. `uid` is a UUID drawn once for it, as for a contact.
   */
  async createEvent(
    collection: string,
    draft: EventDraft,
    copyOf?: { readonly object: StoredObject; readonly target: EventTarget },
    uid: string = crypto.randomUUID(),
  ): Promise<WithChange<Created>> {
    const account = this.#signedInAccount();
    const calendar = this.#collection(collection);
    if (calendar?.eventCalendar !== true || calendar.readOnly) {
      throw new DavError('forbidden', 'This calendar cannot be written', { url: collection, method: 'PUT' });
    }
    const options = { ...this.#writeOptions(account, collection), copyOf, id: uid };
    const result = await this.#writing(account, () => createEventOnServer(account.transport, calendar.url, draft, this.#eventWrite(), options));
    return this.#created(account, collection, result);
  }

  /**
   * Deletes an event, or some of its occurrences (R-DATA-25), from the version
   * the user saw. When someone changed it meanwhile, nothing is deleted: the
   * cache takes the newer version (R-UX-7). `scheduleReply: false` spares the
   * organiser the refusal that deleting an invitation sends (R-PROTO-38).
   */
  async deleteEvent(change: EventChange, scope: EditScope, options: { readonly scheduleReply?: boolean } = {}): Promise<WithChange<EventDeleteOutcome>> {
    const account = this.#signedInAccount();
    const { collection, object, uid, original } = change;
    const outcome = await this.#writing(account, () =>
      deleteEventOnServer(account.transport, object, { uid, original, scope }, this.#eventWrite(), { ...this.#writeOptions(account, collection), ...options }),
    );
    if (outcome.status === 'changed') {
      this.#took(account, [[collection, { upserts: [outcome.current] }]]);
      return outcome;
    }
    if (outcome.status === 'saved') this.#stored(account, collection, outcome.written, object);
    else this.#took(account, [[collection, { removals: [hrefKey(object.url)] }]]);
    return { ...outcome, change: await this.#undoable(account, collection, object, outcome.status === 'saved' ? outcome.written : undefined) };
  }

  /** Moves an event, with all its occurrences, to another calendar of the account, as `moveContact` does (R-PROTO-34). */
  async moveEvent(change: EventChange, target: string): Promise<WithChange<MoveOutcome>> {
    return this.#move(change.collection, change.object, target, moveEventOnServer);
  }

  /**
   * Adds the contact `id` to the group named `name`, or removes it
   * (R-DATA-12), within its own address book, where group cards match
   * members by UID. Joining adds the contact to the group cards of that
   * name there, and the category where its contacts carry it, both when
   * both are used; a group the address book does not hold yet is written in
   * the model it already uses (group cards, else categories), failing that
   * as a group card: `KIND:group` in vCard 4.0, Apple's dialect in 3.0. A
   * contact without UID can only carry a category. Leaving removes the
   * category and the member entries. Each resource is written as
   * `saveChange` writes it, never over a version written meanwhile; the
   * cache follows each write.
   *
   * @throws DavError when the contact cannot be changed (`not-found`,
   *   `forbidden`, `precondition-failed` while it is stale) or a write
   *   fails; the writes made before stay made
   */
  async setMembership(id: string, name: string, member: boolean): Promise<MembershipOutcome> {
    const { left, ended, change } = await this.changeGroups([id], [{ name, member }]);
    if (ended !== undefined) throw ended;
    const [failure] = left;
    if (failure === undefined) return { status: 'saved', change };
    if (failure.cause !== undefined) throw failure.cause;
    if (failure.reason === 'missing') return { status: 'gone' };
    throw new DavError(failure.reason === 'read-only' ? 'forbidden' : 'precondition-failed', `The contact cannot be changed (${failure.reason})`, { url: id, method: 'PUT' });
  }

  // ----- Several contacts (R-PROTO-45) -----

  /** Deletes the versions in the cache of several contacts, as `deleteContact` does one; `undo` brings them all back. */
  async deleteContacts(ids: readonly string[], options: SeveralOptions = {}): Promise<WithChange<SeveralReport>> {
    const account = this.#signedInAccount();
    const { starts, left } = await this.#starts(ids);
    const parts: UndoableChange[] = [];
    const { failures, ended } = await this.#several(
      account,
      starts,
      async ({ id, collection, object }, keep) => {
        const outcome = await deleteOnServer(account.transport, object, this.#writeOptions(account, collection));
        if (outcome.status === 'deleted') {
          parts.push({ collection, before: object, after: undefined });
          keep([[collection, { removals: [id] }]]);
        } else {
          left.set(id, { id, reason: 'changed' });
          keep([[collection, { upserts: [outcome.current] }]]);
        }
      },
      options,
    );
    for (const [{ id }, cause] of failures) left.set(id, { id, reason: 'refused', cause });
    return this.#report(ids, left, new Set(parts.map(({ before }) => hrefKey(before?.url ?? ''))), ended, parts);
  }

  /**
   * Moves the versions in the cache of several contacts to another address
   * book of the account, as `moveContact` does one; those that are there
   * already count as done. `undo` returns them all.
   */
  async moveContacts(ids: readonly string[], target: string, options: SeveralOptions = {}): Promise<WithChange<SeveralReport>> {
    const account = this.#signedInAccount();
    const url = this.#listed(target).url;
    if (!this.canWrite(target)) throw new DavError('forbidden', 'The address book is read-only', { url: target, method: 'MOVE' });
    const done = new Set(ids.filter((id) => account.directory.get(id)?.collection === target));
    const { starts, left } = await this.#starts(ids.filter((id) => !done.has(id)));
    const parts: UndoableChange[] = [];
    let incomplete = false;
    const { failures, ended } = await this.#several(
      account,
      starts,
      async ({ id, collection, object }, keep) => {
        const outcome = await moveOnServer(account.transport, object, url, this.#writeOptions(account, target));
        switch (outcome.status) {
          case 'moved':
            done.add(id);
            if (outcome.written.status === 'stored') parts.push({ collection, before: object, after: outcome.written.object, movedTo: target });
            else incomplete = true;
            keep(
              [
                [collection, { removals: [id] }],
                [target, written(outcome.written, object)],
              ],
              outcome.written.status === 'stale',
            );
            break;
          case 'copied':
            left.set(id, { id, reason: 'copied', cause: outcome.cause });
            // The source stays; it may have changed, which the refresh brings.
            keep([[target, written(outcome.written, object)]], true);
            break;
          case 'changed':
            left.set(id, { id, reason: 'changed' });
            keep([[collection, { upserts: [outcome.current] }]]);
            break;
          case 'gone':
            left.set(id, { id, reason: 'missing' });
            keep([[collection, { removals: [id] }]]);
            break;
        }
      },
      options,
    );
    for (const [{ id }, cause] of failures) left.set(id, { id, reason: 'refused', cause });
    return this.#report(ids, left, done, ended, parts, incomplete);
  }

  /**
   * Puts several contacts into groups, or takes them out (R-DATA-12), each
   * within its own address book. First the contacts that carry their groups
   * as categories, each written once whatever the number of groups; then
   * each group card, written once with all who join it or leave it, but for
   * those who could not be written; a group that an address book does not
   * hold yet is created there.
   */
  async changeGroups(ids: readonly string[], changes: readonly GroupChange[], options: SeveralOptions = {}): Promise<WithChange<SeveralReport>> {
    const account = this.#signedInAccount();
    const { directory, transport } = account;
    const { starts, left } = await this.#starts(ids);
    const undoable = new Undoable();
    const movers = starts.flatMap((start) => {
      const entry = directory.get(start.id);
      return entry === undefined ? [] : [{ ...start, entry, uid: firstProperty(parseComponent(start.object.text), 'UID')?.value.trim() ?? '' }];
    });
    const { carriers, cards } = planGroups(directory, movers, changes.filter(({ name }) => name.trim() !== ''));
    const total = carriers.length + cards.length;
    const progress = (before: number): SeveralOptions => ({
      ...(options.signal === undefined ? {} : { signal: options.signal }),
      onProgress: ({ done }) => options.onProgress?.({ done: before + done, total }),
    });
    const first = await this.#several(
      account,
      carriers,
      async ({ id, collection, object, categories }, keep) => {
        const change = (items: readonly DraftItem[]) => categories.reduce<readonly DraftItem[]>((now, { name, member }) => withCategory(now, name, member) ?? now, items);
        const outcome = await saveChange(transport, object, change, this.#stamp(), this.#writeOptions(account, collection));
        undoable.changed(collection, outcome);
        if (outcome.status === 'gone') left.set(id, { id, reason: 'missing' });
        keep(...changedCache(collection, outcome, object));
      },
      progress(0),
    );
    for (const [{ id }, cause] of first.failures) left.set(id, { id, reason: 'refused', cause });

    // Those who could not be written are left out of the cards.
    const joining = ({ who }: GroupWrite<(typeof movers)[number]>) => who.filter(({ id }) => !left.has(id));
    const second =
      first.ended === undefined
        ? await this.#several(
            account,
            cards.filter((task) => joining(task).length > 0),
            (task, keep) => this.#writeGroup(account, task, joining(task).map(({ uid }) => uid), undoable, keep),
            progress(carriers.length),
          )
        : { failures: [], untried: cards, ended: first.ended };
    for (const [{ who }, cause] of second.failures) for (const { id } of who) if (!left.has(id)) left.set(id, { id, reason: 'refused', cause });
    const untried = new Set([...first.untried, ...second.untried.flatMap(({ who }) => who)].map(({ id }) => id));
    return this.#report(ids, left, new Set(ids.filter((id) => !untried.has(id))), second.ended, undoable.parts, undoable.incomplete);
  }

  /** Writes a group card once with all who join it or leave it, or makes it. */
  async #writeGroup(account: Account, task: GroupWrite<GroupMover>, uids: readonly string[], undoable: Undoable, keep: Keep): Promise<void> {
    const { collection, card } = task;
    if (card === undefined) {
      const answer = await this.#createGroup(account, collection, task.name, uids, task.sample);
      undoable.wrote(collection, undefined, answer);
      keep(answer.status === 'stored' ? [[collection, { upserts: [answer.object] }]] : [], answer.status === 'stale');
      return;
    }
    const { member } = task;
    const known = await this.#object(account, collection, card.id);
    if (known === undefined) throw new DavError('not-found', 'The group card is not in the cache', { url: card.id, method: 'PUT' });
    const change = (items: readonly DraftItem[], group: Component) =>
      uids.reduce<readonly DraftItem[]>((now, uid) => withMember(now, uid, member, cardModels(group)) ?? now, items);
    const outcome = await saveChange(account.transport, known, change, this.#stamp(), this.#writeOptions(account, collection));
    undoable.changed(collection, outcome);
    keep(...changedCache(collection, outcome, known));
    if (outcome.status === 'gone' && member) throw new DavError('not-found', 'The group card was deleted meanwhile', { url: known.url, method: 'PUT' });
  }

  /** The versions in the cache of several contacts, all read before the first is written; or why one of them cannot be changed. */
  async #starts(ids: readonly string[]): Promise<{ readonly starts: readonly SeveralStart[]; readonly left: Map<string, LeftAlone> }> {
    const starts: SeveralStart[] = [];
    const left = new Map<string, LeftAlone>();
    const read = await Promise.all(ids.map(async (id) => ({ id, start: await this.startChange(id) })));
    for (const { id, start } of read) {
      if (start.status === 'refused') left.set(id, { id, reason: start.reason });
      else starts.push({ id, collection: start.collection, object: start.object });
    }
    return { starts, left };
  }

  /**
   * Runs the writes of one action, a few at a time. The cache, the contact
   * list and the other tabs follow now and then, and at the end: each time,
   * the list is made anew, which 500 writes are not to ask for 500 times.
   */
  async #several<T>(account: Account, items: readonly T[], write: (item: T, keep: Keep) => Promise<void>, options: SeveralOptions): Promise<SeveralOutcome<T>> {
    const waiting = new Map<string, { upserts: StoredObject[]; removals: string[] }>();
    const unread = { any: false };
    let last = performance.now();
    const follow = (): void => {
      if (waiting.size > 0) this.#took(account, [...waiting]);
      waiting.clear();
      last = performance.now();
    };
    const keep: Keep = (changes, stale = false) => {
      unread.any ||= stale;
      for (const [collection, { upserts = [], removals = [] }] of changes) {
        const all = waiting.get(collection) ?? { upserts: [], removals: [] };
        waiting.set(collection, all);
        addAll(all.upserts, upserts);
        addAll(all.removals, removals);
      }
      if (performance.now() - last >= FOLLOW_MS) follow();
    };
    const outcome = await severalAtOnce(items, (item) => write(item, keep), options);
    follow();
    if (outcome.ended?.kind === 'unauthorized') this.#refusedPassword(account);
    // A request without an answer may have reached the server.
    if (unread.any || (outcome.ended !== undefined && outcome.ended.kind !== 'aborted')) this.#refreshAgain(account);
    return outcome;
  }

  /** Who is where in the lists of a report; and the change, for `undo`. */
  #report(
    ids: readonly string[],
    left: ReadonlyMap<string, LeftAlone>,
    tried: ReadonlySet<string>,
    ended: DavError | undefined,
    parts: readonly UndoableChange[],
    incomplete = false,
  ): WithChange<SeveralReport> {
    const [first, ...also] = parts;
    return {
      done: ids.filter((id) => tried.has(id) && !left.has(id)),
      left: ids.flatMap((id) => left.get(id) ?? []),
      untried: ids.filter((id) => !tried.has(id) && !left.has(id)),
      ended,
      change: first && { ...first, also, several: true, ...(incomplete ? { incomplete } : {}) },
    };
  }

  /** The pairs of contacts that may be the same person (R-DATA-73), in the address books shown that the account may write. */
  duplicates(locale: string): readonly DuplicatePair[] {
    const state = this.#state;
    const directory = this.#account?.directory;
    if (state.status !== 'signed-in' || directory === undefined) return [];
    const preferences = state.contactPreferences;
    const among = new Set(directory.collections().filter((collection) => this.canWrite(collection)));
    return directory.duplicates({ among, distinct: preferences.distinct, preferences, locale });
  }

  /** Records that two contacts are not the same person (R-DATA-75). */
  async setDistinct([one, other]: readonly [string, string]): Promise<void> {
    const directory = this.#account?.directory;
    const [a, b] = [directory?.get(one), directory?.get(other)];
    const state = this.#state;
    if (a === undefined || b === undefined || state.status !== 'signed-in') return;
    await this.setContactPreferences({ distinct: [...state.contactPreferences.distinct, distinctPair(a, b)] });
  }

  /**
   * Merges two contacts, as `startEdit` read them and the user saw them
   * (R-DATA-74, R-PROTO-44): `kept` takes what `other` has besides, `choices`
   * settling what contradicts, and takes its place in its groups; `other` is
   * then deleted. A failure before the last step leaves both, and merging
   * them again goes on from there.
   *
   * @throws DavError when nothing was written: the server refuses, or cannot be reached
   */
  async mergeContacts(kept: ContactEditing, other: ContactEditing, choices: MergeChoices = new Map()): Promise<WithChange<MergeOutcome>> {
    const account = this.#signedInAccount();
    const { transport, directory } = account;
    const { mergeCards } = await merging();
    const [{ card }, guest] = [kept, other].map(({ object }) => ({ card: parseComponent(object.text) })) as [{ card: Component }, { card: Component }];
    const changed = (collection: string, object: StoredObject, current: StoredObject | undefined): MergeOutcome => {
      this.#took(account, [[collection, current === undefined ? { removals: [hrefKey(object.url)] } : { upserts: [current] }]]);
      return { status: 'changed' };
    };

    const seen = await this.#writing(account, () => currentObject(transport, 'vcard', other.object.url, this.#writeOptions(account, other.collection)));
    if (seen === undefined || !sameText(seen.text, other.object.text)) return changed(other.collection, other.object, seen);

    const [uid, former] = [card, guest.card].map((one) => firstProperty(one, 'UID')?.value.trim() ?? '') as [string, string];
    const beside = kept.collection === other.collection;
    const cards = beside && uid !== '' && former !== '' ? directory.groupsIn(other.collection).cards.filter(({ members }) => members.includes(memberKey(former))) : [];
    const groups = beside ? [] : directory.cardGroupsOf(other.id, 'und').filter(({ id }) => directory.members(id, 'und')?.has(kept.id) !== true);

    // What to take back, the last first; nothing once a step cannot be.
    let steps: readonly UndoableChange[] | undefined = groups.length === 0 ? [] : undefined;
    const step = (collection: string, before: StoredObject, written: Written | undefined): void => {
      steps = written?.status === 'stale' ? undefined : steps && [{ collection, before, after: written?.object }, ...steps];
    };

    const merged = mergeCards(card, guest.card, choices);
    if (merged.changed) {
      const text = serialise(stamp(merged.card, this.#stamp()));
      const options = this.#writeOptions(account, kept.collection);
      const answer = await this.#writing(account, () => onVersion(transport, 'vcard', kept.object, (version) => updateObject(transport, version, 'vcard', text, options), options));
      if (answer.status !== 'done') return changed(kept.collection, kept.object, answer.status === 'gone' ? undefined : answer.current);
      this.#stored(account, kept.collection, answer.result, kept.object);
      step(kept.collection, kept.object, answer.result);
    }

    try {
      for (const { id } of cards) {
        const known = await this.#object(account, other.collection, id);
        if (known === undefined) continue;
        const outcome = await this.#writing(account, () =>
          saveChange(transport, known, (items) => withMemberReplaced(items, former, uid), this.#stamp(), this.#writeOptions(account, other.collection)),
        );
        this.#took(account, ...changedCache(other.collection, outcome, known));
        if (outcome.status === 'saved') {
          if (outcome.over === undefined) steps = undefined;
          else step(other.collection, outcome.over, outcome.written);
        }
      }
      for (const { name } of groups) await this.setMembership(kept.id, name, true);
      const outcome = await this.#writing(account, () => deleteVersion(transport, 'vcard', seen, this.#writeOptions(account, other.collection)));
      this.#took(account, [[other.collection, outcome.status === 'deleted' ? { removals: [other.id] } : { upserts: [outcome.current] }]]);
      if (outcome.status === 'changed') return { status: 'both', id: kept.id, cause: undefined };
      step(other.collection, seen, undefined);
    } catch (error) {
      if (!(error instanceof DavError)) throw error;
      return { status: 'both', id: kept.id, cause: error };
    }
    const [last, ...also] = steps ?? [];
    return { status: 'merged', id: kept.id, change: last && { ...last, also } };
  }

  /** A new group card in an address book, in the model and version of one it holds, else as R-DATA-12 says. */
  async #createGroup(account: Account, collection: string, name: string, uids: readonly string[], sample: ContactEntry | undefined): Promise<Written> {
    const book = this.#addressBook(collection);
    if (book === undefined) throw new DavError('not-found', 'The address book is not listed', { url: collection, method: 'PUT' });
    let version = this.newContactVersion(collection);
    let model: GroupModel = version === '4.0' ? 'kind' : 'apple';
    const known = sample === undefined ? undefined : await this.#object(account, collection, sample.id);
    if (known !== undefined) {
      const card = parseComponent(known.text);
      const own = firstProperty(card, 'VERSION')?.value.trim();
      if (own === '3.0' || own === '4.0') version = own;
      model = cardModels(card).includes('apple') || version === '3.0' ? 'apple' : 'kind';
    }
    // Asked for again after a failure without an answer, the same group: never two of a name.
    const key = `${collection}\n${groupKey(name)}`;
    const id = account.newGroups.get(key) ?? crypto.randomUUID();
    account.newGroups.set(key, id);
    const text = serialise(newGroupCard(name, uids, { ...this.#stamp(), version, model, uid: id }));
    const made = await createVersion(account.transport, 'vcard', book.url, id, text, this.#writeOptions(account, collection));
    account.newGroups.delete(key);
    return made;
  }

  /** The collections of a kind that a file can be imported into: those shown, whose content is known, that the account may write. */
  importTargets(kind: CollectionKind): readonly CollectionInfo[] {
    const state = this.#state;
    if (state.status !== 'signed-in') return [];
    return state.collections.filter((c) => c.kind === kind && isShown(state.shown, c) && this.canWrite(hrefKey(c.url)));
  }

  /** What `readImportFile` needs to know of the account; plain data, for a Web Worker (R-DATA-46). */
  importOptions(): ImportOptions {
    return { ...this.#stamp(), me: this.#eventWrite().me, limits: this.#options.importLimits ?? DEFAULT_IMPORT_LIMITS };
  }

  /**
   * Compares a file with a collection (R-DATA-43), after a refresh, so that
   * what another client wrote is seen. The user then chooses, and
   * `importItems` writes.
   */
  async planImport(file: ImportFile, collection: string, signal?: AbortSignal): Promise<ImportPlan> {
    const account = this.#signedInAccount();
    const { planImport } = await files();
    await this.refresh();
    const objects = await this.#objects(account, collection);
    return planImport(file, objects.values(), { collection, version: this.newContactVersion(collection) }, signal);
  }

  /**
   * Writes the items of a file, as planned and chosen (R-DATA-45). The
   * refresh that follows reads back everything it wrote at once
   * (R-PROTO-32). Never throws for what the server answers: the report says
   * what was refused, and what was left when it ended early.
   */
  async importItems(
    file: ImportFile,
    plan: ImportPlan,
    choices: ImportChoices,
    options: { readonly signal?: AbortSignal; readonly onProgress?: (progress: ImportProgress) => void } = {},
  ): Promise<ImportReport> {
    const account = this.#signedInAccount();
    const { collection } = plan;
    const { kind, url } = this.#listed(collection);
    const { chosenItems, importSteps, writeImport } = await files();
    const steps = importSteps(file, plan, choices, { me: this.#eventWrite().me });
    const ended = account.ended.signal;
    const report = await writeImport(account.transport, url, kind === 'calendar' ? 'icalendar' : 'vcard', steps, {
      ...this.#writeOptions(account, collection),
      signal: options.signal === undefined ? ended : AbortSignal.any([ended, options.signal]),
      total: chosenItems(plan, choices.policy).length,
      ...(options.onProgress === undefined ? {} : { onProgress: options.onProgress }),
    });
    if (report.ended === 'unauthorized') this.#refusedPassword(account);
    this.#refreshAgain(account);
    return report;
  }

  /** Everything a calendar or an address book holds, as one file (R-DATA-51). */
  async exportCollection(collection: string, signal?: AbortSignal): Promise<ExportedFile> {
    const account = this.#signedInAccount();
    const { kind, displayName } = this.#listed(collection);
    const { exportCalendar, exportContacts } = await files();
    const texts = [...(await this.#objects(account, collection)).values()].map(({ text }) => text);
    if (kind === 'addressbook') return exportContacts(texts);
    return exportCalendar(texts, { ...this.#stamp(), ...(displayName === undefined ? {} : { name: displayName }), whole: true, ...(signal === undefined ? {} : { signal }) });
  }

  /** Some contacts, or some events with all their occurrences, as one file (R-DATA-50); those of a kind only. */
  async exportItems(kind: CollectionKind, items: readonly { readonly collection: string; readonly id: string }[]): Promise<ExportedFile> {
    const account = this.#signedInAccount();
    const { exportCalendar, exportContacts } = await files();
    const objects = await Promise.all(items.map(({ collection, id }) => this.#object(account, collection, id)));
    const texts = objects.flatMap((object) => object?.text ?? []);
    const file = kind === 'addressbook' ? exportContacts(texts) : await exportCalendar(texts, { ...this.#stamp(), whole: false });
    return { ...file, left: file.left + items.length - texts.length };
  }

  /** The invitation to an event of the user's, as a file to send where the server sends none (R-DATA-29); `undefined` once the event is gone. */
  async exportInvitation(collection: string, id: string): Promise<ExportedFile | undefined> {
    const object = await this.#object(this.#signedInAccount(), collection, id);
    return object && (await files()).exportInvitation(object.text, this.#stamp());
  }

  #signedInAccount(): Account {
    const account = this.#account;
    if (account === undefined || this.#state.status !== 'signed-in') {
      throw new DavError('signed-out', 'Nobody is signed in');
    }
    return account;
  }

  /** An object as the server is known to hold it: as last written here, where the cache does not have that yet, else as the cache has it. */
  async #object(account: Account, collection: string, key: string): Promise<StoredObject | undefined> {
    const written = account.ahead.get(collection, key);
    return written === undefined ? account.cache.object(collection, key) : written.object;
  }

  /** The objects of a collection, as `#object` gives one. */
  async #objects(account: Account, collection: string): Promise<ReadonlyMap<string, StoredObject>> {
    return account.ahead.over(collection, await account.cache.objects(collection));
  }

  #stamp() {
    return { now: new Date((this.#options.now ?? Date.now)()), product: productId(this.#options.version ?? '0.0.0') };
  }

  /** What writing an event takes: whose it is, and the zones it names. */
  #eventWrite(): EventWrite {
    return { ...this.#stamp(), names: this.#zones, me: this.ownAddresses(), organizer: this.organizer() };
  }

  /** The user's own calendar addresses (R-DATA-29): those that the server knows, and the one that they gave. */
  ownAddresses(): readonly string[] {
    const state = this.#state;
    if (state.status !== 'signed-in') return [];
    const known = state.principal.calendarUserAddresses;
    const given = readPerson(state.applicationPreferences.address ?? '');
    return given === undefined ? known : [...known, given.address];
  }

  /**
   * Whom the invitations of the user name as their organiser: the address
   * that the server has for them, the only one from which a server that
   * schedules lets them invite (RFC 6638 section 3.1), else the one that they
   * gave; `undefined` when there is neither.
   */
  organizer(): (CalendarUser & { readonly source: 'server' | 'user' }) | undefined {
    const state = this.#state;
    if (state.status !== 'signed-in') return undefined;
    const { calendarUserAddresses, displayName } = state.principal;
    const address = calendarUserAddresses.find(isMail);
    if (address !== undefined) return { name: displayName ?? '', address, source: 'server' };
    const given = readPerson(state.applicationPreferences.address ?? '');
    return given && { ...given, source: 'user' };
  }

  #writeOptions(account: Account, collection: string) {
    const book = this.#addressBook(collection);
    return { signal: account.ended.signal, maxResourceSize: this.#collection(collection)?.maxResourceSize, vcard: book === undefined ? undefined : vcardVersion(book) };
  }

  /** Runs a write; a 401 asks for the password again, as during a refresh (R-SIGN-10). */
  async #writing<T>(account: Account, task: () => Promise<T>): Promise<T> {
    try {
      return await task();
    } catch (error) {
      const failure = asDavError(error);
      if (failure.kind === 'unauthorized') this.#refusedPassword(account);
      throw failure;
    }
  }

  /** The server no longer takes the password: it is forgotten, and asked for again (R-SIGN-10). */
  #refusedPassword(account: Account): void {
    if (account.ended.signal.aborted) return;
    this.#options.credentialStore?.clear();
    this.#update(account, (state) => ({ ...state, reauthentication: { status: 'needed' } }));
  }

  /**
   * Keeps what a write left (R-PROTO-32): the object as read back; or, when
   * the read failed, the version known before, marked stale by an empty
   * entity tag so that no edit starts from it and the next refresh, started
   * now, fetches it again.
   */
  #stored(account: Account, collection: string, written: Written, known: StoredObject | undefined): void {
    const object = written.status === 'stored' ? written.object : known && { url: known.url, etag: '', text: known.text };
    this.#took(account, object === undefined ? [] : [[collection, { upserts: [object] }]], written.status === 'stale');
  }

  /**
   * Takes what the server holds after a write: at once into the contact list
   * or the calendar, and into whatever is read from here on; then into the
   * cache, which nobody waits for. What the server took is written, whether
   * this browser can keep it or not.
   *
   * @param stale it could not all be read back: a refresh brings the rest
   */
  #took(account: Account, changes: Changes, stale = false): void {
    if (account.ended.signal.aborted) return;
    if (changes.length > 0) {
      for (const [collection, change] of changes) {
        account.ahead.add(collection, change);
        for (const directory of [account.directory, account.events]) if (directory.has(collection)) directory.apply(collection, change);
      }
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
      void this.#intoCache(account, changes);
    }
    if (stale) this.#refreshAgain(account);
  }

  /**
   * Applies changes to the cache after any refresh in progress, under the
   * lock that refreshes take (R-ARCH-8), so that a refresh that read the
   * former version cannot overwrite the new one; the other tabs follow.
   */
  async #intoCache(account: Account, changes: Changes): Promise<void> {
    const { ahead, cache } = account;
    const taken = new Set<string>();
    const contested = new Set<string>();
    try {
      await this.#serial(account, () =>
        this.#tabs.exclusive(cache.name, async () => {
          for (const [collection, change] of changes) {
            if (account.ended.signal.aborted) return;
            // The refresh brought yet another version, older or newer: the next one compares all that the collection holds.
            const doubt = ahead.contested(collection, change);
            if (doubt) contested.add(collection);
            await cache.apply(collection, doubt ? { ...change, state: { syncToken: undefined, ctag: undefined } } : change);
            ahead.settle(collection, change, true);
            taken.add(collection);
          }
        }),
      );
    } catch (error) {
      this.#note('cache', error, account);
      for (const [collection, change] of changes) ahead.settle(collection, change, false);
    }
    if (taken.size > 0) this.#tabs.announce({ type: 'changed', cache: cache.name, collections: [...taken] });
    if (contested.size > 0) this.#refreshAgain(account);
  }

  /** Starts a refresh, or another one after that in progress, which may have read what it is to bring before it was written. */
  #refreshAgain(account: Account): void {
    account.generation += 1;
    void this.refresh();
  }

  /**
   * Calls `listener` at every change of state; returns the unsubscribe
   * function. Every subscriber hears every state, in order, even when one of
   * them changes the state as it hears of it, or throws.
   */
  subscribe(listener: SessionListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Signs in with `credentials`: discovery from the base (3.3), or from the
   * advanced URL. A new sign-in cancels one in progress and ends the current
   * account. On success the credentials are saved in the credential store,
   * the account's cache is opened and a first refresh starts (R-PROTO-20);
   * on failure the state carries the classified error (7.4) and the store
   * is cleared of credentials that the server refused.
   */
  async signIn(credentials: SignInCredentials, options: SignInOptions = {}): Promise<SessionState> {
    this.#attempt?.abort();
    this.#endAccount();
    this.#forgetOthers(credentials, options);
    const attempt = new AbortController();
    this.#attempt = attempt;
    this.#set({ status: 'signing-in', username: credentials.username });

    try {
      const from = this.#startingPoints(options);
      let transport = this.#transport(from.base, credentials);
      const start = from.candidates?.map((candidate) => transport.resolve(candidate));
      const discovery = await discover(transport, {
        signal: attempt.signal,
        properties: PREFERENCE_PROPERTIES,
        ...(start === undefined ? {} : { candidates: start }),
      });
      if (this.servers !== undefined) {
        // One account, one base (2.5), however the user named the server.
        transport = this.#transport(discovery.principal.url, credentials);
      }
      const cache = await this.#openCache(transport.base, credentials.username);
      const { preferences, serverTexts, unkept } = await this.#settlePreferences(cache, discovery.principal.url, preferencesOf(discovery.properties));
      const dismissedReminders = readDismissed(await this.#keptHere(cache, DISMISSED_REMINDERS));
      if (attempt.signal.aborted) {
        cache.close();
        return this.#state;
      }
      this.#base = transport.base;
      this.#keepCredentials(credentials, discovery.principal.url);
      const account: Account = {
        transport,
        cache,
        ended: new AbortController(),
        stopListening: this.#tabs.listen((message) => {
          this.#heard(account, message);
        }),
        listing: discovery.collections,
        refreshing: undefined,
        generation: 0,
        directory: new ContactDirectory(),
        events: new EventDirectory(),
        queue: Promise.resolve(),
        published: 0,
        schedules: undefined,
        newGroups: new Map(),
        ahead: new WritesAhead(),
        changedElsewhere: undefined,
        readingAgain: undefined,
        serverTexts,
        untaken: new Set(),
        unkept: false,
        waiting: unkept,
        keeping: undefined,
        asking: undefined,
      };
      this.#account = account;
      this.#set({
        status: 'signed-in',
        username: credentials.username,
        principal: discovery.principal,
        collections: discovery.collections,
        shown: preferences.shown,
        sync: { running: false, lastSuccess: undefined, error: undefined, failed: [] },
        revision: 0,
        reauthentication: undefined,
        contactsLoaded: false,
        eventsLoaded: false,
        contactPreferences: preferences.contacts,
        calendarPreferences: preferences.calendar,
        applicationPreferences: preferences.application,
        preferencesKept: 'server',
        dismissedReminders,
        busyTimes: new Map(),
      });
      void this.#serial(account, () => this.#loadDirectories(account, 'all'));
      void this.refresh();
    } catch (error) {
      if (attempt.signal.aborted) {
        return this.#state;
      }
      const failure = asDavError(error);
      if (failure.kind === 'unauthorized') {
        this.#options.credentialStore?.clear();
      }
      this.#set({ status: 'failed', username: credentials.username, error: failure });
    } finally {
      if (this.#attempt === attempt) {
        this.#attempt = undefined;
      }
    }
    return this.#state;
  }

  /**
   * Signs in again with the credentials of the store, after a reload
   * (R-SEC-10). Returns undefined when the store holds none, or some that
   * are not for here, which it forgets: kept in another mode, for another
   * server than this one's (R-SEC-12), or for one that is no longer allowed.
   */
  async resume(): Promise<SessionState | undefined> {
    const kept = this.#options.credentialStore?.load();
    if (kept === undefined) return undefined;
    const { username, password, server } = kept;
    if (server !== undefined && this.servers === undefined && server === this.#base?.href) return this.signIn({ username, password });
    if (server !== undefined && this.servers !== undefined && readServer(server, this.servers).ok) return this.signIn({ username, password }, { server });
    this.#options.credentialStore?.clear();
    return undefined;
  }

  /**
   * Who signs in by typing takes the place of whom the store remembers, now
   * and not once it has succeeded: a reload does not bring the former account
   * back (R-SEC-10). The credentials of a reload stay while the server cannot
   * be reached.
   */
  #forgetOthers({ username, password }: SignInCredentials, { server }: SignInOptions): void {
    const kept = this.#options.credentialStore?.load();
    if (kept === undefined) return;
    if (kept.username === username && kept.password === password && (this.servers === undefined || kept.server === server)) return;
    this.#options.credentialStore?.clear();
  }

  /** Where discovery starts (3.3 step 1): the base alone, or the addresses of the server that the user named (7.2). */
  #startingPoints(options: SignInOptions): { readonly base: string | URL; readonly candidates: readonly (string | URL)[] | undefined } {
    if (this.servers === undefined) {
      if (this.#base === undefined) throw new TypeError('No DAV base');
      return { base: this.#base, candidates: options.start === undefined ? undefined : [options.start] };
    }
    const server = readServer(options.server ?? '', this.servers);
    if (!server.ok) throw new DavError('refused', `The address of the server is refused (${server.problem})`);
    return { base: server.origin, candidates: server.candidates };
  }

  /** Keeps the credentials with the address that they are for (R-SEC-12). */
  #keepCredentials({ username, password }: SignInCredentials, principal: URL): void {
    if (password === undefined || this.#base === undefined) return;
    this.#options.credentialStore?.save({ username, password, server: this.servers === undefined ? this.#base.href : principal.href });
  }

  /** Forgets the credentials, in memory and in the store (R-SIGN-11, R-SEC-10); the cache stays. */
  signOut(): void {
    this.#attempt?.abort();
    this.#attempt = undefined;
    this.#endAccount();
    this.#options.credentialStore?.clear();
    this.#set({ status: 'signed-out' });
  }

  /**
   * "Forget data on this browser" (R-SIGN-11): signs out, erases the cache
   * of every account, and tells the other tabs, which sign out too, since a
   * tab still signed in would fill the cache again.
   */
  async forgetLocalData(): Promise<void> {
    this.signOut();
    await this.#cache.forgetAll();
    this.#tabs.announce({ type: 'forgotten' });
  }

  /**
   * Refreshes the shown collections (R-PROTO-22), under a lock that the
   * same account's refresh in another tab waits for (R-ARCH-8). A call while
   * a refresh runs joins it. Failures are published in the state, never
   * thrown; a 401 asks for the password again (R-SIGN-10).
   */
  refresh(): Promise<void> {
    const account = this.#account;
    if (account === undefined) {
      return Promise.resolve();
    }
    account.refreshing ??= this.#refreshUntilDone(account);
    return account.refreshing;
  }

  /** Records the user's choice of collections (7.3), as the other preferences, and synchronises those newly shown. */
  async setShown(keys: Iterable<string>): Promise<void> {
    const account = this.#account;
    if (account === undefined) {
      return;
    }
    const shown = new Set(keys);
    this.#update(account, (state) => ({ ...state, shown }));
    // Hidden collections leave the views at once; those shown again come
    // back from the cache before the refresh brings them up to date.
    if (this.#dropHidden(account)) {
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    }
    void this.#serial(account, () => this.#loadDirectories(account, 'missing'));
    await this.#keepHere(account, SHOWN_COLLECTIONS, [...shown]);
    if (account.ended.signal.aborted) return;
    void this.#keepPreferences(account);
    // A refresh in progress used the former choice: it runs again.
    account.generation += 1;
    await this.refresh();
  }

  /**
   * Checks a password typed again after a 401 (R-SIGN-10), without leaving
   * the signed-in state, so that nothing on screen is lost. On success the
   * credentials are saved and a refresh starts. A host that authenticates by
   * itself calls it without a password, once it has done so again.
   */
  async reauthenticate(password?: string): Promise<SessionState> {
    const account = this.#account;
    const state = this.#state;
    if (account === undefined || state.status !== 'signed-in') {
      return this.#state;
    }
    const credentials: SignInCredentials = { username: state.username, ...(password === undefined ? {} : { password }) };
    const transport = this.#transport(account.transport.base, credentials);
    this.#update(account, (current) => ({ ...current, reauthentication: { status: 'checking' } }));
    try {
      await readPrincipal(transport, state.principal.url, account.ended.signal);
      if (account.ended.signal.aborted) {
        return this.#state;
      }
      account.transport = transport;
      this.#keepCredentials(credentials, state.principal.url);
      this.#update(account, (current) => ({ ...current, reauthentication: undefined, sync: { ...current.sync, error: undefined, failed: [] } }));
      void this.refresh();
    } catch (error) {
      if (!account.ended.signal.aborted) {
        const failure = asDavError(error);
        this.#update(account, (current) => ({ ...current, reauthentication: { status: 'failed', error: failure } }));
      }
    }
    return this.#state;
  }

  async #refreshUntilDone(account: Account): Promise<void> {
    try {
      let served: number;
      do {
        served = account.generation;
        await this.#refreshOnce(account);
      } while (account.generation !== served && !account.ended.signal.aborted);
    } finally {
      account.refreshing = undefined;
    }
  }

  async #refreshOnce(account: Account): Promise<void> {
    const signal = account.ended.signal;
    // Progress is published once the refresh has run for a while: a short
    // refresh publishes its changes at the end only.
    account.published = (this.#options.now ?? Date.now)();
    const started = this.#update(account, (state) =>
      state.reauthentication === undefined ? { ...state, sync: { ...state.sync, running: true } } : state,
    );
    if (started === undefined || started.reauthentication !== undefined) {
      return;
    }
    // What it changed in the cache, for the other tabs: also where it ends before its end.
    const touched = new Set<string>();
    const tell = (): void => {
      if (touched.size > 0) this.#tabs.announce({ type: 'changed', cache: account.cache.name, collections: [...touched] });
    };
    let result: RefreshResult;
    try {
      result = await this.#serial(account, () =>
        this.#tabs.exclusive(account.cache.name, () => {
        // The lock may have been granted after a sign-out.
        signal.throwIfAborted();
        const listing = account.listing;
        account.listing = undefined;
        const homes = [...started.principal.calendarHomes, ...started.principal.addressbookHomes];
        // The choice as it is now, after waiting for the lock.
        const current = this.#state;
        const shown = current.status === 'signed-in' ? current.shown : undefined;
        return refresh(account.transport, account.cache, homes, {
          signal,
          filter: (collection) => isShown(shown, collection),
          onChange: (collection, change) => {
            if ((change.upserts?.length ?? 0) + (change.removals?.length ?? 0) > 0) touched.add(hrefKey(collection.url));
            this.#synchronised(account, collection, change);
          },
          ...(listing === undefined ? {} : { collections: listing }),
        });
        }),
      );
    } catch (error) {
      tell();
      if (signal.aborted) {
        return;
      }
      const failure = asDavError(error);
      if (failure.kind === 'unauthorized') {
        this.#options.credentialStore?.clear();
      }
      this.#update(account, (state) => ({
        ...state,
        sync: { ...state.sync, running: false, error: failure, failed: [] },
        ...(failure.kind === 'unauthorized' ? { reauthentication: { status: 'needed' } as const } : {}),
      }));
      return;
    }
    for (const forgotten of result.forgotten) touched.add(forgotten);
    tell();
    if (signal.aborted) {
      return;
    }
    for (const forgotten of result.forgotten) {
      account.directory.drop(forgotten);
      account.events.drop(forgotten);
      void this.#keepHere(account, busyPreference(forgotten), undefined);
    }
    const changed =
      result.forgotten.length > 0 || result.results.some((sync) => sync.fetched > 0 || sync.removed > 0 || sync.tokenReset);
    this.#update(account, (state) => ({
      ...state,
      collections: result.collections,
      sync: {
        running: false,
        lastSuccess: result.failures.length > 0 ? state.sync.lastSuccess : new Date((this.#options.now ?? Date.now)()),
        error: result.failures[0]?.error,
        failed: result.failures.map(({ collection }) => collection),
      },
      revision: changed ? state.revision + 1 : state.revision,
    }));
    // Collections that the listing no longer shows (removed, or of another
    // kind now) leave their directory.
    if (this.#dropHidden(account) && !changed) {
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    }
    if (account.waiting) {
      account.waiting = false;
      void this.#keepPreferences(account);
    }
    void this.#refreshBusyTimes(account);
  }

  /** A change written by the refresh: the directory follows, and progress is published now and then (9.4). */
  #synchronised(account: Account, collection: CollectionInfo, change: StoreChange): void {
    const state = this.#state;
    if (this.#account !== account || state.status !== 'signed-in' || !isShown(state.shown, collection)) {
      return;
    }
    const directory = collection.kind === 'addressbook' ? account.directory : account.events;
    const key = hrefKey(collection.url);
    if (!directory.apply(key, account.ahead.seen(key, change))) {
      return;
    }
    const now = (this.#options.now ?? Date.now)();
    if (now - account.published >= PROGRESS_INTERVAL_MS) {
      account.published = now;
      this.#update(account, (current) => ({ ...current, revision: current.revision + 1 }));
    }
  }

  /** The keys of the collections a directory should hold: those of its kind that are shown, as last listed. */
  #wanted(kind: CollectionInfo['kind']): Set<string> {
    const state = this.#state;
    if (state.status !== 'signed-in') {
      return new Set();
    }
    return new Set(state.collections.filter((c) => c.kind === kind && isShown(state.shown, c)).map((c) => hrefKey(c.url)));
  }

  /** Drops from the directories the collections no longer shown; returns whether any was. */
  #dropHidden(account: Account): boolean {
    let dropped = false;
    for (const [kind, directory] of [['calendar', account.events], ['addressbook', account.directory]] as const) {
      const wanted = this.#wanted(kind);
      for (const key of directory.collections()) {
        if (!wanted.has(key)) {
          dropped = directory.drop(key) || dropped;
        }
      }
    }
    return dropped;
  }

  /**
   * Loads the directories from the cache: every shown collection, those
   * named, and always those they do not hold yet; the calendars first, which
   * are smaller. Runs in the account's queue, never during a refresh. A cache
   * that cannot be read leaves a directory as it is: the next refresh fills it.
   */
  async #loadDirectories(account: Account, which: 'all' | 'missing' | ReadonlySet<string>): Promise<void> {
    if (this.#dropHidden(account)) this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    await this.#loadDirectory(account, 'calendar', which);
    await this.#loadDirectory(account, 'addressbook', which);
  }

  async #loadDirectory(account: Account, kind: CollectionInfo['kind'], which: 'all' | 'missing' | ReadonlySet<string>): Promise<void> {
    const directory = kind === 'calendar' ? account.events : account.directory;
    let changed = false;
    for (const key of this.#wanted(kind)) {
      if (account.ended.signal.aborted) {
        return;
      }
      if (which !== 'all' && directory.has(key) && (which === 'missing' || !which.has(key))) {
        continue;
      }
      try {
        const objects = await this.#objects(account, key);
        if (this.#wanted(kind).has(key)) {
          changed = directory.replace(key, objects) || changed;
        }
      } catch (error) {
        // Unreadable cache: the refresh will bring the data.
        this.#note('cache', error, account);
      }
    }
    const loaded = kind === 'calendar' ? 'eventsLoaded' : 'contactsLoaded';
    this.#update(account, (state) => (changed || !state[loaded] ? { ...state, [loaded]: true, revision: changed ? state.revision + 1 : state.revision } : state));
  }

  /** Runs `task` after the account's previous tasks, whatever their outcome. */
  #serial<T>(account: Account, task: () => Promise<T>): Promise<T> {
    const run = account.queue.then(task, task);
    account.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /** Another tab spoke (R-ARCH-8). */
  #heard(account: Account, message: TabMessage): void {
    if (message.type === 'forgotten') {
      if (this.#account === account) {
        this.signOut();
      }
      return;
    }
    if (message.cache !== account.cache.name) {
      return;
    }
    // A tab of an earlier version does not say what it changed.
    const anything = message.collections === undefined && message.preferences === undefined;
    if (anything || message.preferences !== undefined) void this.#readPreferencesAgain(account, message.preferences);
    if (anything) account.changedElsewhere = 'all';
    else if (message.collections !== undefined && account.changedElsewhere !== 'all') {
      account.changedElsewhere = new Set([...(account.changedElsewhere ?? []), ...message.collections]);
    }
    if (account.changedElsewhere !== undefined) account.readingAgain ??= this.#readAgain(account);
  }

  /** Follows the preferences that another tab changed: those of `keys`, or all of them. */
  async #readPreferencesAgain(account: Account, keys: readonly string[] | undefined): Promise<void> {
    const read = async (key: string): Promise<unknown> => (keys?.includes(key) === false ? undefined : this.#keptHere(account.cache, key));
    const shown = readShown(await read(SHOWN_COLLECTIONS));
    const contacts = await read(CONTACT_PREFERENCES);
    const calendar = await read(CALENDAR_PREFERENCES);
    const application = await read(APPLICATION_PREFERENCES);
    const dismissed = await read(DISMISSED_REMINDERS);
    this.#update(account, (state) => ({
      ...state,
      shown: shown ?? state.shown,
      contactPreferences: contacts === undefined ? state.contactPreferences : readContactPreferences(contacts),
      calendarPreferences: calendar === undefined ? state.calendarPreferences : readCalendarPreferences(calendar),
      applicationPreferences: application === undefined ? state.applicationPreferences : readApplicationPreferences(application),
      dismissedReminders: dismissed === undefined ? state.dismissedReminders : readDismissed(dismissed),
    }));
    if (shown !== undefined) void this.#serial(account, () => this.#loadDirectories(account, 'missing'));
    for (const { url } of this.#busyOnly()) {
      const key = hrefKey(url);
      const status = readBusyTimesStatus(await read(busyPreference(key)));
      if (status !== undefined) this.#tellBusyStatus(account, key, status);
    }
  }

  /** Reads again the collections that other tabs changed: at once, then now and then for all that was heard meanwhile, however many writes it was. */
  async #readAgain(account: Account): Promise<void> {
    while (account.changedElsewhere !== undefined && !account.ended.signal.aborted) {
      await this.#serial(account, async () => {
        const which = account.changedElsewhere ?? new Set<string>();
        account.changedElsewhere = undefined;
        for (const key of which === 'all' ? [] : which) account.ahead.yield(key);
        await this.#loadDirectories(account, which);
      });
      await new Promise((resolve) => setTimeout(resolve, FOLLOW_MS));
    }
    account.readingAgain = undefined;
  }

  async #openCache(base: URL, username: string): Promise<AccountCache> {
    try {
      return await this.#cache.open(base, username);
    } catch (error) {
      // IndexedDB may be unavailable or hold a newer schema than this
      // version knows: the session works without keeping anything (R-ARCH-7).
      this.#note('cache', error);
      return new MemoryCache(databaseName(base, username));
    }
  }

  #transport(base: string | URL, { username, password }: SignInCredentials): DavTransport {
    return new DavTransport({
      base,
      ...(password === undefined ? {} : { credentials: { username, password } }),
      fetch: this.#options.fetch,
      xml: this.#options.xml,
      ...(this.#options.timeoutMs === undefined ? {} : { timeoutMs: this.#options.timeoutMs }),
    });
  }

  #endAccount(): void {
    const account = this.#account;
    this.#account = undefined;
    if (account !== undefined) {
      account.ended.abort();
      account.stopListening();
      account.cache.close();
    }
  }

  /** Changes the signed-in state of `account`, if it is still the current one; returns the new state. */
  #update(account: Account, change: (state: SignedIn) => SignedIn): SignedIn | undefined {
    const state = this.#state;
    if (this.#account !== account || state.status !== 'signed-in') {
      return undefined;
    }
    const next = change(state);
    if (next !== state) {
      this.#set(next);
    }
    return next;
  }

  #set(state: SessionState): void {
    this.#state = state;
    this.#account?.events.knowUser(this.ownAddresses());
    this.#published.push(state);
    // A subscriber that changes the state as it hears of it comes back here: the call that is telling them goes on with that one.
    if (this.#published.length > 1) return;
    for (const next of this.#published) {
      for (const listener of [...this.#listeners]) {
        try {
          listener(next);
        } catch (error) {
          this.#note('listener', error);
        }
      }
    }
    this.#published.length = 0;
  }

  /**
   * Tells the host what went wrong, once the work in hand is done: nothing
   * that the host does then can disturb it. What fails because `account` is
   * signed out says nothing.
   */
  #note(during: Diagnostic['during'], thrown: unknown, account?: Account): void {
    const { onDiagnostic } = this.#options;
    if (account?.ended.signal.aborted === true || (onDiagnostic === undefined && during !== 'listener')) return;
    queueMicrotask(() => {
      if (onDiagnostic === undefined) throw asError(thrown);
      onDiagnostic({ during, error: asDavError(thrown) });
    });
  }
}

/** What was thrown, as an `Error`: it is one, nearly always. */
function asError(thrown: unknown): Error {
  return thrown instanceof Error ? thrown : new Error(String(thrown));
}

/** A name typed for a collection: one line, without control characters (R-DATA-8). */
function oneLine(text: string): string {
  return sanitiseInput(text).replaceAll(/[\r\n]+/gu, ' ').trim();
}

function readDismissed(value: unknown): ReadonlyMap<string, number> {
  if (typeof value !== 'object' || value === null) return new Map();
  return new Map(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
}

/** The stored choice of collections, if it is one (7.3). */
function readShown(value: unknown): ReadonlySet<string> | undefined {
  if (!Array.isArray(value) || !value.every((key) => typeof key === 'string')) {
    return undefined;
  }
  return new Set<string>(value);
}
