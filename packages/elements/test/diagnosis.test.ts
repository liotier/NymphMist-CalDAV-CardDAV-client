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
    ['moved', 'The server sends this application to another address.'],
    ['server-error', 'The server failed while answering.'],
    ['too-large', 'Something unexpected went wrong.'],
    ['internal', 'Something unexpected went wrong.'],
    ['storage', 'This browser could not use the data that it keeps for this application.'],
    ['not-loaded', 'This part of the application could not be fetched.'],
    ['signed-out', 'You are signed out.'],
  ])('tells the user what %s means', (kind, message) => {
    const t = new Messages();
    const diagnosis = diagnose(new DavError(kind, 'technical'));
    expect(t.format(diagnosis.message)).toBe(message);
    expect(t.format(diagnosis.advice)).not.toBe('');
  });

  it('explains to an administrator what the message and the advice do not say', () => {
    const t = new Messages();
    const explanation = (kind: DavErrorKind) => diagnose(new DavError(kind, 'technical')).explanation;
    for (const kind of ['cors', 'network', 'internal', 'storage', 'not-loaded'] as const) expect(t.format(explanation(kind) ?? 'common.details')).not.toBe(t.format('common.details'));
    expect(['unauthorized', 'signed-out'].map((kind) => explanation(kind as DavErrorKind))).toEqual([undefined, undefined]);
  });

  it('never blames the server for what failed on this side (7.4)', () => {
    const t = new Messages();
    for (const kind of ['internal', 'storage', 'not-loaded', 'signed-out'] as const) {
      const { message, advice, explanation } = diagnose(new DavError(kind, ''));
      for (const key of [message, advice, ...(explanation === undefined ? [] : [explanation])]) expect(t.format(key)).not.toMatch(/server/iu);
    }
  });

  it('does not send the user to the administrator of this site about a server they named (7.2)', () => {
    const t = new Messages();
    const advice = (kind: DavErrorKind) => t.format(diagnose(new DavError(kind, ''), { open: true }).advice);
    expect(advice('cors')).toBe('The administrator of that server has to allow it.');
    expect(advice('network')).toBe('Check the address and your network connection, then try again.');
    expect(advice('no-service')).toContain('type the whole address of your account');
    expect(advice('unauthorized')).toBe('Check them and try again.');
  });

  it('names the policy of the page when it blocked the request (8.3)', () => {
    expect(diagnose(new DavError('network', ''), { blocked: true }).message).toBe('diagnosis.policy');
    expect(diagnose(new DavError('unauthorized', ''), { blocked: true }).message).toBe('diagnosis.unauthorized');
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
