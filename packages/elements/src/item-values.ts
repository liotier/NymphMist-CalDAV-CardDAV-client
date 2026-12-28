// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// One value of a contact in a line, beside another that contradicts it: what
// the user chooses between when an edit meets another (R-UX-4), and when two
// contacts become one (R-DATA-74).

import { imageFromUri, type ItemValue, parsePartialDate } from '@nymphmist/core';
import { css, html, nothing } from 'lit';
import { partText, sectionOf } from './contact-editing.js';
import { formatPartialDate, genderText, labelText } from './contact-format.js';
import type { Messages } from './i18n/messages.js';

/** A value of `property` in words, with its label; dates are written as in `locale`. A photo is only named: `thumbnail` shows it. */
export function valueText(t: Messages, value: ItemValue, property: string, locale: string): string {
  const [first = ''] = value.parts[0] ?? [];
  if (property === 'PHOTO') {
    const image = imageFromUri(partText(value.parts, 0));
    return image.kind === 'external' ? image.uri : t.format('conflict.photo');
  }
  if (property === 'GENDER') return genderText({ sex: first === '' ? undefined : first.toUpperCase(), identity: partText(value.parts, 1) }, t);
  const date = sectionOf(property) === 'date' ? parsePartialDate(partText(value.parts, 0)) : undefined;
  const texts = value.parts.flat().map((part) => part.trim()).filter((part) => part !== '');
  const text = date === undefined ? texts.join(', ') : formatPartialDate(date, locale);
  const label = labelText(value.label, t);
  return label === '' ? text : `${text} (${label})`;
}

/** A photo, small, beside the words that say what it is. */
export function thumbnail(value: ItemValue | undefined) {
  const image = value === undefined ? undefined : imageFromUri(partText(value.parts, 0));
  return image?.kind === 'inline' ? html`<img class="thumbnail" src=${image.source} alt="" />` : nothing;
}

export const thumbnailStyles = css`
  .thumbnail {
    inline-size: 3rem;
    block-size: 3rem;
    object-fit: cover;
    margin-inline-start: 0.5rem;
    vertical-align: middle;
  }
`;
