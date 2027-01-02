// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MINIMUM_GAP_MS, startRefreshTriggers, type TriggerEnvironment } from '../src/refresh-triggers.js';

const REFRESH_INTERVAL_MS = 2 * 60 * 1000;
const OPTIONS = { intervalMs: REFRESH_INTERVAL_MS };

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';

  become(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

function environment() {
  const document = new FakeDocument();
  const window = new EventTarget();
  const env: TriggerEnvironment = {
    document,
    window,
    setInterval: (handler, ms) => setInterval(handler, ms),
    clearInterval: (id) => {
      clearInterval(id as ReturnType<typeof setInterval>);
    },
    now: () => Date.now(),
  };
  return { document, window, env };
}

describe('refresh triggers (R-PROTO-20)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('refreshes at the interval chosen while the page is visible, and not while hidden', () => {
    const { document, env } = environment();
    const refresh = vi.fn();
    startRefreshTriggers(env, refresh, OPTIONS);
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    document.visibilityState = 'hidden';
    vi.advanceTimersByTime(3 * REFRESH_INTERVAL_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the page becomes visible or regains focus, but not twice in a row', () => {
    const { document, window, env } = environment();
    const refresh = vi.fn();
    startRefreshTriggers(env, refresh, OPTIONS);
    document.become('hidden');
    vi.advanceTimersByTime(MINIMUM_GAP_MS);
    document.become('visible');
    window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(MINIMUM_GAP_MS - 1);
    window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does not refresh just after starting, when the sign-in has just refreshed', () => {
    const { window, env } = environment();
    const refresh = vi.fn();
    startRefreshTriggers(env, refresh, OPTIONS);
    window.dispatchEvent(new Event('focus'));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refreshes when the network comes back, however recent the last attempt', () => {
    const { document, window, env } = environment();
    const refresh = vi.fn();
    startRefreshTriggers(env, refresh, OPTIONS);
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
    expect(refresh).toHaveBeenCalledTimes(2);
    document.visibilityState = 'hidden';
    window.dispatchEvent(new Event('online'));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('stops', () => {
    const { document, window, env } = environment();
    const refresh = vi.fn();
    const stop = startRefreshTriggers(env, refresh, { intervalMs: 1000, minimumGapMs: 0 });
    stop();
    vi.advanceTimersByTime(10_000);
    document.become('visible');
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('online'));
    expect(refresh).not.toHaveBeenCalled();
  });
});
