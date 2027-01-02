// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineFrame } from '@nymphmist/elements/define-frame.js';
import { NmShell } from './nm-shell.js';

defineFrame();
customElements.define('nm-shell', NmShell);
