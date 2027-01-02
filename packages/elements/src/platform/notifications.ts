// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The notifications of the operating system
// (https://notifications.spec.whatwg.org/). An organisation may block them,
// and some mobile browsers show those of service workers only (8.6):
// nothing here ever throws.

/** What the browser answers to this site: `default` as long as the user was not asked. */
export type NotificationAccess = NotificationPermission | 'unsupported';

export function notificationAccess(): NotificationAccess {
  return 'Notification' in globalThis ? Notification.permission : 'unsupported';
}

/** Asks the user; to be called while handling a click, without which browsers do not ask. */
export async function askNotifications(): Promise<NotificationAccess> {
  try {
    if ('Notification' in globalThis) await Notification.requestPermission();
  } catch {
    // What the browser answers is read below.
  }
  return notificationAccess();
}

export interface SystemNotification {
  readonly title: string;
  readonly body: string;
  /** One notification for each tag: two tabs that show the same one show it once. */
  readonly tag: string;
  readonly onClick: () => void;
}

/** Shows a notification, if the browser lets the page; returns the function that withdraws it. */
export function notify({ title, body, tag, onClick }: SystemNotification): (() => void) | undefined {
  if (notificationAccess() !== 'granted') return undefined;
  try {
    const notification = new Notification(title, { body, tag });
    notification.addEventListener('click', () => {
      window.focus();
      notification.close();
      onClick();
    });
    return () => {
      notification.close();
    };
  } catch {
    return undefined;
  }
}
