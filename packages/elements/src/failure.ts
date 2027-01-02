// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What every element shows of a failure (7.4).

import type { DavError } from '@nymphmist/core';
import { html, nothing, type TemplateResult } from 'lit';
import { type Circumstances, diagnose, technicalDetail } from './diagnosis.js';
import type { Messages } from './i18n/messages.js';

/** What happened and what can be done about it, for the region that says it (`alerting`, `telling`). */
export function failureText(t: Messages, error: DavError, circumstances?: Circumstances): TemplateResult {
  const { message, advice } = diagnose(error, circumstances);
  return html`<p>${t.format(message)}</p>
    <p>${t.format(advice)}</p>`;
}

/**
 * Behind a disclosure, for whoever looks after the site or reports a defect:
 * an explanation, and the facts. The user decides what becomes of them, and
 * is told that the address of a request may name them (R-SEC-41).
 */
export function failureDetails(t: Messages, error: DavError, circumstances?: Circumstances): TemplateResult {
  const { explanation } = diagnose(error, circumstances);
  return html`<details>
    <summary>${t.format('common.details')}</summary>
    ${explanation === undefined ? nothing : html`<p>${t.format(explanation)}</p>`}
    <ul>
      ${technicalDetail(error, t).map((line) => html`<li>${line}</li>`)}
    </ul>
    ${error.method === undefined || error.url === undefined ? nothing : html`<p>${t.format('detail.address')}</p>`}
  </details>`;
}
