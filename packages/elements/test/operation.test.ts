// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { DavError } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { failureNotice, operate, type Operating } from '../src/operation.js';

/** What an element is to an operation: without a dialog, which would be waited for. */
function host(): Operating {
  return {
    notice: undefined,
    working: 'no',
    progress: undefined,
    renderRoot: { querySelector: () => null } as unknown as ParentNode,
    updateComplete: Promise.resolve(true),
    addController: () => undefined,
    removeController: () => undefined,
    requestUpdate: () => undefined,
  };
}

describe('operate (5.4, 7.4)', () => {
  it.each([
    ['what the server answered', new DavError('server-error', 'PUT answered 500'), 'diagnosis.server-error', 'server-error'],
    ['a local database that is full', new DavError('storage', 'QuotaExceededError'), 'diagnosis.storage', 'storage'],
    ['a defect of the application', new TypeError('x is undefined'), 'diagnosis.other', 'internal'],
  ])('tells %s as what it is, with its details', async (_case, thrown, message, kind) => {
    const element = host();
    await operate(element, () => Promise.reject(thrown));
    expect(element).toMatchObject({ working: 'no', notice: { message, alert: true, error: { kind } } });
    expect(element.notice).toEqual(failureNotice(thrown));
  });

  it('lets the operation name its failure better', async () => {
    const element = host();
    await operate(element, () => Promise.reject(new DavError('conflict', 'MOVE answered 409')), (failure) => ({ message: 'event.move.refused', error: failure, alert: true }));
    expect(element.notice?.message).toBe('event.move.refused');
  });

  it('leaves alone an element that has gone on to something else', async () => {
    const element = host();
    await operate(element, () => Promise.reject(new DavError('network', 'fetch failed')), undefined, () => false);
    expect(element.notice).toBeUndefined();
  });
});
