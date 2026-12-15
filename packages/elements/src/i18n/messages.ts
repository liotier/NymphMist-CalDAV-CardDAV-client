// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { MessageFormat } from 'messageformat';
import { en, type MessageKey } from './en.js';

/** A catalogue: message keys to MessageFormat 2 sources, as loaded from a file. */
export type Catalogue = Readonly<Record<string, unknown>>;

export type MessageArguments = Readonly<Record<string, unknown>>;

export interface MessagesOptions {
  /**
   * Receives the errors met while compiling or formatting a message, with
   * its key. The default ignores them: the library would otherwise log them
   * to the console, with the message's arguments.
   */
  readonly onError?: (error: unknown, key: MessageKey) => void;
}

/**
 * The messages of one locale (R-UX-20, ADR 0015). A message missing from the
 * catalogue, or one that does not compile, falls back to English, so that a
 * partial or faulty translation never leaves a hole in the interface.
 *
 * Each instance compiles a message once, on first use; nothing is shared
 * between instances (R-ARCH-3). Placeholders are isolated with Unicode
 * bidirectional isolates (R-UX-22).
 */
export class Messages {
  readonly locale: string;
  readonly #catalogue: Catalogue;
  readonly #onError: (error: unknown, key: MessageKey) => void;
  readonly #compiled = new Map<MessageKey, MessageFormat>();

  constructor(locale = 'en', catalogue: Catalogue = en, options: MessagesOptions = {}) {
    this.locale = locale;
    this.#catalogue = catalogue;
    this.#onError = options.onError ?? ignore;
  }

  /** The message `key` formatted with `args`. */
  format(key: MessageKey, args?: MessageArguments): string {
    return this.#formatter(key).format(args, (error) => {
      this.#onError(error, key);
    });
  }

  #formatter(key: MessageKey): MessageFormat {
    let formatter = this.#compiled.get(key);
    if (formatter === undefined) {
      formatter = this.#compile(key);
      this.#compiled.set(key, formatter);
    }
    return formatter;
  }

  #compile(key: MessageKey): MessageFormat {
    if (this.#catalogue !== en && Object.hasOwn(this.#catalogue, key)) {
      const source = this.#catalogue[key];
      if (typeof source === 'string') {
        try {
          return new MessageFormat(this.locale, source);
        } catch (error) {
          this.#onError(error, key);
        }
      } else {
        this.#onError(new TypeError(`The message ${key} is not a string`), key);
      }
    }
    return new MessageFormat('en', en[key]);
  }
}

function ignore(): void {
  // Errors are reported only to an explicit listener.
}
