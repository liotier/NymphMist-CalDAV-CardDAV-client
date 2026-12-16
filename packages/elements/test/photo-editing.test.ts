// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Framing a contact photo (M4c, R-DATA-14): the square chosen stays inside
// the picture whatever the user does, zooms around its centre, and gives a
// photo of at most 512 pixels a side, never enlarged; large reductions go
// through halvings. Drawing and encoding run in the browser (end-to-end
// tests).

import { describe, expect, it } from 'vitest';
import { halvings, initialCrop, MAX_ZOOM, moved, outputSide, PHOTO_SIDE, reducedSize, zoomed, zoomOf, type Crop, type Size } from '../src/photo-editing.js';

const LANDSCAPE: Size = { width: 4000, height: 3000 };
const PORTRAIT: Size = { width: 600, height: 900 };

function within(crop: Crop, size: Size): boolean {
  return crop.x >= 0 && crop.y >= 0 && crop.side >= 1 && crop.x + crop.side <= size.width && crop.y + crop.side <= size.height;
}

describe('the frame of a photo (R-DATA-14)', () => {
  it('starts as the largest square, centred, at zoom 1', () => {
    expect(initialCrop(LANDSCAPE)).toEqual({ x: 500, y: 0, side: 3000 });
    expect(initialCrop(PORTRAIT)).toEqual({ x: 0, y: 150, side: 600 });
    expect(zoomOf(initialCrop(LANDSCAPE), LANDSCAPE)).toBe(1);
  });

  it('zooms around its centre, between 1 and the largest zoom', () => {
    const crop = zoomed(initialCrop(LANDSCAPE), LANDSCAPE, 2);
    expect(crop).toEqual({ x: 1250, y: 750, side: 1500 });
    expect(zoomOf(zoomed(crop, LANDSCAPE, 100), LANDSCAPE)).toBe(MAX_ZOOM);
    expect(zoomed(crop, LANDSCAPE, 0.1)).toEqual({ x: 500, y: 0, side: 3000 });
  });

  it('moves, and stops at the edges of the picture', () => {
    const crop = zoomed(initialCrop(LANDSCAPE), LANDSCAPE, 2);
    expect(moved(crop, LANDSCAPE, 100, -50)).toEqual({ x: 1350, y: 700, side: 1500 });
    expect(moved(crop, LANDSCAPE, -1e6, 1e6)).toEqual({ x: 0, y: 1500, side: 1500 });
    expect(moved(initialCrop(PORTRAIT), PORTRAIT, 10, 0)).toEqual({ x: 0, y: 150, side: 600 });
  });

  it('keeps a zoom near an edge inside the picture', () => {
    const corner = moved(zoomed(initialCrop(LANDSCAPE), LANDSCAPE, 4), LANDSCAPE, 1e6, 1e6);
    expect(within(corner, LANDSCAPE)).toBe(true);
    const out = zoomed(corner, LANDSCAPE, 1);
    expect(within(out, LANDSCAPE)).toBe(true);
    expect(out.side).toBe(3000);
  });

  it('stays inside the picture through any sequence of moves and zooms', () => {
    let crop = initialCrop(PORTRAIT);
    let seed = 7;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 500; i++) {
      crop = random() < 0.5 ? moved(crop, PORTRAIT, (random() - 0.5) * 2000, (random() - 0.5) * 2000) : zoomed(crop, PORTRAIT, random() * 6);
      expect(within(crop, PORTRAIT), JSON.stringify(crop)).toBe(true);
    }
  });
});

describe('the photo written (R-DATA-14)', () => {
  it('is at most 512 pixels a side, and never enlarged', () => {
    expect(PHOTO_SIDE).toBe(512);
    expect(outputSide(initialCrop(LANDSCAPE))).toBe(512);
    expect(outputSide({ x: 0, y: 0, side: 300.4 })).toBe(300);
    expect(outputSide({ x: 0, y: 0, side: 0.2 })).toBe(1);
  });

  it('is reduced through halvings, none shrinking by more than half', () => {
    expect(halvings(3000, 512)).toEqual([1500, 750]);
    expect(halvings(1024, 512)).toEqual([]);
    expect(halvings(1025, 512)).toEqual([513]);
    expect(halvings(300, 512)).toEqual([]);
    const steps = [5000, ...halvings(5000, 512), 512];
    for (let i = 1; i < steps.length; i++) expect((steps[i - 1] ?? 0) / (steps[i] ?? 1)).toBeLessThanOrEqual(2);
  });

  it('is framed on a copy no larger than the largest zoom needs', () => {
    expect(reducedSize(LANDSCAPE, PHOTO_SIDE * MAX_ZOOM)).toEqual({ width: 2731, height: 2048 });
    expect(reducedSize(PORTRAIT, PHOTO_SIDE * MAX_ZOOM)).toBe(PORTRAIT);
  });
});
