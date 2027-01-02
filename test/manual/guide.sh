#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Leads through the tests that only a person can make, one step at a time. It
# reads them from docs/development/acceptance/for-the-owner.md, makes the checks on the
# server by itself, and writes down the answers. It can be left at any moment,
# for a minute or for a week: run again, it takes up the first step that has
# no answer yet. After "git pull", it first brings the test bed up to date.
#
#   guide.sh           go on with the tests
#   guide.sh steps     the list of the steps, with those that are done
#   guide.sh answers   what was answered to these steps and what the checks
#                      said, to be sent
#   guide.sh again N   forget the answer to step N, to make that step again
#
# What the page is made of: "## " begins a part, whose text introduces its
# first step; "### 7. " begins a step; a command within a step is run by the
# guide, once what stands above it is done; a line that begins with "> " is a
# question, which wants an answer.

set -euo pipefail

# The scripts that it runs then leave the next step to it.
export M4_GUIDED=1

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=$(cd "$here/../.." && pwd)
page=${GUIDE_PAGE:-$root/docs/development/acceptance/for-the-owner.md}
states=${XDG_STATE_HOME:-$HOME/.local/state}
state=$states/nymphmist-guide
answers=$state/answers.md
# What the stack listens on, as ../m4/m4.sh wrote it.
override=$states/nymphmist-m4/compose.override.yaml
allowed='^\./test/manual/(m6/m6|clients/clients|finger/finger)\.sh( [A-Za-z0-9]+)+$'

die() {
	echo "guide.sh: $*" >&2
	exit 2
}

bold='' plain=''
width=${COLUMNS:-$(tput cols 2>/dev/null || echo 80)}
[ "$width" -le 90 ] || width=90
if [ -t 1 ]; then bold=$(tput bold 2>/dev/null || true) plain=$(tput sgr0 2>/dev/null || true); fi

# The steps: their titles, what each says, and the part that begins with it.
titles=() texts=() parts=()
read_page() {
	local line part='' within=''
	while IFS= read -r line; do
		case $line in
		'### '[0-9]*)
			titles+=("${line#\#\#\# }") texts+=('') parts+=("$part")
			part='' within=step
			;;
		'## '*) part=${line#\#\# }$'\n' within=part ;;
		*)
			case $within in
			part) part+=$line$'\n' ;;
			step) texts[-1]+=$line$'\n' ;;
			esac
			;;
		esac
	done <"$page"
}

# The addresses of this machine, in the place of the words that stand for them.
lan='' vpn=''
read_addresses() {
	local address
	[ -f "$override" ] || return 0
	while IFS= read -r address; do
		# A tailnet gives addresses in 100.64.0.0/10 and fd7a:115c:a1e0::/48.
		if [[ $address =~ ^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\. || $address == '[fd7a:115c:a1e0:'* ]]; then vpn=$address; else lan=$address; fi
	done < <(sed -n "s/^ *- '\(.*\):[0-9]*:8443'\$/\1/p" "$override")
	vpn=${vpn:-$lan} lan=${lan:-$vpn}
}

