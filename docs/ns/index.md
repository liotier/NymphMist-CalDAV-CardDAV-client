# NymphMist properties

This page documents the XML namespace

    https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/ns/

in which [NymphMist](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client), a CalDAV and CardDAV web client, keeps the preferences of its users on their own server. The address is an identifier: neither the application nor a server ever fetches it.

Each setting is a dead property ([RFC 4918 section 4](https://www.rfc-editor.org/rfc/rfc4918#section-4)) of the user's principal, whose value is plain text without markup. A setting at its default has no property. A program that finds a value it does not understand uses the default and leaves the property as it is.

| Property | Value | Default |
|---|---|---|
| `calendar-view` | `month`, `weeks`, `week`, `day` or `agenda` | by the width of the screen |
| `calendar-weeks` | Weeks shown in the view of several weeks, `2` to `8` | `4` |
| `time-zone` | Name of the zone in which times are shown, from the [IANA database](https://www.iana.org/time-zones) | that of the browser |
| `first-day` | First day of the week, `1` (Monday) to `7` (Sunday) | by region |
| `weekend` | Days of the weekend, numbered likewise and separated by a space; `none` | by region |
| `business-hours` | First and last hours of the working day, `8-18`; from `0` to `24`, the first before the last | `8-18` |
| `background-calendars` | The calendars in the background, as relative references separated by a space | none |
| `birthdays` | `true` or `false`: the birthdays of the contacts are shown in the calendar | `false` |
| `clock` | `h12` or `h23` | by region |
| `contact-name-order` | `formatted` (as the contact writes it), `given-first` or `family-first` | `formatted` |
| `contact-sort-by` | `family`, `given` or `display` | `family` |
| `contacts-by-company` | `true` or `false` | `false` |
| `language` | Language of the interface, a [BCP 47](https://www.rfc-editor.org/info/bcp47) tag such as `fr` | that of the browser |
| `refresh-interval` | Minutes between two refreshes, `1` to `1440`; `0` to refresh only on request | `2` |
| `reminders` | Where the reminders of events are shown: `page`, `system` (in the page and as notifications of the system) or `none` | `page` |
| `own-address` | The user's own e-mail address, `alice@example.org` or `Alice <alice@example.org>`: whom invitations name as their organiser, where the server does not know it | none |
| `shown-collections` | The calendars and address books shown, as relative references separated by a space; `none` | all of them |
| `subscriptions` | The published calendars to which the user subscribed, where the server has no collections for them: see below | none |

The references of `shown-collections` and `background-calendars` are relative ([RFC 3986 section 4.2](https://www.rfc-editor.org/rfc/rfc3986#section-4.2)) to the URL of the principal, ending with a slash: `work/` for a calendar beside it, `../../calendars/alice/work/` for one elsewhere on the server. They hold whatever the address and the path under which a proxy presents the server. A collection on another server, which NymphMist does not make today, would be a full URL.

`subscriptions` is a [JSON](https://www.rfc-editor.org/rfc/rfc8259) array with an object for each published calendar: `id`, up to 64 letters, digits, `-` and `_`, drawn once and never changed; `source`, its address, which may use `https:` or `http:`; `name`; and `color`, `#rrggbb`, which may be missing. In the other settings, a subscription is known by the reference `nymphmist-subscriptions/<id>/`, relative to the principal like the others; nothing is there on the server. Where the server advertises `calendarserver-subscribed` in its `DAV` header, subscriptions are not here: they are collections of the resource type `subscribed` of Calendar Server, as other clients make them.

An example, as a request:

```xml
<?xml version="1.0" encoding="utf-8"?>
<d:propertyupdate xmlns:d="DAV:" xmlns:n="https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/ns/">
  <d:set><d:prop>
    <n:calendar-view>week</n:calendar-view>
    <n:shown-collections>contacts/ work/</n:shown-collections>
  </d:prop></d:set>
  <d:remove><d:prop><n:time-zone/></d:prop></d:remove>
</d:propertyupdate>
```
