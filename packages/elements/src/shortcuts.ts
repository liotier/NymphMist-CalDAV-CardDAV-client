// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, nothing } from 'lit';
import type { Messages } from './i18n/messages.js';
import { focusedElement } from './modal-dialogs.js';

/**
 * The key of each command (R-UX-16), as `KeyboardEvent.key` names it. An
 * element does what a command says by pressing its own button (`command()`),
 * and names the key beside that button when its host says that it has them
 * (`shortcuts`). None of them listens for a key: that is for the application.
 */
export const SHORTCUTS = {
  new: 'c',
  edit: 'e',
  delete: 'Delete',
  search: '/',
  today: 't',
  later: 'j',
  earlier: 'k',
  day: 'd',
  week: 'w',
  month: 'm',
  weeks: 'x',
  agenda: 'a',
  switch: 'g',
  refresh: 'r',
  help: '?',
  cancel: 'Escape',
} as const;

export type Command = keyof typeof SHORTCUTS;

/** The key as it is written on the keyboard, or near enough. */
export function keyName(t: Messages, command: Command): string {
  if (command === 'delete') return t.format('shortcuts.key.delete');
  return command === 'cancel' ? t.format('shortcuts.key.escape') : SHORTCUTS[command];
}

/** The key for assistive technologies (`aria-keyshortcuts`), where the host has the shortcuts. */
export const keyOf = (shown: boolean, command: Command) => (shown ? SHORTCUTS[command] : nothing);

/** The tooltip of a button: what it says already, if anything, and its key where the host has the shortcuts. */
export function tipOf(t: Messages, shown: boolean, command: Command, label?: string) {
  if (!shown) return label ?? nothing;
  const key = keyName(t, command);
  return label === undefined ? t.format('shortcuts.tip.key', { key }) : t.format('shortcuts.tip', { label, key });
}

/** Presses a button that is there, seen and ready. It takes the focus when nothing has it, so that what it opens can give it back (R-UX-15). */
export function press(button: HTMLElement | null): boolean {
  if (button === null || button.ariaDisabled === 'true' || !button.checkVisibility()) return false;
  if (focusedElement() === null) button.focus();
  button.click();
  return true;
}

/** Gives the focus to a field that is seen, with what it holds selected. */
export function enter(field: HTMLInputElement | null): boolean {
  if (field?.checkVisibility() !== true) return false;
  field.focus();
  field.select();
  return true;
}

/** A key, drawn as one. */
export const keycap = (name: string) => html`<kbd>${name}</kbd>`;
