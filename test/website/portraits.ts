// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Faces of nobody, drawn for the pictures of the website: a photo would need
// the consent of whoever is on it.

import type { Browser } from 'puppeteer-core';

export interface Portrait {
  readonly skin: string;
  readonly hair: string;
  readonly shirt: string;
  readonly ground: string;
  readonly style: 'bob' | 'bun' | 'curls' | 'long' | 'short' | 'bald';
  readonly glasses?: boolean;
  readonly beard?: boolean;
}

const SIDE = 240;

const BEHIND: Readonly<Record<Portrait['style'], string>> = {
  bob: '<path d="M66 118a54 58 0 0 1 108 0v34q0 12-12 12H78q-12 0-12-12z"/>',
  bun: '<circle cx="120" cy="48" r="20"/><path d="M70 112a50 54 0 0 1 100 0v14H70z"/>',
  curls: '<circle cx="82" cy="92" r="24"/><circle cx="104" cy="72" r="26"/><circle cx="136" cy="72" r="26"/><circle cx="158" cy="92" r="24"/><circle cx="70" cy="122" r="20"/><circle cx="170" cy="122" r="20"/>',
  long: '<path d="M64 116a56 60 0 0 1 112 0v84H64z"/>',
  short: '<path d="M72 116a48 54 0 0 1 96 0v6H72z"/>',
  bald: '',
};
const FRINGE: Readonly<Record<Portrait['style'], string>> = {
  bob: '<path d="M78 104q6-34 42-34t42 34q-24-16-42-16t-42 16z"/>',
  bun: '<path d="M78 106q4-36 42-36t42 36q-14-22-42-22t-42 22z"/>',
  curls: '<path d="M80 100q10-28 40-28t40 28q-12-10-20-6-10-8-20 0-10-8-20 0-10-4-20 6z"/>',
  long: '<path d="M78 112q0-42 46-42 38 2 38 40-24-4-44-26-12 22-40 28z"/>',
  short: '<path d="M78 104q0-36 42-36t42 36l-8-14q-20 6-52-2l-16 4z"/>',
  bald: '',
};

function drawing({ skin, hair, shirt, ground, style, glasses = false, beard = false }: Portrait): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(SIDE)}" height="${String(SIDE)}" viewBox="0 0 240 240">
<rect width="240" height="240" fill="${ground}"/>
<g fill="${hair}">${BEHIND[style]}</g>
<path d="M38 240q4-56 62-60h40q58 4 62 60z" fill="${shirt}"/>
<path d="M104 150h32v34q-16 14-32 0z" fill="${skin}"/><path d="M104 158q16 16 32 0v8q-16 14-32 0z" opacity=".15"/>
<ellipse cx="120" cy="120" rx="42" ry="48" fill="${skin}"/>
${beard ? `<path d="M79 126q4 46 41 46t41-46q-8 18-22 16-19-6-38 0-14 2-22-16z" fill="${hair}"/>` : ''}
<g fill="${hair}">${FRINGE[style]}</g>
<circle cx="104" cy="120" r="4.5" fill="#2b2320"/><circle cx="136" cy="120" r="4.5" fill="#2b2320"/>
<path d="M106 145q14 11 28 0" fill="none" stroke="${beard ? '#f3dcd2' : '#8c4a3c'}" stroke-width="4" stroke-linecap="round"/>
${glasses ? '<g fill="none" stroke="#39414d" stroke-width="3.5"><circle cx="104" cy="120" r="14"/><circle cx="136" cy="120" r="14"/><path d="M118 118q2-3 4 0"/></g>' : ''}
</svg>`;
}

/** The portraits as JPEG files, in base64, as a vCard holds them. */
export async function develop(browser: Browser, portraits: readonly Portrait[]): Promise<string[]> {
  const page = await browser.newPage();
  await page.setViewport({ width: SIDE, height: SIDE });
  const photos: string[] = [];
  for (const portrait of portraits) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${drawing(portrait)}`);
    photos.push(await page.screenshot({ type: 'jpeg', quality: 85, encoding: 'base64' }));
  }
  await page.close();
  return photos;
}
