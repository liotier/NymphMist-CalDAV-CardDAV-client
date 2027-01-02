# Baïkal notes

Baïkal, built on SabreDAV, is the second server of the test matrix (9.3). Facts below were verified in M0b, in CI, against Baïkal 0.13.0 (release archive pinned by SHA-256 in `test/servers/baikal/release.json`) on PHP 8.3.6, Ubuntu 24.04, behind the reference nginx configuration; `test/integration/proxy.integration.test.ts` keeps checking them. Baïkal is not installed in every development environment: its tests are skipped locally when it is absent and mandatory in CI.

| Capability | Status |
|---|---|
| Installation without the web installer | Works: `config/baikal.yaml`, a SQLite database created from Baïkal's own schema (`Core/Resources/Db/SQLite/db.sql`), rows in `users` (Basic authentication compares `md5(user:realm:password)`) and `principals` - see `test/servers/baikal/init.php` |
| Mount point | No `X-Script-Name`: `base_uri: /dav/` in `baikal.yaml` puts the DAV endpoint at `/dav/dav.php/`; nginx passes the path unchanged |
| Hrefs | Principal `/dav/dav.php/principals/<user>/`, calendar home `/dav/dav.php/calendars/<user>/`, address-book home `/dav/dav.php/addressbooks/<user>/`, all returned under the public path |
| Collection creation | MKCALENDAR with `supported-calendar-component-set`, and extended MKCOL (RFC 5689) for address books. Verified in M4c (`test/integration/collections.integration.test.ts`): an extended MKCOL that also carries InfCloud's `addressbook-color` is refused with 400 and creates nothing; the same property is stored by PROPPATCH once the address book exists, and removed by a PROPPATCH `remove`; DELETE removes an address book with its contacts |
| Validation on PUT | Verified in M4d (`test/integration/corpus-edit.integration.test.ts`): a vCard 4.0 whose `BDAY` is no date is refused with 415 Unsupported Media Type, where Radicale stores it |
| 401 responses | `WWW-Authenticate: Basic ...`, removed by the proxy (R-SEC-30) |
| Another account's collection | PROPFIND answered 207 with every property under a 403 propstat, where Radicale answers 403; the resource itself is refused. Handled per propstat (R-PROTO-4) |
| MOVE of a contact (M4c, `test/integration/move.integration.test.ts`) | Takes `Destination` as an absolute path; checks `If-Match` on the source (412 when it changed meanwhile); `Overwrite: F` refuses a taken name with 412; a UID the target address book already holds is accepted, so that the target then holds two contacts with that UID (Radicale refuses with 409) |

Not verified yet, for M1 and later: OPTIONS without authentication, dead properties on the principal (R-PROTO-50), sync-token behaviour, component-set enforcement on PUT.

The test matrix runs Baïkal on PHP's built-in server, which is not meant for production; a real deployment uses PHP-FPM.
