// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { DavError, type DavErrorKind } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { diagnose, technicalDetail } from '../src/diagnosis.js';
import { Messages } from '../src/i18n/messages.js';

const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);
const plain = (text: string) => text.replaceAll(FSI, '').replaceAll(PDI, '');

describe('diagnose (7.4, R-SIGN-1)', () => {
  it.each<[DavErrorKind, string]>([
    ['unauthorized', 'User name or password incorrect.'],
    ['forbidden', 'This account is not allowed to use this server.'],
    ['cors', 'The server is reachable but refuses requests from this application.'],
    ['network', 'The server cannot be reached.'],
    ['no-service', 'No calendar or contact service was found at this address.'],
    ['not-found', 'No calendar or contact service was found at this address.'],
    ['unexpected-response', 'The server answered unexpectedly.'],
    ['unexpected-status', 'The server answered unexpectedly.'],
    ['timeout', 'The server did not answer in time.'],
    ['server-error', 'The server failed while answering.'],
    ['too-large', 'Something unexpected went wrong.'],
  ])('tells the user what %s means', (kind, message) => {
    const t = new Messages();
    const diagnosis = diagnose(new DavError(kind, 'technical'));
    expect(t.format(diagnosis.message)).toBe(message);
    expect(t.format(diagnosis.advice)).not.toBe('');
    expect(t.format(diagnosis.explanation)).not.toBe('');
  });

  it('lists the technical facts for an administrator: request, status, content type, error', () => {
    const error = new DavError('unexpected-status', 'PROPFIND answered 200', {
      method: 'PROPFIND',
      url: 'https://calendar.example/dav/',
      status: 200,
      contentType: 'text/html',
    });
    expect(technicalDetail(error, new Messages()).map(plain)).toEqual([
      'Request: PROPFIND https://calendar.example/dav/',
      'HTTP status: 200',
      'Content type: text/html',
      'Error: unexpected-status, PROPFIND answered 200',
    ]);
  });

  it('leaves out the facts an error does not have', () => {
    expect(technicalDetail(new DavError('network', 'fetch failed'), new Messages()).map(plain)).toEqual(['Error: network, fetch failed']);
  });
});
