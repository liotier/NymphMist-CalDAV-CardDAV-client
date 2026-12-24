#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The mail program of the Baïkal under test: writes each message, read from
# the standard input, to a file of its own in the folder $1. Nothing is sent.
exec cat >"$(mktemp "$1/XXXXXXXXXX")"
