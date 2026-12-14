# Radicale notes

Radicale is the reference server for development and for the reference deployment. Sources: [documentation](https://radicale.org/v3.html) and [changelog](https://github.com/Kozea/Radicale/blob/master/CHANGELOG.md), read on 2026-12-14; the highest released version seen was 3.9.3. Some items were read through a summary of long pages and are marked "to verify"; M0b checks them against a running server.

| Capability | Status | Since |
|---|---|---|
| `/.well-known/caldav` and `/.well-known/carddav` | Redirect to the base prefix | 3.1.3 |
| Sub-path behind a reverse proxy | `X-Script-Name` header; `[server] script_name` option | header long-standing; option 3.5.0 |
| Custom response headers (CORS) | `[headers]` configuration section | - |
| OPTIONS answered without authentication | Not documented - to verify | - |
| Synchronisation | sync tokens; `getctag` derived from the sync token | 2.1.0; 3.9.2 |
| Dead properties | Stored per collection (`.Radicale.props`); on the principal collection - to verify | - |
| MOVE | Items: yes. Collections: yes, treated as a delete for permission purposes (`permit_delete_collection`) | collections 3.9.3 |
| COPY | Not found | - |
| Free/busy | `free-busy-query` REPORT; dedicated permission `f`; `?view=freebusy` | 3.2.3; 3.8.2; 3.9.1 |
| Webcal subscriptions | Stored; created from clients (`CS:subscribed`) - server-side refresh not found | 3.2.0; 3.9.3 |
| Sharing | By map or token, with management API and web interface; by group or realm | 3.7.0; 3.8.0 |
| Delegation (`calendar-proxy`) | Not found | - |
| Scheduling | E-mail hook; opt-in iTIP to that hook; "not a complete CalDAV scheduling implementation" - no RFC 6638 inbox/outbox | 3.5.5; 3.9.1 |
| Authentication | none, denyall (default), htpasswd, remote_user, http_x_remote_user, http_remote_user, ldap, imap, oauth2, pam, dovecot | various |
| Content-Security-Policy on its own web interface | strict on new configurations | 3.7.0 |

Consequences for NymphMist: attendees are informational on Radicale (R-DATA-29); delegated calendars cannot be tested on it; preferences on the principal must be verified in M0b, with the hidden-collection fallback ready (R-PROTO-50).
