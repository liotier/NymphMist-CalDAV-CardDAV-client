// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Temporal for the tests that run under Node.js 22, which does not ship it.
// Browsers do (ADR 0009): the application never loads this, and the
// end-to-end tests exercise the browsers' own.
// Where the platform has its own, this keeps it.
import 'temporal-polyfill/full/global';
