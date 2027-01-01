// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { type Command, openOver, press, SHORTCUTS } from '@nymphmist/elements';
import type { ReactiveController, ReactiveControllerHost } from 'lit';

const COMMANDS = new Map<string, Command>((Object.keys(SHORTCUTS) as Command[]).map((command) => [SHORTCUTS[command], command]));

/** Those that are pressed for long to go on and on. */
const REPEATED: ReadonlySet<Command> = new Set(['later', 'earlier']);

/** Where keys are typed for something else: fields, and forms with all that they hold. */
const ELSEWHERE = 'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable], form';

/** The forms that Escape leaves, even from within their fields. */
const EDITORS = 'nm-event-editor, nm-contact-editor';

/** Fields whose list of choices is unfolded over the page: Escape folds it up. */
const UNFOLDED = 'select:open, input:open';

/** What tells a key from another. */
export type Key = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;

/**
 * The command of a key (R-UX-16), known by the character that it gives: "a"
 * is where a French keyboard has it. A letter of another script is known by
 * its place, since keyboards of those scripts carry the Latin letters there.
 */
export function commandOf({ key, code, ctrlKey, altKey, metaKey, shiftKey }: Key): Command | undefined {
  // They belong to the browser, and to the system.
  if (ctrlKey || altKey || metaKey) return undefined;
  const letter = /^\p{L}$/u.test(key);
  if (!letter) return shiftKey && key === 'Escape' ? undefined : COMMANDS.get(key === '\u061F' ? '?' : key);
  if (shiftKey) return undefined;
  return COMMANDS.get(/^\p{Script=Latin}$/u.test(key) ? key.toLowerCase() : (/^Key([A-Z])$/u.exec(code)?.[1] ?? '').toLowerCase());
}

/**
 * The shortcuts of the application (R-UX-16): of it alone, and not of the
 * elements, which take no key of a page that holds them (R-EMB-4). `run` is
 * given the dialog or the menu that is open, if there is one; while there are
 * several, nothing runs. Escape does what "Cancel" does, whether the user has
 * the other keys or not: it gives up what is under way in any program, and in
 * the dialogs of a browser.
 */
export class ShortcutsController implements ReactiveController {
  readonly #on: () => boolean;
  readonly #run: (command: Command, over: HTMLElement | undefined) => boolean;

  constructor(host: ReactiveControllerHost, on: () => boolean, run: (command: Command, over: HTMLElement | undefined) => boolean) {
    this.#on = on;
    this.#run = run;
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener('keydown', this.#pressed);
  }

  hostDisconnected(): void {
    window.removeEventListener('keydown', this.#pressed);
  }

  readonly #pressed = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return;
    const path = event.composedPath().filter((target) => target instanceof Element);
    if (event.key === 'Enter') {
      if (this.#on() && this.#saved(event, path)) event.preventDefault();
      return;
    }
    const command = commandOf(event);
    if (command === undefined || (event.repeat && !REPEATED.has(command))) return;
    if (command === 'cancel') {
      // Otherwise the browser would take it for the dialog in which the button asks.
      if (this.#cancelled(path)) event.preventDefault();
      return;
    }
    if (!this.#on() || path.some((target) => target.matches(ELSEWHERE))) return;
    const [over, ...others] = openOver(document);
    if (others.length === 0 && this.#run(command, over)) event.preventDefault();
  };

  /** Escape cancels what is under way, unless it has something nearer to close: a dialog, a menu, the choices of a field, or what is typed in another field. */
  #cancelled(path: readonly Element[]): boolean {
    if (path.some((target) => target.matches(UNFOLDED))) return false;
    if (path.some((target) => target.matches(ELSEWHERE)) && !path.some((target) => target.matches(EDITORS))) return false;
    return openOver(document).length === 0 && this.#run('cancel', undefined);
  }

  /** Ctrl+Enter saves the form where the user is, as its button does. */
  #saved({ ctrlKey, metaKey, altKey, shiftKey, repeat }: KeyboardEvent, path: readonly Element[]): boolean {
    if (ctrlKey === metaKey || altKey || shiftKey || repeat) return false;
    const form = path.find((target) => target instanceof HTMLFormElement);
    return press(form?.querySelector<HTMLElement>('button[type="submit"]:enabled') ?? null);
  }
}
