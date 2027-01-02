# 0012 - AGPL-3.0-or-later, attribution of borrowed code

- Status: Accepted
- Date: 2026-12-14

## Context

The repository carries the AGPL version 3 text. Whether the project is "version 3 only" or "version 3 or later" is stated by the notices, not by the licence text. Code we may borrow: InfCloud ("version 3 of the License, or (at your option) any later version"), Nextcloud's cdav-library and calendar-js (AGPL-3.0-or-later). Dependencies: ical.js (MPL-2.0), Lit (BSD-3-Clause), possibly a calendar view (MIT).

## Proposal

- Licence NymphMist as **AGPL-3.0-or-later**, the same terms as the code it may borrow, which keeps future AGPL versions available to users.
- The alternative, **AGPL-3.0-only**, is also compatible (or-later code may be used under version 3), and withholds from the Free Software Foundation the ability to relicense through a future version.
- Every source file carries `SPDX-License-Identifier: AGPL-3.0-or-later` and a copyright line.
- Borrowed code keeps its original copyright notices; the borrowing is recorded in `AUTHORS` with the source project, file and commit.
- The running application links to the source of the deployed version (R-SIGN-21), satisfying section 13.

## Decision

AGPL-3.0-or-later, decided by the owner on 2026-12-14. Source files carry `SPDX-License-Identifier: AGPL-3.0-or-later`.
