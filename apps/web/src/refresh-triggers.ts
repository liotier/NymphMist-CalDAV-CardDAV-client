// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * When the application refreshes on its own (R-PROTO-20): at an interval
 * while the page is visible, when it becomes visible or regains focus, and
 * when the network comes back. Sign-in and the "refresh" button are the
 * session's and the elements' business.
 *
 * The browser objects are injected, so that the rules are tested without
 * a browser.
 */

/** The default interval of R-PROTO-20. */
export const REFRESH_INTERVAL_MS = 2 * 60 * 1000;

/**
 * Visibility and focus often change together, and a user switching
 * windows changes them often: a refresh this recent makes another
 * pointless.
 */
export const MINIMUM_GAP_MS = 15 * 1000;

export interface TriggerEnvironment {
  /** The document, for `visibilityState` and `visibilitychange`. */
  readonly document: EventTarget & { readonly visibilityState: DocumentVisibilityState };
  /** The window, for `focus` and `online`. */
  readonly window: EventTarget;
  setInterval(handler: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
  now(): number;
}

export interface TriggerOptions {
  readonly intervalMs?: number;
  readonly minimumGapMs?: number;
}

/** Starts the triggers; returns the function that stops them. */
export function startRefreshTriggers(environment: TriggerEnvironment, refresh: () => void, options: TriggerOptions = {}): () => void {
  const intervalMs = options.intervalMs ?? REFRESH_INTERVAL_MS;
  const minimumGapMs = options.minimumGapMs ?? MINIMUM_GAP_MS;
  let last = environment.now();
  const visible = () => environment.document.visibilityState === 'visible';
  const fire = () => {
    last = environment.now();
    refresh();
  };
  const unlessRecent = () => {
    if (visible() && environment.now() - last >= minimumGapMs) {
      fire();
    }
  };
  const tick = () => {
    if (visible()) {
      fire();
    }
  };
  // The network coming back is worth a refresh, however recent the last
  // attempt: it probably failed for want of a network.
  const online = () => {
    if (visible()) {
      fire();
    }
  };

  const id = environment.setInterval(tick, intervalMs);
  environment.document.addEventListener('visibilitychange', unlessRecent);
  environment.window.addEventListener('focus', unlessRecent);
  environment.window.addEventListener('online', online);
  return () => {
    environment.clearInterval(id);
    environment.document.removeEventListener('visibilitychange', unlessRecent);
    environment.window.removeEventListener('focus', unlessRecent);
    environment.window.removeEventListener('online', online);
  };
}
