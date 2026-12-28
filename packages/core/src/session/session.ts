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
import { busyEvents, type PersonBusy, queryFreeBusy, requestFreeBusy } from '../calendar/free-busy.js';
import { placeOccurrence, type Placed, type PlacedEdit, type Placement } from '../calendar/place.js';
import { isMail, readPerson, readUser, roleOf, type CalendarUser } from '../calendar/people.js';
import { AUTO_SCHEDULE, notifiedOf, serverFeatures, SUBSCRIBED, type Notified } from '../calendar/scheduling.js';
import { ZoneNames } from '../calendar/zones.js';
import { ContactDirectory, type ContactEntry } from '../contacts/directory.js';
import { draftItems, stamp, type DraftItem } from '../contacts/edit.js';
import { cardModels, groupKey, newGroupCard, withCategory, withMember, type GroupModel } from '../contacts/groups.js';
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
import { readContact, type Contact } from '../contacts/vcard.js';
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
import { hrefKey, isWithin } from '../dav/href.js';
import { type AllowedServers, readServer } from '../dav/server.js';
import { DavTransport, type Credentials } from '../dav/transport.js';
import type { XmlParser } from '../dav/xml.js';
import { deleteObject, recreateObject, updateObject, writtenUrl, type Written } from '../dav/objects.js';
import { createVersion, type DeleteOutcome, type MoveOutcome } from '../dav/writes.js';
import { ContentLineError } from '../model/content-line.js';
import { FeedError, type FeedFailure, type FeedRecord, type FeedValidators, feedChange, feedIsDue, fetchFeed, readFeedAddress, readFeedRecord } from '../feeds/feed.js';
import { publishedCalendar, readSubscriptions, subscribedCalendar, type Subscription, subscriptionHome } from '../feeds/subscription.js';
import { exportCalendar, exportContacts, exportInvitation, type ExportedFile } from '../io/export.js';
import { DEFAULT_IMPORT_LIMITS, ImportError, type ImportFile, type ImportLimits, type ImportOptions } from '../io/item.js';
import { chosenItems, importSteps, planImport, type ImportChoices, type ImportPlan } from '../io/plan.js';
import { readImportFile } from '../io/read.js';
import { writeImport, type ImportProgress, type ImportReport } from '../io/write.js';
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

/** Credentials, and in open mode where they belong. */
export interface KeptCredentials extends Credentials {
  /** The address of the principal, from which a reload starts again (7.2). */
  readonly server?: string;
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
  /** Where the feed fetcher of the site answers (8.4); without it there are no subscriptions (4.8). */
  readonly feedFetcher?: URL;
  /** Reads published calendars, in a Web Worker for instance; here otherwise. */
  readonly readFile?: (file: Blob, options: ImportOptions, signal: AbortSignal) => Promise<ImportFile>;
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
  /** The subscriptions that the preferences keep, for want of a place on the server (R-DATA-60); all are among `collections`. */
  readonly subscriptions: readonly Subscription[];
  /** How the published calendars are, by the key of their collection; none that was not looked at yet. */
  readonly feeds: ReadonlyMap<string, FeedStatus>;
}

/** What is known of a published calendar beside its events (4.8). */
export interface FeedStatus {
  /** When its host last gave it, or said that it had not changed. */
  readonly fetchedAt: Date | undefined;
  /** Why it could not be read the last time; what was read before is still shown. */
  readonly failure: { readonly kind: FeedFailure; readonly status: number | undefined } | undefined;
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

/** A change made here, of one resource, that `Session.undo` can take back (R-UX-8). */
export interface UndoableChange {
  /** The `hrefKey` of its calendar or address book. */
  readonly collection: string;
  /** What the server held; `undefined` for what was created. */
  readonly before: StoredObject | undefined;
  /** What it holds since; `undefined` for what was deleted. */
  readonly after: StoredObject | undefined;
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
export type MembershipOutcome = { readonly status: 'saved' } | { readonly status: 'gone' };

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

/** The local copy of the subscriptions that the preferences keep (R-DATA-60). */
export const SUBSCRIPTIONS = 'subscriptions';

/** The local record of a published calendar, by the key of its collection. */
const feedPreference = (key: string): string => `feed ${key}`;

/** How many published calendars are fetched at once. */
const FEEDS_AT_ONCE = 4;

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

/** A collection whose events are published elsewhere (4.8). */
type Published = CollectionInfo & { readonly source: URL };

const isPublished = (collection: CollectionInfo): collection is Published => collection.source !== undefined;

/** A published calendar as read, with what its host said of this version. */
interface ReadFeed {
  readonly file: ImportFile;
  readonly validators: FeedValidators;
}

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
  /** What the server advertises (`serverFeatures`), asked once. */
  features: Promise<ReadonlySet<string> | undefined> | undefined;
  /** The UIDs drawn for groups whose creation has not succeeded yet, by address book and name (R-PROTO-30). */
  readonly newGroups: Map<string, string>;
  /** Preferences changed on this browser that the server may not have (R-PROTO-50). */
  unkept: boolean;
  /** They could not be written: to try again after a refresh that succeeds. */
  waiting: boolean;
  keeping: Promise<void> | undefined;
  /** The refresh of the published calendars in progress, and whether the user asks for another: then even of those that are not due. */
  feeding: Promise<void> | undefined;
  feedsAsked: boolean;
}

/**
 * What the cache keeps of a write (R-PROTO-32): the object as read back, or,
 * when that read failed, the text written under its new URL with an empty
 * entity tag, which no edit starts from and the next refresh replaces.
 */
function written(result: Written, known: StoredObject): StoreChange {
  return { upserts: [result.status === 'stored' ? result.object : { url: result.url, etag: '', text: known.text }] };
}

/**
 * One signed-in account and everything that hangs off it (R-ARCH-3,
 * ADR 0011). Several sessions may coexist in one page; none shares state
 * with another.
 *
 * The password is kept in this object and in the injected credential store
 * only; it is never part of a published state (R-EMB-7).
 */
export class Session {
  /** The servers that the user may name at sign-in, in open mode (7.2); `undefined` in pinned mode. */
  readonly servers: AllowedServers | undefined;
  #base: URL | undefined;
  readonly #options: SessionOptions;
  readonly #cache: CacheProvider;
  readonly #tabs: TabCoordinator;
  readonly #listeners = new Set<SessionListener>();
  readonly #zones = new ZoneNames();
  #state: SessionState = { status: 'signed-out' };
  #attempt: AbortController | undefined;
  #account: Account | undefined;
  #lastChange: UndoableChange | undefined;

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
    const object = await account.cache.object(occurrence.collection, occurrence.resource);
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
    const object = await account.cache.object(entry.collection, id);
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
   * Those of calendars in the background and of subscriptions do not ring.
   *
   * @throws RangeError when the platform does not know the zone
   */
  reminders(now: number, timeZone: string): readonly Reminder[] {
    const state = this.#state;
    if (this.#account === undefined || state.status !== 'signed-in' || state.applicationPreferences.reminders === 'none') return [];
    // An alarm of a published calendar is its publisher's, not the user's (R-DATA-64).
    const quiet = [...state.calendarPreferences.background, ...state.collections.filter(({ source }) => source !== undefined).map(({ url }) => hrefKey(url))];
    return this.#account.events
      .reminders({ from: now - REMINDER_REACH_MS, to: now + 1, timeZone, except: new Set(quiet) })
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
    await account.cache.setPreference(DISMISSED_REMINDERS, Object.fromEntries(dismissed));
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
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
    await account.cache.setPreference(key, value);
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
    void this.#keepPreferences(account);
  }

  /** The preferences on this browser. */
  async #preferencesHere(cache: AccountCache): Promise<Preferences> {
    return {
      calendar: readCalendarPreferences(await cache.preference(CALENDAR_PREFERENCES)),
      contacts: readContactPreferences(await cache.preference(CONTACT_PREFERENCES)),
      application: readApplicationPreferences(await cache.preference(APPLICATION_PREFERENCES)),
      shown: readShown(await cache.preference(SHOWN_COLLECTIONS)),
      subscriptions: readSubscriptions(await cache.preference(SUBSCRIPTIONS)),
    };
  }

