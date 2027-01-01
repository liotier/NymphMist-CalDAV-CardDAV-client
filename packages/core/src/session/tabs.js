// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
const LOCK_PREFIX = 'nymphmist:';
/** Coordination through the Web Locks API and a `BroadcastChannel`. */
export function webTabs(locks, channel) {
    return {
        exclusive: (name, task) => locks.request(`${LOCK_PREFIX}${name}`, () => task()),
        announce: (message) => {
            channel.postMessage(message);
        },
        listen: (listener) => {
            const heard = (event) => {
                const message = readTabMessage(event.data);
                if (message !== undefined) {
                    listener(message);
                }
            };
            channel.addEventListener('message', heard);
            return () => {
                channel.removeEventListener('message', heard);
            };
        },
    };
}
/** No other tab: tasks run at once, and nobody hears anything. */
export function singleTab() {
    return {
        exclusive: (_name, task) => task(),
        announce: () => undefined,
        listen: () => () => undefined,
    };
}
/** A message from another tab, or `undefined` if it is not one of ours. */
export function readTabMessage(data) {
    if (typeof data !== 'object' || data === null) {
        return undefined;
    }
    const { type, cache } = data;
    if (type === 'changed' && typeof cache === 'string') {
        return { type, cache };
    }
    if (type === 'forgotten') {
        return { type };
    }
    return undefined;
}
