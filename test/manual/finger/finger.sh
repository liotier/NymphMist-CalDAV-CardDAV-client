#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# What the browser of a phone does with a finger on the calendar
# (docs/acceptance/for-the-owner.md), on the stack that ../m4/m4.sh builds
# and runs. ../guide.sh calls it when its turn comes.
#
#   finger.sh watch [N]    wait for N touches, three by default, on the
#                          calendar of https://ADDRESS:8445/, which is the
#                          NymphMist of https://ADDRESS:8444/ with a witness
#                          in its page (witness.ts), and print what it saw
#
# The password of alice, which every command of the stack asks for, comes
# from M4_PASSWORD, or is asked for; this one makes no use of it.

set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
export M4_PROGRAM=$0

case ${1:-} in
watch) "$here/../m4/m4.sh" tool finger/witness.ts "${2:-3}" ;;
*)
	echo 'usage: finger.sh watch [N]' >&2
	exit 2
	;;
esac
