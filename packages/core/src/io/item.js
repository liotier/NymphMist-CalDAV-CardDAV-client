// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
export const DEFAULT_IMPORT_LIMITS = { bytes: 50_000_000, items: 20_000 };
export class ImportError extends Error {
    name = 'ImportError';
    /** `nothing`: neither a calendar nor a contact is in the file. */
    kind;
    constructor(kind, message) {
        super(message);
        this.kind = kind;
    }
}
