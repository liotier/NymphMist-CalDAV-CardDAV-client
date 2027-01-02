// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Public API of the NymphMist headless core.
 *
 * The core has no rendering dependency and no global state (R-ARCH-1,
 * R-ARCH-3). Its type environment is that of a Web Worker, so that any
 * use of `document`, `window` or `DOMParser` fails to compile (R-ARCH-4).
 */
export { productId, type WriteStamp } from './product.js';
export { LINK_SCHEMES, safeLinkUrl } from './links.js';

// Content-line model (ADR 0013).
export {
  ContentLineError,
  decodeParameterValue,
  encodeParameterValue,
  fold,
  parseComponent,
  parseComponents,
  renderProperty,
  sameName,
  serialise,
  type Component,
  type Parameter,
  type ParseOptions,
  type Property,
} from './model/content-line.js';
export {
  component,
  findComponents,
  findProperties,
  firstProperty,
  insertChild,
  parameter,
  parameterValues,
  property,
  removeChild,
  replaceChild,
  withParameter,
  withValue,
  type NewParameter,
} from './model/edit.js';
export { decodeText, encodeText, sanitiseInput, splitValue } from './model/text.js';

// WebDAV transport, XML and multistatus (R-PROTO-1 to R-PROTO-7).
export { asDavError, DavError, kindForStatus, type DavErrorDetail, type DavErrorKind } from './dav/errors.js';
export { hrefKey, isWithin, resolveHref, sameResource } from './dav/href.js';
export {
  colorValue,
  countContents,
  createCollection,
  deleteCollection,
  updateCollection,
  type CollectionChange,
  type CollectionContents,
  type CollectionKind,
  type CollectionWrite,
} from './dav/collections.js';
export {
  hrefsIn,
  isSuccess,
  MultiStatusResponse,
  parseStatusLine,
  readMultiStatus,
  type MultiStatus,
  type PropStat,
} from './dav/multistatus.js';
export { calendarQueryBody, multigetBody, propfindBody, syncCollectionBody, type RequestedProperty } from './dav/requests.js';
export {
  createObject,
  deleteObject,
  fetchObject,
  moveObject,
  readObject,
  recreateObject,
  updateObject,
  writtenUrl,
  type CreateOptions,
  type ObjectType,
  type ReadOptions,
  type WriteOptions,
  type Written,
} from './dav/objects.js';
export {
  basicAuthorization,
  DavTransport,
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  isSecureOrigin,
  type Credentials,
  type DavRequest,
  type DavResponse,
  type RequestHeaders,
  type TransportOptions,
} from './dav/transport.js';
export { type AllowedServers, isAllowed, readServer, type ServerAddress, type ServerProblem } from './dav/server.js';
export {
  attributeOf,
  childElements,
  childNamed,
  childrenNamed,
  clark,
  escapeAttribute,
  escapeText,
  hasDoctype,
  isElement,
  nameOf,
  NS,
  parseXml,
  serialiseXml,
  textOf,
  xml,
  XmlError,
  type XmlDocumentLike,
  type XmlElementSpec,
  type XmlName,
  type XmlNodeLike,
  type XmlNodeListLike,
  type XmlParser,
} from './dav/xml.js';

// Discovery and synchronisation (3.3, 3.4).
export {
  COLLECTION_PROPERTIES,
  discover,
  findPrincipal,
  listCollections,
  PROPERTY,
  readCollection,
  readPrincipal,
  vcardVersion,
  type AddressDataType,
  type CollectionInfo,
  type DiscoverOptions,
  type Discovery,
  type Principal,
} from './dav/discovery.js';
export { MemoryStore, type CollectionState, type StoreChange, type StoredObject, type SyncStore } from './sync/store.js';
export { DATABASE_PREFIX, databaseName, IndexedDbStore, type PreferenceStore } from './sync/indexeddb-store.js';
export { indexedDbCacheProvider, MemoryCache, memoryCacheProvider, type AccountCache, type CacheProvider } from './sync/cache.js';
export {
  needsSync,
  refresh,
  syncCollection,
  type RefreshOptions,
  type RefreshResult,
  type SyncOptions,
  type SyncResult,
} from './sync/sync.js';

