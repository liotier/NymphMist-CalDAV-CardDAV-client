#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# What DAVx5, Thunderbird and CardBook make of what NymphMist writes
# (docs/development/acceptance/m10.md, m12.md and m13.md), on the stack that ../m4/m4.sh builds and
# runs, with the account alice. ../guide.sh calls it when its turn comes.
#
#   clients.sh seed           create the address book and the calendar "Other
#                             programs", and let NymphMist write in them: four
#                             birthdays without a year, two events with guests,
#                             who have cards; again, it starts them anew
#   clients.sh check STEP...  what the server holds after a step:
#                             B1, B2 birthdays, on the phone and in CardBook;
#                             I1, I2 the place of an event with guests, in
#                             Thunderbird and on the phone; I3, I4 the answer
#                             to an invitation, on the phone and in
#                             Thunderbird; M1 two contacts merged
#   clients.sh show           the cards and events as they are stored
#
# The password of alice comes from M4_PASSWORD, or is asked for.

set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
stack=$here/../m4/m4.sh
# What the stack advises, this script does not do: ../m6/m6.sh does.
M4_PROGRAM=$(realpath --relative-to=. "$here/../m6/m6.sh")
export M4_PROGRAM

die() {
	echo "clients.sh: $*" >&2
	exit 2
}

tool() {
	"$stack" tool --env "M4_PROGRAM=$0" "$@"
}

# Asked for only once the stack is known to be the right one.
password() {
	"$stack" ready
	if [ -z "${M4_PASSWORD:-}" ]; then
		read -rsp 'Password of alice: ' M4_PASSWORD </dev/tty
		echo >&2
		[ -n "$M4_PASSWORD" ] || die 'the password is empty.'
	fi
	export M4_PASSWORD
}

usage='usage: clients.sh seed | check STEP... | show'
command=${1:-}
[ $# -gt 0 ] && shift
case $command in
seed)
	password
	tool clients/clients.ts seed
	tool clients/nymphmist.ts
	tool clients/clients.ts seeded
	;;
check)
	[ $# -gt 0 ] || die "$usage"
	password
	failed=0
	for step in "$@"; do tool clients/clients.ts check "${step^^}" || failed=$?; done
	exit "$failed"
	;;
show)
	password
	tool clients/clients.ts show
	;;
*) die "$usage" ;;
esac
