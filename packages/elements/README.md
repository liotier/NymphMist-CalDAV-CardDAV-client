# NymphMist elements

The calendar and the contacts of [NymphMist](../../README.md) as custom elements, for applications that have their own pages: a mail client, a portal, a tool for one team. They read and write a CalDAV and CardDAV server through the [headless core](../core). The application of NymphMist is itself a thin host around them ([ADR 0002](../../docs/development/decisions/0002-headless-core-and-web-components.md)); a smaller one, a mail client in one page, is in [`packages/elements/example`](example).

They are not published yet, and their interfaces may still change. What this page says is checked against the code by a test (`test/documentation.test.ts`).

The licence is AGPL-3.0-or-later. A host that serves them offers the source to its users ([section 13](https://www.gnu.org/licenses/agpl-3.0.html#section13)), for which `nm-source-link` exists, and has a licence that can be combined with this one, as [GPL-3.0 can](https://www.gnu.org/licenses/gpl-3.0.html#section13).

## A first page

```ts
import { indexedDbCacheProvider, Session } from '@nymphmist/core';
import { domXmlParser } from '@nymphmist/elements';
import { defineElements } from '@nymphmist/elements/define.js';

defineElements();

const session = new Session({
  base: new URL('/dav/', location.href),
  fetch: (input, init) => fetch(input, init),
  xml: domXmlParser,
  cache: indexedDbCacheProvider(indexedDB),
});
await session.signIn({ username, password });

const calendar = document.createElement('nm-calendar');
calendar.session = session;
document.body.append(calendar);
```

Elements need no framework. Properties are JavaScript properties; those that are text have an attribute too.

## The session

One `Session` serves every element of the page; it holds the only state there is. Everything that belongs to a browser is given to it, so that a host can replace it.

| Option | |
|---|---|
| `base` | The address of the DAV server. Of another origin than the page, it must [allow it](../../docs/development/spec/07-sign-in-and-discovery.md) (CORS). In its place, `servers` lets the user name one of those allowed |
| `fetch` | Sends every request. A host adds its own authentication here |
| `xml` | `domXmlParser`, in a page |
| `cache` | Where what was read is kept: `indexedDbCacheProvider(indexedDB)`; in memory otherwise |
| `tabs` | `webTabs(navigator.locks, new BroadcastChannel(name))` lets the tabs of a user share one refresh |
| `credentialStore` | Keeps the password between two loads of the page. Without it, nothing is kept |
| `onDiagnostic` | Is told of what goes wrong where nobody waits for an answer: a cache that no longer writes, a listener that throws. `console.warn` will do; the password is never in it |

**Signing in.** Three ways:

- `nm-sign-in` asks for the user name and the password, and explains a failure;
- a form of the host, then `session.signIn({ username, password })`;
- nothing at all, where the host knows its user already: `session.signIn({ username })`. No password is sent or kept; the `fetch` of the host, or its server behind `base`, says who the user is. The name only names the cache.

**After a 401**, the session stays signed in, what was read stays on the screen, and `session.state.reauthentication` is there. A host that has a password to ask shows `nm-sign-in` with `reauthenticate`; one that authenticates by itself does it again, then calls `session.reauthenticate()`. A server that passes requests on should hide the header `WWW-Authenticate`, for which browsers open a dialog of their own.

**Its state** is `session.state`; `session.subscribe(listener)` calls at each change, and returns what stops it. The host decides when to refresh (`session.refresh()`): on a timer, when the page is shown again.

**The preferences** of the user, the calendars shown among them, are kept on the server where it allows it (R-PROTO-50), hence shared with NymphMist itself.

## Elements

Properties that many have in common:

| Property | Attribute | |
|---|---|---|
| `session` | | The `Session`. Required |
| `messages` | | The words: `await loadMessages(chooseLanguage(navigator.languages))`, or `new Messages(locale, catalogue)` for a catalogue of the host. English otherwise. The host gives its page the language and the direction of the words: `lang`, and `dir` from `directionOf(language)`, `rtl` for Persian |
| `locale` | `locale` | The region that decides how dates and times are written, as a BCP 47 tag; the browser's otherwise |
| `timeZone` | `time-zone` | The time zone of the display, as an IANA name; the browser's otherwise. The user's own choice, in the preferences, comes first |
| `hourCycle` | `hour-cycle` | `h12` or `h23`; that of the locale otherwise |
| `shortcuts` | `shortcuts` | The host has the keys of the commands ([below](#keyboard-shortcuts)): the buttons name theirs |

What names no locale, time zone or hour cycle counts as absent.

### `nm-calendar`

Everything about events: views by month, weeks, week, day and as an agenda, a small month, the search, the event chosen, its creation, its edition and its deletion.

- Properties: `session`, `messages`, `locale`, `timeZone`, `shortcuts`; `day`, the day shown (`Temporal.PlainDate`), today otherwise; `mapLinks`, as for the contacts, for the card of somebody in an event; `withContacts` (attribute `with-contacts`), for a host that shows the contacts too (below).
- Events: `nm-day-change`, `nm-contact-request`, `nm-open-url`, `nm-compose-mail`.
- Slots: `toolbar`, at the end of the toolbar; `side`, under the small month; `first`, beside the words that say that the account has no calendar yet, for a button that makes one.
- Parts: `toolbar`, `view`, `editor`.
- Styles: `--nm-calendar-size`.
- Methods: `requestLeave()`; `showEvent(occurrence)` goes to an event and opens it; `searchFor(text)` searches; `newEvent(people)` opens the editor of a new event with people invited, each with an address and maybe a name; `command(name)` does what a button does ([below](#keyboard-shortcuts)).

### `nm-contacts`

Everything about contacts: the search, the groups, the list, the contact chosen, its creation, its edition and its deletion, the merge of those that are the same person, and what is done with several at once.

- Properties: `session`, `messages`, `locale`, `shortcuts`; `mapLinks`, the addresses of the maps to which postal addresses and coordinates link: none otherwise; `contact`, the key of the one shown at first; `timeZone` and `withCalendar` (attribute `with-calendar`), for a host that shows the calendar too (below).
- Events: `nm-contact-change`, `nm-event-request`, `nm-open-url`, `nm-compose-mail`.
- Slots: `first`, under the words that say that the account has no address book yet, for a button that makes one.
- Parts: `toolbar`.
- Methods: `requestLeave()`; `showContact(id)` shows a contact; `newContact(person)` opens the form of a new one, filled with a name and an e-mail address; `command(name)` does what a button does ([below](#keyboard-shortcuts)).

### `nm-collection-list`

The calendars and the address books: which are shown, their names and colours.

- Properties: `session`, `messages`, `locale`, `timeZone`; `first`, `calendar` or `addressbook`, what is listed first.
- Events: `nm-import-request`, `nm-availability-request`: the host shows the dialog.
- Methods: `create(kind)` asks for the name and the colour of a new calendar or address book, for a host that offers it in another place too.
- Parts: `swatch`.

### `nm-contact-list`

The list alone, for a host that shows contacts its own way.

- Properties: `session`, `messages`; `search`, the words to look for; `group`, the key of a group; `selected`, the key of the contact chosen; `several` (Boolean): the user may choose more than one; `chosen`, the set of their keys then, absent while one is chosen at a time.
- Events: `nm-contact-select`, `nm-contact-open`, `nm-contacts-choose`.
- Methods: `chooseAll()` chooses all those listed, or none when they all are, where the user may choose several; `step(by)` goes to the next contact (1) or to the one before (-1).
- Slots: `actions`, beside the number of contacts, for what the host does with the list; `first`, under the words that say that the account has no address book yet, for a button that makes one.
- Parts: `list`, `swatch`.
- Styles: `--nm-contact-row-height`.

### `nm-contact-view`

One contact, read-only.

- Properties: `session`, `messages`, `locale`, `mapLinks`; `contact`, its key; or `preview`, a contact that is not on the server, with the names of its groups; `timeZone` and `withCalendar` (attribute `with-calendar`), which adds the events of the contact.
- Events: `nm-event-request`, `nm-open-url`, `nm-compose-mail`.
- Parts: `photo`, `swatch`.
- Methods: `focusName()`.

### `nm-contact-editor`

The form of a contact. It comes later (below).

- Properties: `session`, `messages`, `locale`; `contact`, the key of the one to edit, or `collection`, that of the address book in which to create one; `person`, the name and the e-mail address that the host knows of a new one.
- Events: `nm-contact-saved`, `nm-contact-closed`.
- Methods: `requestLeave()`; `cancel()`, which presses "Cancel".

### `nm-duplicates`

The contacts that may be the same person, a pair at a time, and their merge. It comes later (below).

- Properties: `session`, `messages`, `locale`, `mapLinks`.
- Events: `nm-open-url`, `nm-compose-mail`.
- Methods: `requestLeave()`, `focusHeading()`.

### `nm-event-view`

One occurrence of an event, read-only.

- Properties: `session`, `messages`, `locale`, `hourCycle`, `timeZone`; `occurrence`, as `session.events` gives it; `withCards` (attribute `with-cards`), which makes a button of whoever has a card; `withContacts` (attribute `with-contacts`), which offers to make a contact of whoever has none.
- Events: `nm-card-request`, `nm-contact-request`, `nm-open-url`, `nm-compose-mail`.
- Parts: `swatch`.

### `nm-event-editor`

The form of an event. It comes later (below).

- Properties: `session`, `messages`, `locale`, `hourCycle`, `timeZone`; `firstDay` (attribute `first-day`), the first day of the week from 1, Monday, to 7; `task`, what to create or to edit (`EventTask`).
- Events: `nm-event-saved`, `nm-event-closed`.
- Methods: `requestLeave()`; `cancel()`, which presses "Cancel".

### `nm-reminders`

The alarms that have rung, until the user dismisses them.

- Properties: `session`, `messages`, `locale`, `timeZone`.
- Events: `nm-reminder-open`, `nm-reminders-done`.

### `nm-sync-status`

The button that refreshes, and what is wrong when the server does not answer.

- Properties: `session`, `messages`, `locale`, `timeZone`, `shortcuts`.
- Parts: `refresh`, `news`.
- Methods: `command(name)`, for the refresh alone ([below](#keyboard-shortcuts)).

### `nm-sign-in`

- Properties: `session`, `messages`; `reauthenticate` (attribute), to ask a user who is signed in for the password again.
- Events: `nm-signed-in`.
- Parts: `form`.

### `nm-preferences`

The preferences of the application, in a dialog. It comes later (below).

- Properties: `session`, `messages`; `defaultLanguage`, that of the host for whoever chose none.
- Methods: `show()`.

### `nm-shortcuts`

The list of the keyboard shortcuts of the application, in a dialog. It is for a host that has them as `SHORTCUTS` says, and it comes later (below).

- Properties: `session`, `messages`.
- Methods: `show()`.

### `nm-import-dialog`

The import of a file `.ics` or `.vcf`. It comes later (below), and stays in the page while an import goes on.

- Properties: `session`, `messages`, `locale`, `timeZone`; `reader`, to read files in a Web Worker; on the page otherwise.
- Methods: `show(file)`; a file that the host got otherwise, such as one dropped on its page, is read at once.

### `nm-availability`

The free times of the user as text to copy, in a dialog. It comes later (below).

- Properties: `session`, `messages`, `locale`, `timeZone`.
- Methods: `show()`.

### `nm-source-link`

The link to the source code that the licence asks for.

- Properties: `messages`; `sourceUrl` (attribute `source-url`), the address of the source of the version served; `version`, optional, shown after the text of the link.
- Parts: `link`.

**Later.** Six elements are in no first screen: the two editors, the import dialog, the free times, the duplicates and the preferences. Their code is fetched when it is needed. `defineElements()` leaves them out; those that need one ask for it. A host that wants them at hand, the network or not, calls `defineRest()` once its first screen is there; `defineLater(name)` registers a single one. The session fetches in the same way what it needs to import, to export and to merge contacts, and `defineRest()` has that too.

A host that shows the calendar or the contacts, and seldom both, can have these two come later as well: `defineFrame()`, from `@nymphmist/elements/define-frame.js`, takes the place of `defineElements()` and registers what is around them (signing in, the collections, the refresh, the reminders); `defineLater('nm-calendar')` or `defineLater('nm-contacts')` then brings either, with the elements that it is made of.

## Contacts and calendar together

`nm-calendar` shows the card of somebody in an event by itself. What leads from one element to the other is left to the host that has both: it sets `withContacts` on `nm-calendar` and `withCalendar` on `nm-contacts`, which then offer it, and answers what they ask.

```js
calendar.addEventListener('nm-contact-request', async ({ detail }) => {
  // Here the host brings the contacts in front.
  if ('contact' in detail) await contacts.showContact(detail.contact);
  else await contacts.newContact(detail.person);
});
contacts.addEventListener('nm-event-request', async ({ detail }) => {
  // And here the calendar.
  if ('occurrence' in detail) await calendar.showEvent(detail.occurrence);
  else if ('search' in detail) await calendar.searchFor(detail.search);
  else await calendar.newEvent(detail.people);
});
```

A host that removes the one to show the other asks it first (`requestLeave()`, below), and gives `nm-contacts` back the `contact` of the last `nm-contact-change`.

## Events

They bubble and cross shadow roots, so that a host may listen on `document`; `nm-card-request` alone does not. None carries credentials (R-EMB-7).

| Event | Detail | When |
|---|---|---|
| `nm-compose-mail` | `{ addresses, subject?, body? }` | The user wants to write to someone. A host that writes messages calls `preventDefault()`; the link `mailto:` is followed otherwise |
| `nm-open-url` | `{ url }` | A link is about to be followed, in a new tab; `preventDefault()` keeps it from that |
| `nm-day-change` | `{ day }` | The user moved to another day |
| `nm-contact-select` | `{ id }` | A contact was chosen in the list, or none |
| `nm-contact-open` | `{ id, keyboard }` | The chosen contact was opened, by Enter or a click |
| `nm-contacts-choose` | `{ contacts }` | Other contacts are chosen, among several: a `Set` of keys; `undefined` once the user ends the choice |
| `nm-contact-saved` | `{ id, merged, stale, change }` | A contact was written; `session.undo(change)` takes it back |
| `nm-contact-closed` | | The form was left without saving |
| `nm-event-saved` | `EventSavedDetail` | An event was written; its `change` too can be taken back |
| `nm-event-closed` | | The form was left without saving |
| `nm-card-request` | `{ contact }` | The user wants to see the card of somebody in the event; `nm-calendar` shows it |
| `nm-contact-request` | `{ contact }` or `{ person }` | The user wants to see a contact among the others, by its key, or to make one of somebody, `{ name, email }` |
| `nm-contact-change` | `{ contact }` | `nm-contacts` shows another contact, or none |
| `nm-event-request` | `{ occurrence }`, `{ search }` or `{ people }` | The user wants to see an event, all those of an address, or to make one with people |
| `nm-reminder-open` | `ReminderOpenDetail` | The user wants to see the event of a reminder |
| `nm-reminders-done` | | The last reminder was dismissed, and had the focus: the host gives it to something |
| `nm-import-request` | | The user wants to import a file: the host calls `show()` on `nm-import-dialog` |
| `nm-availability-request` | | The user wants their free times as text: the host calls `show()` on `nm-availability` |
| `nm-signed-in` | | The user is signed in |

## Styles

Elements take the font of their host and its `color-scheme`, light, dark or both. The rest goes through custom properties, on an element or on any of its ancestors:

| Custom property | |
|---|---|
| `--nm-accent-color` | What is chosen, the main action |
| `--nm-on-accent-color` | Text on the accent colour. Give both, with a [contrast](https://www.w3.org/TR/WCAG22/#contrast-minimum) of 4.5 to 1 |
| `--nm-error-color` | What is wrong |
| `--nm-link-color` | Links; the accent colour otherwise |
| `--nm-radius` | The corners of buttons and fields, 0.375rem otherwise; those of cards and dialogs follow |
| `--nm-calendar-size` | The height of the views of `nm-calendar` when it is narrow; its own otherwise |
| `--nm-contact-row-height` | The height of a row of `nm-contact-list`, 3.25rem otherwise |

The other colours derive from these and from those of the system. Properties that start with `--_` are private, and change without notice. Sizes of text are fractions of the `font-size` of the page (`rem`).

Give `nm-calendar`, `nm-contacts` and `nm-contact-list` a height: their content scrolls within. They follow their own width, not that of the window: below 48rem, `nm-calendar` puts its small month behind a button; below 40rem, `nm-contacts` shows either the list or the contact.

## What the host must do

- **Ask before it removes** an element that has a form: `if (await calendar.requestLeave()) calendar.remove()`. The user is asked whether to lose what they typed. While a save is under way they are not: the answer comes at its end, and is `false` if it failed. Closing the page asks by itself.
- **Allow what they need** in its [content security policy](https://www.w3.org/TR/CSP3/): `script-src` and `style-src` need no `'unsafe-inline'`; `connect-src` the DAV server; `img-src data: blob:` for the photos of contacts; under `require-trusted-types-for 'script'`, `trusted-types lit-html nymphmist-xml`.
- **Run in a recent browser**: Firefox 153 or Chromium 144, or later ([ADR 0006](../../docs/development/decisions/0006-browser-support-policy.md)).

## Undo

`nm-calendar` and `nm-contacts` offer to take back the last change, beside the message that reports it, and by Ctrl+Z or Cmd+Z while the focus is in the element, outside its fields (R-UX-8). They leave the keys alone when there is nothing to take back.

## Keyboard shortcuts

The elements take no single key of the page that holds them (R-EMB-4, R-UX-16): in the application of NymphMist, the application listens. A host that wants such keys listens itself, and calls `command(name)` of `nm-calendar`, `nm-contacts` or `nm-sync-status`. It presses the button of that name and returns `true`, or returns `false` when that button is not there to be pressed: nothing that a button asks first is skipped. `SHORTCUTS` holds the names of the commands and the keys of NymphMist; with `shortcuts` set, the buttons name these keys in their tooltips and to assistive technologies. Such keys need a way to turn them off ([WCAG 2.2, 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html)), and must not act while the user types. `cancel`, on Escape, is the exception: it is no character, it is for the form in which the user is, and it asks before anything is lost. It is called only when no dialog, menu or unfolded list is there for Escape to close.

## Printing

`nm-calendar` prints its title and its view, or the event that is open; `nm-contacts` prints the contact shown. A page that prints more than one of them, or its own menus with them, says in its `@media print` what to leave out.

## What they never do

Elements neither read nor write the address of the page, its history or its storage, set no shortcut for the whole page, and send no request but to the DAV server (R-EMB-4, R-SEC-40).