// Contacts, read (5.2, R-DATA-12 to R-DATA-15).
export {
  decodeUriValue,
  IMAGE_TYPES,
  imageFromUri,
  parseCoordinates,
  parsePartialDate,
  type ContactImage,
  type Coordinates,
  type PartialDate,
} from './contacts/values.js';
export {
  appleLabels,
  isPreferred,
  labelOf,
  memberKey,
  readContact,
  TECHNICAL_PROPERTIES,
  type Address,
  type Contact,
  type ContactField,
  type ContactKind,
  type FieldKind,
  type Gender,
  type Label,
  type Organization,
  type PhoneticName,
  type StructuredName,
} from './contacts/vcard.js';
export {
  CONTACT_PREFERENCES,
  DEFAULT_CONTACT_PREFERENCES,
  displayName,
  readContactPreferences,
  sortKeys,
  type ContactListPreferences,
  type ContactPreferences,
  type NameOrder,
  type Naming,
  type SortOrder,
} from './contacts/names.js';
export { foldText, matchesTerms, nationalDigits, phoneDigits, searchTerms } from './contacts/search.js';

// Contacts, edit (M4, 5.5, R-DATA-1 to R-DATA-16, R-UX-1 to R-UX-7).
export {
  dateValue,
  draftItems,
  EDITABLE_PROPERTIES,
  editContact,
  editOperations,
  forVersion,
  nameFromParts,
  newContact,
  relatedProperty,
  replay,
  sameItem,
  SINGLE_PROPERTIES,
  stamp,
  withFormattedName,
  type Choice,
  type Conflict,
  type DraftItem,
  type ItemParts,
  type ItemValue,
  type NewContactOptions,
  type Operation,
  type Replayed,
} from './contacts/edit.js';
export {
  createContact,
  deleteContact,
  moveContact,
  recreateContact,
  saveChange,
  saveContact,
  type ChangeOutcome,
  type ContactEdit,
  type CreateContactOptions,
  type SaveOptions,
  type SaveOutcome,
} from './contacts/save.js';
export { MOVE_FALLBACK_STATUSES, SAVE_ATTEMPTS, type DeleteOutcome, type MoveOutcome } from './dav/writes.js';
export {
  cardModels,
  groupKey,
  memberUri,
  newGroupCard,
  withCategory,
  withMember,
  withMemberReplaced,
  type GroupModel,
  type NewGroupOptions,
} from './contacts/groups.js';
export type { GroupChange } from './contacts/group-plan.js';
export {
  ContactDirectory,
  entryOf,
  searchText,
  type ContactEntry,
  type ContactGroup,
  type Correspondent,
  type ContactListing,
  type ContactQuery,
  type ContactRow,
  type NamedContact,
} from './contacts/directory.js';
export type { Birthday } from './contacts/birthdays.js';

// Contacts that may be the same person, and their merge (M13, 4.11, R-DATA-73 to R-DATA-75).
export { distinctPair, findDuplicates, type DistinctPair, type DuplicatePair, type DuplicateReason } from './contacts/duplicates.js';
export { mergeCards, weightOf, type MergeChoice, type MergeChoices, type MergedCards, type MergeQuestion } from './contacts/merge.js';
export { samePhone } from './contacts/phone.js';

