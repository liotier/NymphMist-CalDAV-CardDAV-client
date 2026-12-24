// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** How many objects are read before the browser gets its turn. */
const SLICE = 200;

/** To be awaited at each object of a long run: lets the browser answer the user now and then, and throws once `signal` is aborted. */
export function pacer(signal: AbortSignal | undefined): () => Promise<void> {
  let count = 0;
  return async () => {
    if (++count % SLICE === 0) await new Promise((resolve) => setTimeout(resolve));
    signal?.throwIfAborted();
  };
}
