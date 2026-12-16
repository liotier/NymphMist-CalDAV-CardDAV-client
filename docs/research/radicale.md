# Radicale notes

Radicale is the reference server for development and for the reference deployment. Sources: [documentation](https://radicale.org/v3.html) and [changelog](https://github.com/Kozea/Radicale/blob/master/CHANGELOG.md), read on 2026-12-14; the highest released version seen was 3.9.3. Items marked "verified" were checked in M0b against Radicale 3.9.3 behind the reference nginx configuration, by `test/integration/radicale.integration.test.ts` and `test/integration/proxy.integration.test.ts`, which keep checking them.

| Capability | Status | Since |
|---|---|---|
| `/.well-known/caldav` and `/.well-known/carddav` | Redirect to the base prefix; the reference configuration answers them itself | 3.1.3 |
| Sub-path behind a reverse proxy | `X-Script-Name` header; `[server] script_name` option. Verified: with `X-Script-Name: /dav`, every href starts with `/dav/`, and a value sent by the client is overwritten by nginx. Since 3.5.0, any `X-Forwarded-*` header makes Radicale remove the prefix from the path itself, as a string prefix: behind a proxy that already removed it, user names beginning with "dav" fail with 500 (verified with 3.9.3 in M4b; specification 8.2) | header long-standing; option and removal 3.5.0 |
| Custom response headers (CORS) | `[headers]` configuration section | - |
| OPTIONS answered without authentication | Verified: 200, with the `DAV` header (`1, 2, 3, calendar-access, addressbook, extended-mkcol, calendarserver-subscribed`) and the `Allow` header, as CORS preflights require (8.3) | - |
| 401 responses | `WWW-Authenticate: Basic realm=...`, which the reference configuration removes (R-SEC-30) | - |
| Synchronisation | sync tokens; `getctag` derived from the sync token. Verified: `sync-collection` in `supported-report-set`, `sync-token` and `getctag` on calendars and address books | 2.1.0; 3.9.2 |
| Dead properties | Stored per collection (`.Radicale.props`). Verified on the principal collection: a property in the NymphMist namespace is stored by PROPPATCH and returned intact, its text containing `<`, `&` and quotes | - |
| Collection creation | Verified: MKCALENDAR with `supported-calendar-component-set`, and extended MKCOL (RFC 5689) for address books. Verified in M4c: an extended MKCOL with InfCloud's `addressbook-color` creates the address book with its colour; PROPPATCH renames, recolours and removes the colour; DELETE removes an address book with its contacts, and answers 404 when it is gone | - |
| Component set | Verified: kept as given at creation and returned by PROPFIND, but **not enforced**: an event PUT into a task-only calendar is accepted (201) | - |
| MOVE | Items: yes. Collections: yes, treated as a delete for permission purposes (`permit_delete_collection`). Verified for items in M4c: `Overwrite` defaults to "F"; a UID the target holds is refused with 409 and `CR:no-uid-conflict`; `If-Match` is not checked, so a version changed meanwhile is moved; an absolute `Destination` is compared, host and port, with the server's own address (from `X-Forwarded-Host`, else `Host` and the port Radicale listens on), and refused with 502 when they differ, while an absolute path is not compared | collections 3.9.3 |
| COPY | Verified absent: not in the `Allow` header | - |
| Stored objects | Verified in M1: re-serialised on PUT (properties sorted after `UID`, parameters reordered: `TEL;VALUE=uri;TYPE=cell` is stored as `TEL;TYPE=cell;VALUE=uri`), yet PUT returns a strong ETag, that of the rewritten object. [RFC 6352 section 6.3.2.3](https://www.rfc-editor.org/rfc/rfc6352#section-6.3.2.3) (and [RFC 4791 section 5.3.4](https://www.rfc-editor.org/rfc/rfc4791#section-5.3.4) for calendars) forbids a strong ETag when the stored data differs from what was sent, so R-PROTO-32 does not rely on it: the object is fetched again after every `PUT` | 3.9.3 |
| vCard 4.0 URI values | Verified in M4c: a `data:` URI is stored with its `;` and `,` escaped, `PHOTO:data:image/jpeg\;base64\,/9j/...`. The ABNF of RFC 6350 has no escaping in URI values, but its section 3.4 requires a comma to be escaped in every value, as [erratum 3845](https://www.rfc-editor.org/errata/eid3845) says of its own PHOTO example; NymphMist removes backslash escapes from every URI value it reads, so the photo reads back the same and is not counted as changed (R-DATA-14) | 3.9.3 |
| Free/busy | `free-busy-query` REPORT; dedicated permission `f`; `?view=freebusy` | 3.2.3; 3.8.2; 3.9.1 |
| Webcal subscriptions | Stored; created from clients (`CS:subscribed`) - server-side refresh not found | 3.2.0; 3.9.3 |
| Sharing | By map or token, with management API and web interface; by group or realm | 3.7.0; 3.8.0 |
| Delegation (`calendar-proxy`) | Not found | - |
| Scheduling | E-mail hook; opt-in iTIP to that hook; "not a complete CalDAV scheduling implementation" - no RFC 6638 inbox/outbox | 3.5.5; 3.9.1 |
| Authentication | none, denyall (default), htpasswd, remote_user, http_x_remote_user, http_remote_user, ldap, imap, oauth2, pam, dovecot | various |
| Content-Security-Policy on its own web interface | strict on new configurations | 3.7.0 |

Consequences for NymphMist: attendees are informational on Radicale (R-DATA-29); delegated calendars cannot be tested on it; preferences can be stored on the principal (R-PROTO-50), the hidden-collection fallback remaining for other servers; since the server does not enforce the component set, the client must: calendars without VEVENT are never offered as event targets (3.3, step 5 of discovery); cross-origin deployments can rely on unauthenticated preflights.
