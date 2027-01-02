// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Leaving an editor (5.4): what was typed is never lost unasked, what is on
// its way to the server is waited for, and whoever asked always gets an answer.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nothing } from 'lit';
import { Messages } from '../src/i18n/messages.js';
import { LeaveGuard } from '../src/leave-guard.js';

class Editor {
  dirty = false;
  saving = false;
  readonly updateComplete = Promise.resolve(true);
  readonly guard = new LeaveGuard(this, () => this.dirty, () => this.saving);
  addController(): void {
    // The test calls the guard as Lit would.
  }
  removeController(): void {
    // Likewise.
  }
  requestUpdate(): void {
    // Likewise.
  }
  /** Whether the user is asked. */
  get asks(): boolean {
    return this.guard.dialog(new Messages(), 'editor.discard.question', () => undefined) !== nothing;
  }
}

/** What a promise resolved to, or "waiting". */
const answerOf = async (promise: Promise<boolean>): Promise<boolean | 'waiting'> => {
  await Promise.resolve();
  return Promise.race([promise, Promise.resolve('waiting' as const)]);
};

let editor: Editor;
let page: EventTarget;

beforeEach(() => {
  page = new EventTarget();
  vi.stubGlobal('window', page);
  editor = new Editor();
  editor.guard.hostConnected();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Whether the browser asks before the page closes. */
function browserAsks(): boolean {
  const closing = new Event('beforeunload', { cancelable: true });
  page.dispatchEvent(closing);
  return closing.defaultPrevented;
}

describe('an editor about to be left (5.4)', () => {
  it('may go at once without a change', async () => {
    expect(await answerOf(editor.guard.request())).toBe(true);
    expect(editor.asks).toBe(false);
    expect(browserAsks()).toBe(false);
  });

  it('asks the user about changes not saved, and goes when they are discarded', async () => {
    editor.dirty = true;
    const leave = editor.guard.request();
    editor.guard.hostUpdated();
    expect(await answerOf(leave)).toBe('waiting');
    expect(editor.asks).toBe(true);
    expect(browserAsks()).toBe(true);
    editor.guard.closed();
    expect(await answerOf(leave)).toBe(true);
    expect(editor.asks).toBe(false);
  });

  it('asks nothing while the changes are on their way: it goes once they are saved', async () => {
    editor.dirty = true;
    editor.saving = true;
    const leave = editor.guard.request();
    editor.guard.hostUpdated();
    expect(editor.asks).toBe(false);
    expect(await answerOf(leave)).toBe('waiting');
    expect(browserAsks()).toBe(true);
    editor.guard.closed();
    editor.saving = false;
    editor.guard.hostUpdated();
    expect(await answerOf(leave)).toBe(true);
  });

  it('waits for the save of a form in which nothing was typed, too: its failure is to be read', async () => {
    editor.saving = true;
    const leave = editor.guard.request();
    expect(await answerOf(leave)).toBe('waiting');
    expect(browserAsks()).toBe(true);
    // The save has failed: the form is still there, with the reason.
    editor.saving = false;
    editor.guard.hostUpdated();
    expect(await answerOf(leave)).toBe(false);
    expect(editor.asks).toBe(false);
  });

  it('grants the later of two requests', async () => {
    editor.saving = true;
    const [first, second] = [editor.guard.request(), editor.guard.request()];
    expect(await answerOf(first)).toBe(false);
    editor.guard.closed();
    expect(await answerOf(second)).toBe(true);
  });

  it.each([['asks', false], ['saves', true]])('answers whoever waits when it is removed while it %s', async (_name, saving) => {
    editor.dirty = true;
    editor.saving = saving;
    const leave = editor.guard.request();
    editor.guard.hostDisconnected();
    expect(await answerOf(leave)).toBe(true);
    expect(editor.asks).toBe(false);
    expect(browserAsks()).toBe(false);
  });
});