# Markdown for a terminal: links with their address, or without it when it is
# a page of this repository; then lines of the width of the terminal, those of
# a list below their number. Two control characters stand for bold and plain
# until the lines are cut, since each takes one column at most.
say() {
	local line indent on=$'\001' off=$'\002'
	sed -E "s/\[([^]]+)\]\((http[^)]+)\)/\1 (\2)/g; s/\[([^]]+)\]\([^)]+\)/\1/g; s/\*\*([^*]+)\*\*/$on\1$off/g; s/\`([^\`]+)\`/$on\1$off/g; s/LAN_ADDRESS/${lan:-LAN_ADDRESS}/g; s/VPN_ADDRESS/${vpn:-VPN_ADDRESS}/g" <<<"$1" |
		while IFS= read -r line; do
			indent=''
			if [[ $line =~ ^([0-9]+\.\ |-\ ) ]]; then indent=${BASH_REMATCH[1]//?/ }; fi
			fold -s -w $((width - ${#indent})) <<<"$line" | sed "2,\$s/^/$indent/"
		done | cat -s | sed "s/$on/$bold/g; s/$off/$plain/g"
}

number_of() { echo "${1%%.*}"; }
# A step is known by its title: its number changes when the page does.
name_of() { echo "${1#*. }"; }

is_done() {
	[ -f "$answers" ] && sed -n 's/^### [0-9]*\. //p' "$answers" | grep -cxF -- "$(name_of "$1")" >/dev/null
}

# Forgets the answer to the step of that title.
forget() {
	local line keep=1 name
	name=$(name_of "$1")
	while IFS= read -r line; do
		case $line in '### '*) if [ "$(name_of "$line")" = "$name" ]; then keep=0; else keep=1; fi ;; esac
		[ $keep = 0 ] || printf '%s\n' "$line"
	done <"$answers" >"$answers.new"
	mv "$answers.new" "$answers"
}

later() {
	echo
	echo "Until later. \"$0\" goes on from here."
	exit 0
}

# What was typed, in $reply; "q" leaves, "b" goes back, "s" leaves the step out.
moved=''
ask() {
	moved=''
	IFS= read -rep "$1 " reply </dev/tty || later
	case $reply in
	q | Q) later ;;
	b | B) moved=back ;;
	s | S) moved=skip ;;
	esac
}

password() {
	if [ -z "${M4_PASSWORD:-}" ]; then
		read -rsp 'Password of alice: ' M4_PASSWORD </dev/tty || later
		echo
	fi
	export M4_PASSWORD
}

# Runs a command of the page and keeps what it says in $said, as part of the answer.
said=''
run() {
	local status output=$state/output
	[[ $1 =~ $allowed ]] || die "the page asks for a command that this guide does not run: $1"
	password
	while true; do
		echo
		echo "$bold$1$plain"
		status=0
		(cd "$root" && $1 </dev/null) 2>&1 | tee "$output" || status=$?
		[ $status = 0 ] && break
		# Asked for anew when it was wrong.
		if grep -qiE 'refused the password|could not sign in' "$output"; then unset M4_PASSWORD; fi
		echo
		if [ -z "${M4_PASSWORD:-}" ]; then
			say "**The password was refused.** You will be asked for it again."
			ask 'r to run it again, q to leave:'
		elif [[ $1 == *' watch '* ]]; then
			say "**Not every touch was seen.** Run it again when the phone is at hand, or go on with what it saw."
			ask 'r to run it again, Enter to go on:'
		elif [[ $1 == *' check '* ]]; then
			say "**It did not end as hoped.** Either the step is not quite done, or the program has not synchronised yet, or this is what the test was to find."
			ask 'r to run it again, Enter to go on:'
		else
			say "**That did not work, and it is not your doing:** this command prepares what follows. Unless the text above says that it does not matter, leave with q and send what it printed; the guide will come back to this step."
			ask 'q to leave, r to run it again, Enter to go on all the same:'
		fi
		[ "$moved" = '' ] || return 0
		case $reply in r | R) password ;; *) break ;; esac
	done
	# The stack takes some seconds and many lines to start: only what was found matters.
	if [[ $1 == *' check '* || $1 == *' watch '* ]]; then said+=$(sed 's/^/    /' "$output")$'\n'; fi
	rm -f "$output"
}

# The test bed runs what this checkout holds, whichever step comes next.
renew() {
	"$here/m4/m4.sh" stale || return 0
	say "**The test bed still runs a former version of NymphMist.** It is brought up to date first: that takes some minutes, and keeps its data, its accounts and its addresses. There is nothing to do meanwhile."
	run './test/manual/m6/m6.sh up'
}

