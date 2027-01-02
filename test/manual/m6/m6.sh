#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The M6 manual acceptance (docs/development/acceptance/m6.md, section 5), on the stack
# that ../m4/m4.sh builds and runs, with the account alice; it needs Docker
# and nothing else.
#
#   m6.sh up [ADDRESS...]  build and start the stack, as "m4.sh up" does;
#                          again after "git pull", without addresses to keep
#                          those of the last time
#   m6.sh status           say what runs, at which addresses it answers, and
#                          who last asked Radicale for something
#   m6.sh seed             create the calendar "M6 events" as it starts
#   m6.sh edit STEP...     make NymphMist's edits of N1, N2, N3 or N4, and
#                          check each
#   m6.sh check STEP...    check the server after each STEP: N1 to N4, and A
#                          or T, the edits made on Android or in Thunderbird
#   m6.sh steps [STEP...]  what to do and what to look for at each step, with
#                          the dates of this review; "edit" ends with it
#   m6.sh show [WEEKS]     what NymphMist lists from the first week of the
#                          review on, two weeks by default
#   m6.sh dump             save the stored events in a new folder here
#   m6.sh down             stop the stack and delete everything it made
#
# The password of alice comes from M4_PASSWORD, or is asked for.

set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
stack=$here/../m4/m4.sh
# The messages name it as it was typed, so that what they say can be typed too.
export M4_PROGRAM=$0

die() {
	echo "m6.sh: $*" >&2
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

check() {
	local status=0
	tool m6/m6.ts check "$1" || status=$?
	if [ "$status" -lt 2 ]; then tool m6/nymphmist.ts read "$1" || status=$?; fi
	return "$status"
}

usage='usage: m6.sh up [ADDRESS...] | status | seed | edit STEP... | check STEP... | steps [STEP...] | show [WEEKS] | dump | down'
command=${1:-}
[ $# -gt 0 ] && shift
case $command in
up | down | status) exec "$stack" "$command" "$@" ;;
seed)
	password
	tool m6/m6.ts seed
	;;
edit)
	[ $# -gt 0 ] || die "$usage"
	password
	# Stops at the first failure: each step starts from the previous one's result.
	for step in "$@"; do
		echo
		tool m6/nymphmist.ts edit "${step^^}"
		check "${step^^}"
	done
	# After NymphMist's edits, the turn of the phone.
	case " ${*^^} " in *' N3 '*) set -- "$@" A ;; esac
	# ../guide.sh says by itself what comes next.
	[ -z "${M4_GUIDED:-}" ] || exit 0
	tool m6/m6.ts steps "${@^^}"
	;;
check)
	[ $# -gt 0 ] || die "$usage"
	password
	failed=0
	for step in "$@"; do
		echo
		check "${step^^}" || failed=$?
	done
	exit "$failed"
	;;
steps)
	password
	tool m6/m6.ts steps "${@^^}"
	;;
show)
	password
	tool m6/nymphmist.ts show "$@"
	;;
dump)
	password
	folder=$PWD/m6-dump-$(date +%Y%m%d-%H%M%S)
	mkdir "$folder"
	tool --volume "$folder:/out" m6/m6.ts dump /out
	echo "The stored events are in $folder, one folder per calendar."
	;;
*) die "$usage" ;;
esac