// Calendars, read (5.1, R-DATA-20 to R-DATA-32).
export { RuleError, parseRule, type Frequency, type RecurrenceRule, type RuleDay } from './calendar/rule.js';
export { type DurationValue, type TimeValue } from './calendar/values.js';
export { platformZone, ZoneNames, type Zone } from './calendar/zones.js';
export { type EventIssue, type EventStatus, type EventSummary } from './calendar/series.js';
export {
  readDetails,
  readRecurrence,
  type EventAttachment,
  type EventDetails,
  type EventLink,
  type EventRecurrence,
  type Participant,
} from './calendar/details.js';
export {
  CALENDAR_PREFERENCES,
  DEFAULT_CALENDAR_PREFERENCES,
  isTimeZone,
  readCalendarPreferences,
  type CalendarPreferences,
  type CalendarViewName,
} from './calendar/preferences.js';
export { type EventAlarm } from './calendar/alarms.js';
export { EventDirectory, eventEntryOf, type EventEntry, type EventQuery, type EventSearch, type EventsFound, type Meeting, type Meetings, type Occurrence, type PersonQuery, type Reminder, type ReminderQuery } from './calendar/directory.js';
export {
  askedAgain,
  emptyDraft,
  endsTooEarly,
  eventOperations,
  isRescheduled,
  sameValue,
  timeValue,
  wallClockIn,
  type DraftAlarm,
  type DraftTime,
  type DraftZone,
  type EventDraft,
  type EventOperation,
  type Repeat,
  type SingleField,
} from './calendar/draft.js';
export { fitPattern, movePattern, type RepeatEnd, type RepeatPattern, writePattern } from './calendar/pattern.js';
export {
  deleteEvent,
  editScopes,
  newEvent,
  openDraft,
  replayEvent,
  type EditScope,
  type EventChoice,
  type EventConflict,
  type EventContext,
  type EventDeletion,
  type EventTarget,
  type EventWrite,
  type NewEventOptions,
  type ReplayedEvent,
} from './calendar/edit.js';
export {
  createEvent,
  deleteFromServer,
  moveEvent,
  recreateEvent,
  saveEvent,
  type CreateEventOptions,
  type EventDeleteOutcome,
  type EventEdit,
  type EventRefusal,
  type EventSaveOutcome,
} from './calendar/save.js';
export { type Placed, type PlacedEdit, type Placement, placeOccurrence } from './calendar/place.js';
export { type BusyTimesFailure, type BusyTimesStatus } from './calendar/busy-calendar.js';
export { type BusyPeriod, freeSpans, type PersonBusy, takesTime, type WallSpan } from './calendar/free-busy.js';
export { mailAddress, OPTIONAL, readableAddress, readPerson, REQUIRED, sameAddress, UNANSWERED, writePerson, type CalendarUser, type DraftPerson } from './calendar/people.js';
export { autoSchedules, notifiedOf, notifiedWith, type Notified } from './calendar/scheduling.js';
export { zoneDefinition } from './calendar/definition.js';

// Import and export (R-DATA-40 to R-DATA-47, R-DATA-50 to R-DATA-52).
export { decodeFile, type DecodedFile } from './io/decode.js';
export {
  DEFAULT_IMPORT_LIMITS,
  ImportError,
  type ImportedTime,
  type ImportFile,
  type ImportItem,
  type ImportLimits,
  type ImportOptions,
  type SkippedItem,
  type SkipReason,
} from './io/item.js';
export { kindOfFile, readImportFile, type ReadFile } from './io/read.js';
export { chosenItems, countPlan, importSteps, planImport, type Duplicate, type DuplicatePolicy, type ImportChoices, type ImportPlan, type ImportStep, type PlanCounts } from './io/plan.js';
export { writeImport, type ImportFailure, type ImportProgress, type ImportReport } from './io/write.js';
export { contentKey } from './io/compare.js';
export { fetchedPart, fetchRest, fileReader } from './session/later.js';
export { fileNameOf } from './io/file-name.js';
export { exportCalendar, exportContacts, exportInvitation, type ExportedFile, type ExportOptions } from './io/export.js';

// Session and coordination between tabs (R-ARCH-3, R-ARCH-5, R-ARCH-8).
export {
  isSelectable,
  isShown,
  PROGRESS_INTERVAL_MS,
  REMINDER_REACH_MS,
  Session,
  SHOWN_COLLECTIONS,
  type ChangeStart,
  type ContactEditing,
  type ContactRecord,
  type EditRefusal,
  type EditStart,
  type EventChange,
  type EventChangeStart,
  type EventRecord,
  type Created,
  type UndoableChange,
  type WithChange,
  type Diagnostic,
  type CredentialStore,
  type KeptCredentials,
  type MembershipOutcome,
  type MergeOutcome,
  type CollectionDeletion,
  type Reauthentication,
  type SessionListener,
  type SessionOptions,
  type SignInCredentials,
  type SessionState,
  type SignedIn,
  type SignInOptions,
  type SyncStatus,
} from './session/session.js';
export { WRITES_AT_ONCE, type LeftAlone, type LeftReason, type SeveralOptions, type SeveralProgress, type SeveralReport } from './session/several.js';
export { PREFERENCE_PROPERTIES, PREFERENCES_NAMESPACE } from './session/preference-server.js';
export {
  APPLICATION_PREFERENCES,
  changedTexts,
  DEFAULT_APPLICATION_PREFERENCES,
  DEFAULT_PREFERENCES,
  preferenceTexts,
  readApplicationPreferences,
  readPreferenceTexts,
  SETTING_NAMES,
  settleTexts,
  type ApplicationPreferences,
  type Preferences,
  type PreferenceTexts,
  type SettingName,
} from './session/preferences.js';
export { readTabMessage, singleTab, webTabs, type TabCoordinator, type TabMessage } from './session/tabs.js';
