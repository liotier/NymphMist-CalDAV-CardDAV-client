#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# What the browser of a phone does with a finger on the calendar
# (docs/development/acceptance/m6.md, 5.5), on the stack that ../m4/m4.sh builds and
# runs. ../guide.sh calls it when a step asks for it.
#
#   finger.sh watch [N]    wait for N touches, three by default, on the
#                          calendar of https://ADDRESS:8444/, in whose page
#                          stands a witness (witness.ts) for as long as this
#                          runs, and print what it saw
#
# The password of alice, which every command of the stack asks for, comes
# from M4_PASSWORD, or is asked for; this one makes no use of it.

set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# What the stack advises, this script does not do: ../m6/m6.sh does.
M4_PROGRAM=$(realpath --relative-to=. "$here/../m6/m6.sh")
export M4_PROGRAM

case ${1:-} in
watch) "$here/../m4/m4.sh" tool finger/witness.ts "${2:-3}" ;;
*)
	echo 'usage: finger.sh watch [N]' >&2
	exit 2
	;;
esac