# One step: its text, its commands where they stand, its questions, its answer.
step() {
	local title=${titles[$1]} line block='' fence='' answer='' asked question questions=()
	[ ! -t 1 ] || clear
	renew
	said=''
	[ ! -t 1 ] || clear
	if [ -n "${parts[$1]}" ]; then
		say "$bold${parts[$1]%%$'\n'*}$plain"
		say "${parts[$1]#*$'\n'}"
	fi
	echo "${bold}Step $(number_of "$title") of $(number_of "${titles[-1]}"): $(name_of "$title")$plain"
	while IFS= read -r line; do
		case $line in
		'```bash') fence=1 ;;
		'```') fence='' ;;
		'> '*) questions+=("${line#> }") ;;
		*)
			if [ -z "$fence" ]; then
				block+=$line$'\n'
				continue
			fi
			# What precedes a command is to be done first.
			if [ -n "${block//[[:space:]]/}" ]; then
				say "${block%$'\n'}"
				if [[ $line == *' check '* ]]; then asked='Enter once that is done, for the check'; else asked='Enter to start'; fi
				ask "$asked (q leaves, b goes back, s leaves this step out):"
				[ "$moved" = '' ] || return 0
			fi
			block=''
			run "$line"
			[ "$moved" = '' ] || return 0
			;;
		esac
	done <<<"${texts[$1]}"
	if [ -n "${block//[[:space:]]/}" ]; then say "$(printf '%s' "$block")"$'\n'; fi
	if [ ${#questions[@]} = 0 ]; then
		ask 'Enter when all is as said, or type what is not (q leaves, b goes back, s leaves this step out):'
		[ "$moved" = '' ] || return 0
		answer=${reply:-As said.}
	else
		for question in "${questions[@]}"; do
			echo
			say "**$question**"
			while true; do
				ask 'Your answer (q leaves, b goes back, s leaves this step out):'
				[ "$moved" = '' ] || return 0
				[ -z "$reply" ] || break
			done
			answer+="$question"$'\n'"-> $reply"$'\n'
		done
	fi
	write "$title" "$answer"
}

write() {
	{
		echo "### $1"
		echo
		date '+%Y-%m-%d %H:%M'
		echo
		printf '%s\n' "${2%$'\n'}"
		[ -z "$said" ] || printf '\n%s' "$said"
		echo
	} >>"$answers"
}

go_on() {
	local i last
	[ -r /dev/tty ] || die 'it asks questions, hence needs a terminal.'
	trap later INT
	while true; do
		last=-1
		for i in "${!titles[@]}"; do
			if ! is_done "${titles[$i]}"; then break; fi
			last=$i
			[ "$i" != $((${#titles[@]} - 1)) ] || i=done
		done
		if [ "$i" = done ]; then
			echo
			echo "${bold}All steps are done, and thank you.$plain Send what this prints: $0 answers"
			return
		fi
		step "$i"
		case $moved in
		skip) said='' write "${titles[$i]}" 'Left out.' ;;
		back) if [ "$last" -ge 0 ]; then forget "${titles[$last]}"; fi ;;
		esac
	done
}

steps() {
	local title
	for title in "${titles[@]}"; do
		if is_done "$title"; then echo "  done  $title"; else echo "        $title"; fi
	done
}

# The answers to the steps of the page: those to a former page stay in the file.
answered() {
	local line keep=0 found=0 title
	if [ -s "$answers" ]; then
		while IFS= read -r line; do
			case $line in
			'### '[0-9]*)
				keep=0
				for title in "${titles[@]}"; do [ "$(name_of "$title")" != "$(name_of "$line")" ] || keep=1 found=1; done
				;;
			esac
			[ $keep = 0 ] || printf '%s\n' "$line"
		done <"$answers"
	fi
	[ $found = 1 ] || echo 'No answer yet.'
}

again() {
	local title
	for title in "${titles[@]}"; do
		[ "$(number_of "$title")" = "$1" ] || continue
		is_done "$title" || die "step $1 has no answer yet."
		forget "$title"
		echo "Forgotten: $title. \"$0\" takes it up again."
		return
	done
	die "there is no step $1."
}

mkdir -p "$state"
chmod 700 "$state"
read_page
read_addresses
case ${1:-} in
'' | steps) if [ ${#titles[@]} = 0 ]; then
	echo "No step awaits you. What only you can decide is in $page."
	exit
fi ;;
esac
case ${1:-} in
'') go_on ;;
steps) steps ;;
answers) answered ;;
again) again "${2:-}" ;;
*) die 'usage: guide.sh | guide.sh steps | guide.sh answers | guide.sh again N' ;;
esac
