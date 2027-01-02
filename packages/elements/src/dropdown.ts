// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * A menu goes away when the focus goes elsewhere, so that it never covers
 * what has it (WCAG 2.2, 2.4.11): the browser closes a popover for a click
 * beside it or for Escape, but not for the Tab key. For the `focusout` of the
 * popover and of the button that opens it.
 */
export function closeBehindFocus({ currentTarget: from, relatedTarget: to }: FocusEvent): void {
  const popover = from instanceof HTMLButtonElement ? from.popoverTargetElement : from;
  // Without a destination, it is the window that lost the focus.
  if (!(popover instanceof HTMLElement) || !(to instanceof Element) || !popover.matches(':popover-open')) return;
  if (popover.contains(to) || (to instanceof HTMLButtonElement && to.popoverTargetElement === popover)) return;
  popover.hidePopover();
}