  /**
   * Settles, at sign-in, the preferences of this browser and those of the
   * server (R-PROTO-50). Texts of the server that this version does not
   * understand count as no choice, and are left there. Nothing is written
   * to the server here.
   */
  async #settlePreferences(cache: AccountCache, principal: URL, server: PreferenceTexts): Promise<{ readonly preferences: Preferences; readonly unkept: boolean }> {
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
        await cache.setPreference(SUBSCRIPTIONS, preferences.subscriptions);
        this.#tabs.announce({ type: 'changed', cache: cache.name });
      }
      await cache.setPreference(SERVER_PREFERENCES, understood);
      return { preferences, unkept: changedTexts(understood, texts).size > 0 };
    } catch {
      // Unreadable cache: what the server has is all there is.
      return { preferences: readPreferenceTexts(understood, principal), unkept: false };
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
        const here = preferenceTexts(await this.#preferencesHere(cache), principal);
        const known = readKeptTexts(await cache.preference(SERVER_PREFERENCES)) ?? {};
        const changes = changedTexts(known, here);
        if (changes.size === 0) return;
        await writePreferences(account.transport, principal, known, changes, signal);
        await cache.setPreference(SERVER_PREFERENCES, here);
      });
      this.#update(account, (current) => ({ ...current, preferencesKept: 'server' }));
    } catch (error) {
      if (signal.aborted) return;
      const failure = asDavError(error);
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
    const object = await account.cache.object(entry.collection, id);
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
  async saveContact(collection: string, edit: ContactEdit): Promise<SaveOutcome> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => saveOnServer(account.transport, edit, this.#stamp(), this.#writeOptions(account, collection)));
    if (outcome.status === 'saved') {
      const known = edit.theirs ?? edit.base;
      await this.#stored(account, collection, outcome.written, known);
      if (!outcome.merged) await this.#keepChange(collection, known, outcome.written);
    }
    return outcome;
  }

  /** Re-creates a contact deleted elsewhere while it was edited, with the edit (R-UX-5). */
  async recreateContact(collection: string, edit: ContactEdit): Promise<SaveOutcome> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => recreateOnServer(account.transport, edit, this.#stamp(), this.#writeOptions(account, collection)));
    if (outcome.status === 'saved') await this.#stored(account, collection, outcome.written, edit.base);
    return outcome;
  }

  /**
   * Creates a contact in an address book (R-PROTO-30), in the version that
   * the address book takes (R-DATA-10). `uid` is a UUID drawn once for it,
   * so that saving again after a failure without an answer never makes two.
   * Returns its `id`.
   */
  async createContact(collection: string, items: readonly DraftItem[], uid: string = crypto.randomUUID()): Promise<string> {
    const account = this.#signedInAccount();
    const book = this.#addressBook(collection);
    if (book === undefined || book.readOnly) {
      throw new DavError('forbidden', 'This address book cannot be written', { url: collection, method: 'PUT' });
    }
    const written = await this.#writing(account, () =>
      createOnServer(account.transport, book.url, items, this.#stamp(), { ...this.#writeOptions(account, collection), version: this.newContactVersion(collection), id: uid }),
    );
    await this.#stored(account, collection, written, undefined);
    await this.#keepChange(collection, undefined, written);
    return hrefKey(writtenUrl(written));
  }

  /**
   * Deletes the version of a contact the user saw (R-PROTO-33). When
   * someone changed it meanwhile, nothing is deleted: the cache takes the
   * newer version, for the user to see and confirm again (R-UX-7).
   */
  async deleteContact(collection: string, object: StoredObject): Promise<DeleteOutcome> {
    const account = this.#signedInAccount();
    const outcome = await this.#writing(account, () => deleteOnServer(account.transport, object, this.#writeOptions(account, collection)));
    const change: StoreChange = outcome.status === 'deleted' ? { removals: [hrefKey(object.url)] } : { upserts: [outcome.current] };
    await this.#applyWrite(account, collection, change);
    if (outcome.status === 'deleted') await this.#keepChange(collection, object, undefined);
    return outcome;
  }

  /**
   * The change just made, when `undo` can take it back (R-UX-8): of one
   * resource, read back since, into which nobody else's change was merged, and
   * of which the server has told nobody. To be read when the write ends; the
   * next one replaces it.
   */
  get lastChange(): UndoableChange | undefined {
    return this.#lastChange;
  }

  async #keepChange(collection: string, before: StoredObject | undefined, written: Written | undefined): Promise<void> {
    if (written?.status === 'stale') return;
    const after = written?.object;
    if (before !== undefined && before.etag === after?.etag) return;
    const invites = [before, after].some((object) => object !== undefined && /^ATTENDEE[;:]/imu.test(object.text));
    if (invites && (await this.schedules()) !== false) return;
    this.#lastChange = { collection, before, after };
  }

  /**
   * Takes back a change made here (R-UX-8): what it replaced, or deleted, is
   * written as a new revision, and what it created is deleted; unless
   * someone has changed it since, in which case nothing is written.
   *
   * @throws DavError when the server refuses or cannot be reached: it can then be asked again
   */
  async undo({ collection, before, after }: UndoableChange): Promise<'undone' | 'changed'> {
    const account = this.#signedInAccount();
    const { transport } = account;
    const options = this.#writeOptions(account, collection);
    try {
      if (before === undefined) {
        if (after === undefined) return 'undone';
        await this.#writing(account, () => deleteObject(transport, after, { signal: options.signal }));
        await this.#applyWrite(account, collection, { removals: [hrefKey(after.url)] });
        return 'undone';
      }
      const type = this.#addressBook(collection) === undefined ? 'icalendar' : 'vcard';
      const text = type === 'vcard' ? this.#cardPutBack(before.text) : serialise(putBack(parseComponent(before.text), after && parseComponent(after.text), this.#eventWrite()));
      const written = await this.#writing(account, () => (after === undefined ? recreateObject(transport, before.url, type, text, options) : updateObject(transport, after, type, text, options)));
      await this.#stored(account, collection, written, after ?? before);
      return 'undone';
    } catch (error) {
      if (!(error instanceof DavError) || error.kind !== 'precondition-failed') throw error;
      void this.refresh();
      return 'changed';
    }
  }

  /** A card that is only ever deleted here, such as a vCard 2.1, goes back as it was. */
  #cardPutBack(text: string): string {
    const read = editableCard(text);
    // Read from XML, its lines have lost their carriage returns.
    return typeof read === 'string' ? text.replace(/\r\n|\r|\n/gu, '\r\n') : serialise(stamp(read.card, this.#stamp()));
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
    if (this.#keptHere(collection)) {
      await this.#keepSubscriptions((all, id) =>
        all.map((one) =>
          id(one) !== collection
            ? one
            : { ...one, ...(clean.displayName === undefined || clean.displayName === '' ? {} : { name: clean.displayName }), ...(clean.color === undefined ? {} : { color: clean.color ?? undefined }) },
        ),
      );
      return { colorKept: true };
    }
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

  /** Whether published calendars can be subscribed to (4.8): the site has a feed fetcher. */
  get offersSubscriptions(): boolean {
    return this.#options.feedFetcher !== undefined;
  }

  /** A listing of the server as the account sees it: with a feed fetcher, the subscriptions of the preferences follow; without one there are none (R-DATA-61). */
  #offered(listed: readonly CollectionInfo[], subscriptions: readonly Subscription[], principal: URL): readonly CollectionInfo[] {
    if (!this.offersSubscriptions) return listed.filter(({ source }) => source === undefined);
    const home = subscriptionHome(principal);
    return [...listed.filter(({ url }) => !isWithin(url, home)), ...subscriptions.map((subscription) => subscribedCalendar(subscription, principal))];
  }

  /** The subscriptions of the account, wherever they are kept. */
  #published(): readonly Published[] {
    return this.#readWhole().filter(isPublished);
  }

  /** The calendars that are read as a whole, and not synchronised: the subscriptions, and those known by their busy times alone (R-DATA-71). */
  #readWhole(): readonly CollectionInfo[] {
    const state = this.#state;
    return state.status === 'signed-in' ? state.collections.filter((c) => isPublished(c) || c.busyOnly) : [];
  }

  /** Whether a subscription is kept in the preferences, not on the server (R-DATA-60). */
  #keptHere(collection: string): boolean {
    const state = this.#state;
    return state.status === 'signed-in' && isWithin(collection, subscriptionHome(state.principal.url));
  }

  /** Changes the subscriptions that the preferences keep, on this browser and then on the server (R-PROTO-50). */
  async #keepSubscriptions(change: (all: readonly Subscription[], key: (one: Subscription) => string) => readonly Subscription[]): Promise<void> {
    await this.#setPreferences(SUBSCRIPTIONS, (state) => {
      const { url } = state.principal;
      const subscriptions = change(state.subscriptions, (one) => hrefKey(subscribedCalendar(one, url).url));
      return [subscriptions, { ...state, subscriptions, collections: this.#offered(state.collections, subscriptions, url) }];
    });
  }

  /**
   * Subscribes to the calendar published at an address (4.8): it is read
   * first, so that nothing is kept of an address that gives none. The
   * subscription is kept on the server as a collection where it has them,
   * in the preferences otherwise (R-DATA-60), under the name typed, else
   * the calendar's own; in the colour given, else the calendar's own, else
   * `otherwise`.
   *
   * @throws FeedError when the calendar cannot be read
   * @throws DavError when the server cannot be reached
   */
  async addSubscription(address: string, name: string, color: string | undefined, otherwise?: string): Promise<{ readonly key: string; readonly name: string; readonly colorKept: boolean }> {
    const account = this.#signedInAccount();
    const source = readFeedAddress(address);
    if (source === undefined) throw new FeedError('address', 'Not the address of a calendar');
    if (this.#published().some((other) => other.source.href === source.href)) throw new FeedError('already', 'The account is subscribed to this calendar');
    const read = await this.#writing(account, () => this.#readFeed(account, source, {}));
    const displayName = oneLine(name) || oneLine(read?.file.name ?? '') || source.hostname;
    const chosen = color ?? read?.file.color ?? otherwise;
    const { url, colorKept } = await this.#writing(account, () => this.#keepSubscription(account, source, displayName, chosen));
    const key = hrefKey(url);
    if (read !== undefined) await this.#storeFeed(account, { url, source }, read);
    const state = this.#state;
    if (state.status === 'signed-in' && state.shown !== undefined) {
      await this.setShown([...state.shown, key]);
    } else {
      await this.#serial(account, () => this.#loadDirectories(account, 'missing'));
      account.generation += 1;
      await this.refresh();
    }
    return { key, name: displayName, colorKept };
  }

  async #keepSubscription(account: Account, source: URL, displayName: string, color: string | undefined): Promise<{ readonly url: URL; readonly colorKept: boolean }> {
    const id = crypto.randomUUID();
    const home = this.#home('calendar');
    if (home !== undefined && (await this.#advertises(SUBSCRIBED)) === true) {
      const url = new URL(`./${id}/`, `${hrefKey(home)}/`);
      try {
        const change = { displayName, ...(color === undefined ? {} : { color }) };
        const { colorKept } = await createCollectionOnServer(account.transport, 'calendar', url, change, { source, signal: account.ended.signal });
        const collection = publishedCalendar(url, source, displayName, colorKept ? color : undefined);
        this.#update(account, (state) => ({ ...state, collections: [...state.collections, collection] }));
        return { url, colorKept };
      } catch (error) {
        // A server that has such collections may still not let this user make one.
        if (!(error instanceof DavError) || !['forbidden', 'not-supported', 'conflict'].includes(error.kind)) throw error;
      }
    }
    const subscription: Subscription = { id, source: source.href, name: displayName, ...(color === undefined ? {} : { color }) };
    await this.#keepSubscriptions((all) => [...all, subscription]);
    return { url: subscribedCalendar(subscription, this.#signedInPrincipal()).url, colorKept: true };
  }

  #signedInPrincipal(): URL {
    const state = this.#state;
    if (state.status !== 'signed-in') throw new DavError('aborted', 'Signed out');
    return state.principal.url;
  }

  /**
   * Ends a subscription: its events leave the calendar and the cache. What
   * its publisher holds is not concerned.
   *
   * @throws DavError when the server refuses
   */
  async removeSubscription(collection: string): Promise<void> {
    const account = this.#signedInAccount();
    const found = this.#published().find(({ url }) => hrefKey(url) === collection);
    if (found === undefined) return;
    if (this.#keptHere(collection)) {
      await this.#keepSubscriptions((all, key) => all.filter((one) => key(one) !== collection));
    } else {
      await this.#writing(account, () => deleteCollectionOnServer(account.transport, found.url, { signal: account.ended.signal }));
      this.#update(account, (state) => ({ ...state, collections: state.collections.filter(({ url }) => hrefKey(url) !== collection) }));
    }
    if (this.#dropHidden(account)) this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    await this.#serial(account, () => this.#tabs.exclusive(account.cache.name, () => account.cache.forget(collection)));
    await account.cache.setPreference(feedPreference(collection), undefined);
    account.generation += 1;
    void this.refresh();
  }

  /**
   * Asks the hosts of the published calendars that are shown for their new
   * versions, when it is time (R-DATA-62) or when the user asked. After a
   * refresh that succeeded, and beside it: a slow host keeps nothing waiting.
   */
  #refreshFeeds(account: Account): Promise<void> {
    account.feeding ??= (async () => {
      try {
        for (let turn = 0; (turn === 0 || account.feedsAsked) && !account.ended.signal.aborted; turn += 1) {
          const asked = account.feedsAsked;
          account.feedsAsked = false;
          // One tab at a time: the next finds the calendars just read.
          await this.#tabs.exclusive(`${account.cache.name}:feeds`, async () => {
            const state = this.#state;
            const queue = this.#readWhole().filter((c) => state.status === 'signed-in' && isShown(state.shown, c));
            const lane = async (): Promise<void> => {
              for (let next = queue.shift(); next !== undefined && !account.ended.signal.aborted; next = queue.shift()) {
                await (isPublished(next) ? this.#refreshFeed(account, next, asked) : this.#refreshBusyTimes(account, next));
              }
            };
            await Promise.all(Array.from({ length: FEEDS_AT_ONCE }, lane));
          });
        }
      } catch {
        // An unreadable cache, or a lock not granted at sign-out: the next refresh tries again.
      } finally {
        account.feeding = undefined;
      }
    })();
    return account.feeding;
  }

  async #refreshFeed(account: Account, calendar: Published, asked: boolean): Promise<void> {
    const { url, source } = calendar;
    const record = await this.#feedRecord(account, calendar);
    const empty = (await account.cache.state(hrefKey(url))) === undefined;
    const now = this.#options.now ?? Date.now;
    if (!asked && !(empty && record.failure === undefined) && !feedIsDue(record, now())) {
      this.#tellFeed(account, calendar, record);
      return;
    }
    try {
      const read = await this.#readFeed(account, source, empty ? {} : record);
      if (read === undefined) await this.#recordFeed(account, calendar, { ...record, fetchedAt: now(), failure: undefined });
      else await this.#storeFeed(account, calendar, read);
    } catch (error) {
      if (account.ended.signal.aborted) return;
      if (error instanceof FeedError) await this.#recordFeed(account, calendar, { ...record, failure: error.kind, status: error.status, failedAt: now() });
      // The site or its server: the next refresh meets it too, and tells it.
      else if (error instanceof DavError && error.kind === 'unauthorized') this.#refusedPassword(account);
    }
  }

  /** Asks when the owner of a calendar is busy (R-DATA-71), over the months that people look at: the last one, and those of a year. */
  async #refreshBusyTimes(account: Account, calendar: CollectionInfo): Promise<void> {
    const { signal } = account.ended;
    const now = (this.#options.now ?? Date.now)();
    const today = new Date(now);
    const month = (from: number): Date => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + from, 1));
    try {
      const periods = await queryFreeBusy(account.transport, calendar.url, { from: month(-1), to: month(13) }, { signal });
      if (await this.#keepWhole(account, calendar.url, busyEvents(periods))) await this.#recordFeed(account, calendar, { source: calendar.url.href, fetchedAt: now });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof DavError && error.kind === 'unauthorized') this.#refusedPassword(account);
      // Without an answer, the next refresh of the account has none either, and tells it.
      else if (error instanceof ContentLineError || (error instanceof DavError && error.status !== undefined)) {
        const refusal = error instanceof DavError ? { failure: 'status', status: error.status } as const : { failure: 'not-a-calendar' } as const;
        await this.#recordFeed(account, calendar, { ...(await this.#feedRecord(account, calendar)), status: undefined, ...refusal, failedAt: now });
      }
    }
  }

  /** Fetches and reads a published calendar; `undefined` when it has not changed since `known`. */
  async #readFeed(account: Account, source: URL, known: FeedValidators): Promise<ReadFeed | undefined> {
    const { feedFetcher, fetch, xml, readFile } = this.#options;
    if (feedFetcher === undefined) throw new FeedError('fetcher', 'The site has no feed fetcher');
    const { signal } = account.ended;
    // The credentials go to their own server only (R-SEC-12): on another
    // origin, a refusal is not about the password.
    const own = feedFetcher.origin === account.transport.base.origin;
    const transport = own ? account.transport : new DavTransport({ base: feedFetcher, fetch, xml });
    const fetched = await fetchFeed(transport, feedFetcher, source, known, { signal }).catch((error: unknown) => {
      if (own || !(error instanceof DavError) || error.kind !== 'unauthorized') throw error;
      throw new FeedError('fetcher', 'The feed fetcher asks for credentials that it cannot be given', { status: error.status, cause: error });
    });
    if (fetched.status === 'unchanged') return undefined;
    const { content, charset, etag, lastModified } = fetched;
    const options: ImportOptions = { ...this.importOptions(), published: true, charset };
    try {
      const file = readFile === undefined ? readImportFile(new Uint8Array(await content.arrayBuffer()), options) : await readFile(content, options, signal);
      if (file.kind !== 'calendar') throw new ImportError('nothing', 'The file holds contacts');
      return { file, validators: { etag, lastModified } };
    } catch (error) {
      if (!(error instanceof ImportError)) throw error;
      throw new FeedError(error.kind === 'nothing' ? 'not-a-calendar' : error.kind, error.message, { cause: error });
    }
  }

  /** Keeps what a calendar read as a whole holds now, and shows what changed. False when the user has left it while it was read. */
  async #keepWhole(account: Account, url: URL, items: Parameters<typeof feedChange>[1]): Promise<boolean> {
    const key = hrefKey(url);
    if (this.#collection(key) === undefined) return false;
    const change = feedChange(url, items, await account.cache.objects(key));
    if (change !== undefined || (await account.cache.state(key)) === undefined) {
      await this.#applyWrites(account, [[key, { ...change, state: { syncToken: undefined, ctag: undefined } }]]);
    }
    // A calendar that appeared on the server since sign-in is not held yet.
    if (!account.events.has(key)) await this.#serial(account, () => this.#loadDirectories(account, 'missing'));
    return true;
  }

  async #storeFeed(account: Account, calendar: Pick<Published, 'url' | 'source'>, { file, validators }: ReadFeed): Promise<void> {
    if (!(await this.#keepWhole(account, calendar.url, file.items))) return;
    await this.#recordFeed(account, calendar, {
      source: calendar.source.href,
      ...validators,
      refreshSeconds: file.refreshSeconds,
      fetchedAt: (this.#options.now ?? Date.now)(),
    });
  }

  async #feedRecord(account: Account, { url, source }: CollectionInfo): Promise<FeedRecord> {
    return readFeedRecord(await account.cache.preference(feedPreference(hrefKey(url))).catch(() => undefined), source ?? url);
  }

  async #recordFeed(account: Account, calendar: Pick<CollectionInfo, 'url'>, record: FeedRecord): Promise<void> {
    await account.cache.setPreference(feedPreference(hrefKey(calendar.url)), record);
    this.#tellFeed(account, calendar, record);
  }

  #tellFeed(account: Account, { url }: Pick<CollectionInfo, 'url'>, { fetchedAt, failure, status }: FeedRecord): void {
    const key = hrefKey(url);
    this.#update(account, (state) => {
      const before = state.feeds.get(key);
      if (before !== undefined && before.fetchedAt?.getTime() === fetchedAt && before.failure?.kind === failure && before.failure?.status === status) return state;
      const told: FeedStatus = { fetchedAt: fetchedAt === undefined ? undefined : new Date(fetchedAt), failure: failure === undefined ? undefined : { kind: failure, status } };
      return { ...state, feeds: new Map(state.feeds).set(key, told) };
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
  async moveContact(collection: string, object: StoredObject, target: string): Promise<MoveOutcome> {
    return this.#move(collection, object, target, moveOnServer);
  }

  async #move(collection: string, object: StoredObject, target: string, move: typeof moveOnServer): Promise<MoveOutcome> {
    const account = this.#signedInAccount();
    const destination = this.moveTargets(collection).find((c) => hrefKey(c.url) === target);
    if (destination === undefined) {
      throw new DavError('forbidden', 'The object cannot be moved to this collection', { url: target, method: 'MOVE' });
    }
    const outcome = await this.#writing(account, () => move(account.transport, object, destination.url, this.#writeOptions(account, target)));
    const source = hrefKey(object.url);
    switch (outcome.status) {
      case 'moved':
        await this.#applyWrites(account, [
          [collection, { removals: [source] }],
          [target, written(outcome.written, object)],
        ]);
        if (outcome.written.status === 'stale') void this.refresh();
        break;
      case 'copied':
        // The source stays; it may have changed, which the refresh brings.
        await this.#applyWrites(account, [[target, written(outcome.written, object)]]);
        void this.refresh();
        break;
      case 'changed':
        await this.#applyWrites(account, [[collection, { upserts: [outcome.current] }]]);
        break;
      case 'gone':
        await this.#applyWrites(account, [[collection, { removals: [source] }]]);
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
    const object = await this.#account?.cache.object(collection, resource);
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
    return this.#advertises(AUTO_SCHEDULE);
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

  /** Whether the server advertises a feature; `undefined` when it cannot be told. */
  async #advertises(feature: string): Promise<boolean | undefined> {
    const account = this.#signedInAccount();
    account.features ??= serverFeatures(account.transport, this.#ownCalendar() ?? account.transport.base, { signal: account.ended.signal }).catch(() => {
      // Asked again next time.
      account.features = undefined;
      return undefined;
    });
    return (await account.features)?.has(feature);
  }

  #ownCalendar(): URL | undefined {
    const state = this.#state;
    return state.status === 'signed-in' ? state.collections.find((c) => c.eventCalendar && c.source === undefined)?.url : undefined;
  }

  /**
   * Saves an edit (R-PROTO-31), merging it into a newer version when there
   * is one (R-UX-2, R-UX-3), as `saveContact` does.
   *
   * @throws DavError when the server refuses or cannot be reached
   * @throws RangeError when the edit makes no event, such as one that ends before it starts
   */
  async saveEvent(collection: string, edit: EventEdit): Promise<EventSaveOutcome> {
    const account = this.#signedInAccount();
    const outcome = await this.#storedEvent(account, collection, edit, await this.#writing(account, () => saveEventOnServer(account.transport, edit, this.#eventWrite(), this.#writeOptions(account, collection))));
    if (outcome.status === 'saved' && outcome.created === undefined && !outcome.merged) await this.#keepChange(collection, edit.theirs ?? edit.base, outcome.written);
    return outcome;
  }

  /** Re-creates an event deleted elsewhere while it was edited, with the edit (R-UX-5). */
  async recreateEvent(collection: string, edit: EventEdit): Promise<EventSaveOutcome> {
    const account = this.#signedInAccount();
    return this.#storedEvent(account, collection, edit, await this.#writing(account, () => recreateEventOnServer(account.transport, edit, this.#eventWrite(), this.#writeOptions(account, collection))));
  }

  /** The cache follows a save, whose two halves it holds when a series was split. */
  async #storedEvent(account: Account, collection: string, edit: EventEdit, outcome: EventSaveOutcome): Promise<EventSaveOutcome> {
    if ((outcome.status === 'saved' || outcome.status === 'partial') && outcome.created !== undefined) await this.#stored(account, collection, outcome.created, undefined);
    if (outcome.status === 'saved') await this.#stored(account, collection, outcome.written, edit.theirs ?? edit.base);
    // What the server holds is not known.
    else if (outcome.status === 'partial') void this.refresh();
    return outcome;
  }

  /**
   * Creates an event in a calendar (R-PROTO-30), as a copy of another one or
   * not. `uid` is a UUID drawn once for it, as for a contact. Returns the
   * `hrefKey` of its resource.
   */
  async createEvent(
    collection: string,
    draft: EventDraft,
    copyOf?: { readonly object: StoredObject; readonly target: EventTarget },
    uid: string = crypto.randomUUID(),
  ): Promise<string> {
    const account = this.#signedInAccount();
    const calendar = this.#collection(collection);
    if (calendar?.eventCalendar !== true || calendar.readOnly) {
      throw new DavError('forbidden', 'This calendar cannot be written', { url: collection, method: 'PUT' });
    }
    const options = { ...this.#writeOptions(account, collection), copyOf, id: uid };
    const result = await this.#writing(account, () => createEventOnServer(account.transport, calendar.url, draft, this.#eventWrite(), options));
    await this.#stored(account, collection, result, undefined);
    await this.#keepChange(collection, undefined, result);
    return hrefKey(writtenUrl(result));
  }

  /**
   * Deletes an event, or some of its occurrences (R-DATA-25), from the version
   * the user saw. When someone changed it meanwhile, nothing is deleted: the
   * cache takes the newer version (R-UX-7). `scheduleReply: false` spares the
   * organiser the refusal that deleting an invitation sends (R-PROTO-38).
   */
  async deleteEvent(change: EventChange, scope: EditScope, options: { readonly scheduleReply?: boolean } = {}): Promise<EventDeleteOutcome> {
    const account = this.#signedInAccount();
    const { collection, object, uid, original } = change;
    const outcome = await this.#writing(account, () =>
      deleteEventOnServer(account.transport, object, { uid, original, scope }, this.#eventWrite(), { ...this.#writeOptions(account, collection), ...options }),
    );
    if (outcome.status === 'saved') await this.#stored(account, collection, outcome.written, object);
    else await this.#applyWrite(account, collection, outcome.status === 'deleted' ? { removals: [hrefKey(object.url)] } : { upserts: [outcome.current] });
    if (outcome.status !== 'changed') await this.#keepChange(collection, object, outcome.status === 'saved' ? outcome.written : undefined);
    return outcome;
  }

  /** Moves an event, with all its occurrences, to another calendar of the account, as `moveContact` does (R-PROTO-34). */
  async moveEvent(change: EventChange, target: string): Promise<MoveOutcome> {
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
    const account = this.#signedInAccount();
    const start = await this.startChange(id);
    if (start.status === 'refused') {
      const kind = start.reason === 'read-only' ? 'forbidden' : start.reason === 'missing' ? 'not-found' : 'precondition-failed';
      throw new DavError(kind, `The contact cannot be changed (${start.reason})`, { url: id, method: 'PUT' });
    }
    const { collection, object } = start;
    const directory = account.directory;
    const entry = directory.get(id);
    if (entry === undefined || name.trim() === '') throw new DavError('not-found', 'No such contact or group', { url: id, method: 'PUT' });
    const uid = firstProperty(parseComponent(object.text), 'UID')?.value.trim() ?? '';
    const key = groupKey(name);
    const held = directory.groupsIn(collection);
    const cards = held.cards.filter((card) => directory.groups('und').some((group) => group.id === key && group.cards.includes(card.id)));
    const options = this.#writeOptions(account, collection);
    const write = this.#stamp();

    const category = async (present: boolean): Promise<boolean> => {
      const outcome = await this.#writing(account, () => saveChange(account.transport, object, (items) => withCategory(items, name, present), write, options));
      return this.#changed(account, collection, outcome, object);
    };
    const membership = async (card: ContactEntry, present: boolean): Promise<void> => {
      const known = await account.cache.object(collection, card.id);
      if (known === undefined) throw new DavError('not-found', 'The group card is not in the cache', { url: card.id, method: 'PUT' });
      const outcome = await this.#writing(account, () =>
        saveChange(account.transport, known, (items, group) => withMember(items, uid, present, cardModels(group)), write, options),
      );
      if (!(await this.#changed(account, collection, outcome, known)) && present) {
        throw new DavError('not-found', 'The group card was deleted meanwhile', { url: known.url, method: 'PUT' });
      }
    };

    if (!member) {
      if (entry.categories.some((text) => groupKey(text) === key) && !(await category(false))) return { status: 'gone' };
      for (const card of cards) if (entry.uid !== undefined && card.members.includes(entry.uid)) await membership(card, false);
      return { status: 'saved' };
    }
    const asCategory = uid === '' || held.categories.has(key) || (cards.length === 0 && held.cards.length === 0 && held.categories.size > 0);
    if (asCategory && !(await category(true))) return { status: 'gone' };
    if (uid === '') return { status: 'saved' };
    for (const card of cards) await membership(card, true);
    if (cards.length === 0 && !asCategory) await this.#createGroup(account, collection, name, uid, held.cards[0]);
    return { status: 'saved' };
  }

  /** A new group card in an address book, in the model and version of one it holds, else as R-DATA-12 says. */
  async #createGroup(account: Account, collection: string, name: string, uid: string, sample: ContactEntry | undefined): Promise<void> {
    const book = this.#addressBook(collection);
    if (book === undefined) throw new DavError('not-found', 'The address book is not listed', { url: collection, method: 'PUT' });
    let version = this.newContactVersion(collection);
    let model: GroupModel = version === '4.0' ? 'kind' : 'apple';
    const known = sample === undefined ? undefined : await account.cache.object(collection, sample.id);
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
    const text = serialise(newGroupCard(name, [uid], { ...this.#stamp(), version, model, uid: id }));
    const written = await this.#writing(account, () => createVersion(account.transport, 'vcard', book.url, id, text, this.#writeOptions(account, collection)));
    account.newGroups.delete(key);
    await this.#stored(account, collection, written, undefined);
  }

  /** Keeps what `saveChange` left; returns false when the object was gone. */
  async #changed(account: Account, collection: string, outcome: ChangeOutcome, known: StoredObject): Promise<boolean> {
    switch (outcome.status) {
      case 'saved':
        await this.#stored(account, collection, outcome.written, known);
        return true;
      case 'unchanged':
        if (outcome.object.etag !== known.etag) await this.#applyWrite(account, collection, { upserts: [outcome.object] });
        return true;
      case 'gone':
        await this.#applyWrite(account, collection, { removals: [hrefKey(known.url)] });
        return false;
    }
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
    await this.refresh();
    const objects = await account.cache.objects(collection);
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
    const steps = importSteps(file, plan, choices, { me: this.#eventWrite().me });
    const ended = account.ended.signal;
    const report = await writeImport(account.transport, url, kind === 'calendar' ? 'icalendar' : 'vcard', steps, {
      ...this.#writeOptions(account, collection),
      signal: options.signal === undefined ? ended : AbortSignal.any([ended, options.signal]),
      total: chosenItems(plan, choices.policy).length,
      ...(options.onProgress === undefined ? {} : { onProgress: options.onProgress }),
    });
    if (report.ended === 'unauthorized') this.#refusedPassword(account);
    // A refresh in progress may have read the collection before the last writes: another follows it.
    account.generation += 1;
    void this.refresh();
    return report;
  }

  /** Everything a calendar or an address book holds, as one file (R-DATA-51). */
  async exportCollection(collection: string, signal?: AbortSignal): Promise<ExportedFile> {
    const account = this.#signedInAccount();
    const { kind, displayName } = this.#listed(collection);
    const texts = [...(await account.cache.objects(collection)).values()].map(({ text }) => text);
    if (kind === 'addressbook') return exportContacts(texts);
    return exportCalendar(texts, { ...this.#stamp(), ...(displayName === undefined ? {} : { name: displayName }), whole: true, ...(signal === undefined ? {} : { signal }) });
  }

  /** Some contacts, or some events with all their occurrences, as one file (R-DATA-50); those of a kind only. */
  async exportItems(kind: CollectionKind, items: readonly { readonly collection: string; readonly id: string }[]): Promise<ExportedFile> {
    const account = this.#signedInAccount();
    const objects = await Promise.all(items.map(({ collection, id }) => account.cache.object(collection, id)));
    const texts = objects.flatMap((object) => object?.text ?? []);
    const file = kind === 'addressbook' ? exportContacts(texts) : await exportCalendar(texts, { ...this.#stamp(), whole: false });
    return { ...file, left: file.left + items.length - texts.length };
  }

  /** The invitation to an event of the user's, as a file to send where the server sends none (R-DATA-29); `undefined` once the event is gone. */
  async exportInvitation(collection: string, id: string): Promise<ExportedFile | undefined> {
    const object = await this.#signedInAccount().cache.object(collection, id);
    return object && exportInvitation(object.text, this.#stamp());
  }

  #signedInAccount(): Account {
    const account = this.#account;
    if (account === undefined || this.#state.status !== 'signed-in') {
      throw new DavError('aborted', 'Signed out');
    }
    return account;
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
    this.#lastChange = undefined;
    try {
      return await task();
    } catch (error) {
      if (error instanceof FeedError) throw error;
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
  async #stored(account: Account, collection: string, written: Written, known: StoredObject | undefined): Promise<void> {
    if (written.status === 'stored') {
      await this.#applyWrite(account, collection, { upserts: [written.object] });
      return;
    }
    if (known !== undefined) {
      await this.#applyWrite(account, collection, { upserts: [{ url: known.url, etag: '', text: known.text }] });
    }
    void this.refresh();
  }

  /**
   * Applies a write to the cache after any refresh in progress, under the
   * lock that refreshes take (R-ARCH-8), so that a refresh that read the
   * former version cannot overwrite the new one; then the contact list or
   * the calendar, and the other tabs, follow.
   */
  async #applyWrite(account: Account, collection: string, change: StoreChange): Promise<void> {
    await this.#applyWrites(account, [[collection, change]]);
  }

  /** Applies the changes of one write to several collections, in order, as `#applyWrite` does. */
  async #applyWrites(account: Account, changes: readonly (readonly [string, StoreChange])[]): Promise<void> {
    await this.#serial(account, () =>
      this.#tabs.exclusive(account.cache.name, async () => {
        for (const [collection, change] of changes) {
          if (account.ended.signal.aborted) return;
          await account.cache.apply(collection, change);
          for (const directory of [account.directory, account.events]) if (directory.has(collection)) directory.apply(collection, change);
        }
      }),
    );
    if (account.ended.signal.aborted) return;
    this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
  }

  /** Calls `listener` at every change of state; returns the unsubscribe function. */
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
      const { preferences, unkept } = await this.#settlePreferences(cache, discovery.principal.url, preferencesOf(discovery.properties));
      const dismissedReminders = readDismissed(await cache.preference(DISMISSED_REMINDERS));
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
          void this.#heard(account, message);
        }),
        listing: discovery.collections,
        refreshing: undefined,
        generation: 0,
        directory: new ContactDirectory(),
        events: new EventDirectory(),
        queue: Promise.resolve(),
        published: 0,
        features: undefined,
        newGroups: new Map(),
        unkept: false,
        waiting: unkept,
        keeping: undefined,
        feeding: undefined,
        feedsAsked: false,
      };
      this.#account = account;
      this.#set({
        status: 'signed-in',
        username: credentials.username,
        principal: discovery.principal,
        collections: this.#offered(discovery.collections, preferences.subscriptions, discovery.principal.url),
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
        subscriptions: preferences.subscriptions,
        feeds: new Map(),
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
   * (R-SEC-10). Returns undefined, and changes nothing, when the store holds
   * none.
   */
  async resume(): Promise<SessionState | undefined> {
    const kept = this.#options.credentialStore?.load();
    if (kept === undefined) return undefined;
    const { username, password, server } = kept;
    if (this.servers === undefined && server === undefined) return this.signIn({ username, password });
    if (this.servers === undefined || server === undefined || !readServer(server, this.servers).ok) {
      // Kept in another mode, for another server than this one's (R-SEC-12), or for one that is no longer allowed.
      this.#options.credentialStore?.clear();
      return undefined;
    }
    return this.signIn({ username, password }, { server });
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

  #keepCredentials({ username, password }: SignInCredentials, principal: URL): void {
    if (password === undefined) return;
    this.#options.credentialStore?.save(this.servers === undefined ? { username, password } : { username, password, server: principal.href });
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
   * thrown; a 401 asks for the password again (R-SIGN-10). The published
   * calendars follow, beside it: those that are due, or all of them when the
   * user `asked` (R-DATA-62).
   */
  refresh({ asked = false }: { readonly asked?: boolean } = {}): Promise<void> {
    const account = this.#account;
    if (account === undefined) {
      return Promise.resolve();
    }
    if (asked) account.feedsAsked = true;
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
    await account.cache.setPreference(SHOWN_COLLECTIONS, [...shown]);
    if (!this.#update(account, (state) => ({ ...state, shown }))) {
      return;
    }
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
    void this.#keepPreferences(account);
    // Hidden collections leave the views at once; those shown again come
    // back from the cache before the refresh brings them up to date.
    if (this.#dropHidden(account)) {
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    }
    void this.#serial(account, () => this.#loadDirectories(account, 'missing'));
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
          kept: {
            home: subscriptionHome(started.principal.url),
            keys: new Set(current.status === 'signed-in' ? current.collections.map(({ url }) => hrefKey(url)) : []),
          },
          onChange: (collection, change) => {
            this.#synchronised(account, collection, change);
          },
          ...(listing === undefined ? {} : { collections: listing }),
        });
        }),
      );
    } catch (error) {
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
    if (signal.aborted) {
      return;
    }
    for (const forgotten of result.forgotten) {
      account.directory.drop(forgotten);
      account.events.drop(forgotten);
      // A subscription may have been ended elsewhere.
      void account.cache.setPreference(feedPreference(forgotten), undefined).catch(() => undefined);
    }
    const changed =
      result.forgotten.length > 0 || result.results.some((sync) => sync.fetched > 0 || sync.removed > 0 || sync.tokenReset);
    this.#update(account, (state) => ({
      ...state,
      collections: this.#offered(result.collections, state.subscriptions, state.principal.url),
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
    if (changed) {
      this.#tabs.announce({ type: 'changed', cache: account.cache.name });
    }
    if (account.waiting) {
      account.waiting = false;
      void this.#keepPreferences(account);
    }
    void this.#refreshFeeds(account);
  }

  /** A change written by the refresh: the directory follows, and progress is published now and then (9.4). */
  #synchronised(account: Account, collection: CollectionInfo, change: StoreChange): void {
    const state = this.#state;
    if (this.#account !== account || state.status !== 'signed-in' || !isShown(state.shown, collection)) {
      return;
    }
    const directory = collection.kind === 'addressbook' ? account.directory : account.events;
    if (!directory.apply(hrefKey(collection.url), change)) {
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
   * Loads the directories from the cache: every shown collection, or only
   * those they do not hold yet; the calendars first, which are smaller. Runs
   * in the account's queue, never during a refresh. A cache that cannot be
   * read leaves a directory as it is: the next refresh fills it.
   */
  async #loadDirectories(account: Account, which: 'all' | 'missing'): Promise<void> {
    if (this.#dropHidden(account)) this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    await this.#loadDirectory(account, 'calendar', which);
    await this.#loadDirectory(account, 'addressbook', which);
  }

  async #loadDirectory(account: Account, kind: CollectionInfo['kind'], which: 'all' | 'missing'): Promise<void> {
    const directory = kind === 'calendar' ? account.events : account.directory;
    let changed = false;
    for (const key of this.#wanted(kind)) {
      if (account.ended.signal.aborted) {
        return;
      }
      if (which === 'missing' && directory.has(key)) {
        continue;
      }
      try {
        const objects = await account.cache.objects(key);
        if (this.#wanted(kind).has(key)) {
          changed = directory.replace(key, objects) || changed;
        }
      } catch {
        // Unreadable cache: the refresh will bring the data.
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
  async #heard(account: Account, message: TabMessage): Promise<void> {
    if (message.type === 'forgotten') {
      if (this.#account === account) {
        this.signOut();
      }
      return;
    }
    if (message.cache !== account.cache.name) {
      return;
    }
    const shown = readShown(await account.cache.preference(SHOWN_COLLECTIONS).catch(() => undefined));
    const stored = await account.cache.preference(CONTACT_PREFERENCES).catch(() => undefined);
    const calendar = await account.cache.preference(CALENDAR_PREFERENCES).catch(() => undefined);
    const application = await account.cache.preference(APPLICATION_PREFERENCES).catch(() => undefined);
    const dismissed = await account.cache.preference(DISMISSED_REMINDERS).catch(() => undefined);
    const subscriptions = await account.cache.preference(SUBSCRIPTIONS).then(readSubscriptions, () => undefined);
    this.#update(account, (state) => ({
      ...state,
      ...(subscriptions === undefined ? {} : { subscriptions, collections: this.#offered(state.collections, subscriptions, state.principal.url) }),
      shown: shown ?? state.shown,
      contactPreferences: stored === undefined ? state.contactPreferences : readContactPreferences(stored),
      calendarPreferences: calendar === undefined ? state.calendarPreferences : readCalendarPreferences(calendar),
      applicationPreferences: application === undefined ? state.applicationPreferences : readApplicationPreferences(application),
      dismissedReminders: dismissed === undefined ? state.dismissedReminders : readDismissed(dismissed),
      revision: state.revision + 1,
    }));
    await this.#serial(account, () => this.#loadDirectories(account, 'all'));
    for (const calendar of this.#readWhole()) this.#tellFeed(account, calendar, await this.#feedRecord(account, calendar));
  }

  async #openCache(base: URL, username: string): Promise<AccountCache> {
    try {
      return await this.#cache.open(base, username);
    } catch {
      // IndexedDB may be unavailable or hold a newer schema than this
      // version knows: the session works without keeping anything (R-ARCH-7).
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
    this.#lastChange = undefined;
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
    for (const listener of [...this.#listeners]) {
      listener(state);
    }
  }
}

/** A name typed for a collection: one line, without control characters (R-DATA-8). */
function oneLine(text: string): string {
  return sanitiseInput(text).replaceAll(/[\r\n]+/gu, ' ').trim();
}

/** The stored choice of collections, if it is one (7.3). */
function readDismissed(value: unknown): ReadonlyMap<string, number> {
  if (typeof value !== 'object' || value === null) return new Map();
  return new Map(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
}

function readShown(value: unknown): ReadonlySet<string> | undefined {
  if (!Array.isArray(value) || !value.every((key) => typeof key === 'string')) {
    return undefined;
  }
  return new Set<string>(value);
}
