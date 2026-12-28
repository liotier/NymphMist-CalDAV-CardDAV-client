// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { FeedFailure } from '@nymphmist/core';
import type { MessageKey } from './i18n/en.js';

/** Why a published calendar could not be read (4.8), in words for whoever subscribed to it. */
export function feedProblem(kind: FeedFailure, status: number | undefined): MessageKey {
  switch (kind) {
    case 'scheme':
    case 'port':
    case 'private':
      return 'feeds.refused';
    case 'unreachable':
    case 'timeout':
      return 'feeds.unreachable';
    case 'redirects':
      return 'feeds.failing';
    case 'status':
      if (status === 401 || status === 403) return 'feeds.denied';
      return status === 404 || status === 410 ? 'feeds.missing' : 'feeds.failing';
    case 'too-large':
    case 'too-many':
      return 'feeds.too-large';
    default:
      return `feeds.${kind}`;
  }
}
