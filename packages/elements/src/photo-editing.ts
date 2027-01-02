// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Framing and encoding a contact photo (M4c, R-DATA-14). The user frames a
 * square of the picture chosen, which is written as a JPEG of at most
 * {@link PHOTO_SIDE} pixels a side. The arithmetic of the frame is pure and
 * works in the pixels of the picture; drawing and encoding use a canvas.
 *
 * No standard advertises a limit on images: RFC 6352 defines only
 * `max-resource-size`, which the write checks (R-PROTO-35). The size chosen
 * keeps a photo near 50 KB and sharp where clients show it, a few
 * centimetres wide; a client that wants it smaller reduces it, as Android's
 * contacts provider does.
 */

/** The side, in pixels, of a photo written (R-DATA-14). */
export const PHOTO_SIDE = 512;

/** The quality of the JPEG written, from 0 to 1. */
export const PHOTO_QUALITY = 0.85;

/** The largest zoom: the frame then holds a quarter of the picture's shorter side. */
export const MAX_ZOOM = 4;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** A square of the picture, in its pixels: top left corner and side. */
export interface Crop {
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

/** The crop moved back inside the picture. */
function inside(crop: Crop, size: Size): Crop {
  const side = clamp(crop.side, 1, Math.min(size.width, size.height));
  return { x: clamp(crop.x, 0, size.width - side), y: clamp(crop.y, 0, size.height - side), side };
}

/** The largest square, centred: what a photo shows before the user frames it. */
export function initialCrop(size: Size): Crop {
  const side = Math.min(size.width, size.height);
  return { x: (size.width - side) / 2, y: (size.height - side) / 2, side };
}

/** The zoom of a crop: 1 for the largest square, up to {@link MAX_ZOOM}. */
export function zoomOf(crop: Crop, size: Size): number {
  return Math.min(size.width, size.height) / crop.side;
}

/** The crop at another zoom, around the same centre, kept inside the picture. */
export function zoomed(crop: Crop, size: Size, zoom: number): Crop {
  const side = Math.min(size.width, size.height) / clamp(zoom, 1, MAX_ZOOM);
  const centreX = crop.x + crop.side / 2;
  const centreY = crop.y + crop.side / 2;
  return inside({ x: centreX - side / 2, y: centreY - side / 2, side }, size);
}

/** The crop moved by `dx`, `dy` pixels of the picture, kept inside it. */
export function moved(crop: Crop, size: Size, dx: number, dy: number): Crop {
  return inside({ x: crop.x + dx, y: crop.y + dy, side: crop.side }, size);
}

/** The side of the photo written: {@link PHOTO_SIDE}, or the crop's own when smaller, never enlarged. */
export function outputSide(crop: Crop): number {
  return Math.max(1, Math.min(PHOTO_SIDE, Math.round(crop.side)));
}

/**
 * The sides through which a square of `from` pixels is halved before its
 * last scaling to `to`, so that no step shrinks it by more than half: one
 * large step reads few of the source's pixels and aliases.
 */
export function halvings(from: number, to: number): number[] {
  const steps: number[] = [];
  let side = from;
  while (side / 2 > to) {
    side = Math.round(side / 2);
    steps.push(side);
  }
  return steps;
}

/** The size of a copy of the picture whose shorter side is at most `limit`; the picture's own size if already so. */
export function reducedSize(size: Size, limit: number): Size {
  const shorter = Math.min(size.width, size.height);
  if (shorter <= limit) return size;
  const ratio = limit / shorter;
  return { width: Math.max(1, Math.round(size.width * ratio)), height: Math.max(1, Math.round(size.height * ratio)) };
}

// ----- Canvas -----

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const drawing = canvas.getContext('2d');
  if (drawing === null) throw new Error('No 2D canvas');
  drawing.imageSmoothingEnabled = true;
  drawing.imageSmoothingQuality = 'high';
  return drawing;
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A rectangle of a picture, in its pixels. */
export interface Region extends Size {
  readonly x: number;
  readonly y: number;
}

/**
 * Draws a region of `source` into the whole of `target`, of the same
 * proportions, on white: JPEG has no transparency, and what is transparent
 * would turn black. A region more than twice as wide as the target is
 * halved first (see {@link halvings}).
 */
export function drawRegion(source: CanvasImageSource, region: Region, target: HTMLCanvasElement): void {
  let current: CanvasImageSource = source;
  let { x, y, width, height } = region;
  for (const step of halvings(width, target.width)) {
    const next = canvasOf(step, Math.max(1, Math.round((height * step) / width)));
    context(next).drawImage(current, x, y, width, height, 0, 0, next.width, next.height);
    current = next;
    x = 0;
    y = 0;
    width = next.width;
    height = next.height;
  }
  const drawing = context(target);
  drawing.fillStyle = '#fff';
  drawing.fillRect(0, 0, target.width, target.height);
  drawing.drawImage(current, x, y, width, height, 0, 0, target.width, target.height);
}

/** Reads a picture file chosen by the user; rejects what the browser cannot decode. */
export async function loadPicture(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A copy of the picture whose shorter side is at most what the largest zoom
 * needs, so that framing redraws it quickly; the picture itself when small.
 */
export function workingCopy(image: HTMLImageElement): { readonly source: CanvasImageSource; readonly size: Size } {
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  const reduced = reducedSize(size, PHOTO_SIDE * MAX_ZOOM);
  if (reduced === size) return { source: image, size };
  const canvas = canvasOf(reduced.width, reduced.height);
  drawRegion(image, { x: 0, y: 0, ...size }, canvas);
  return { source: canvas, size: reduced };
}

/**
 * The framed photo as a `data:` URI: a JPEG, or a PNG from a browser that
 * cannot write JPEG.
 */
export function encodePhoto(source: CanvasImageSource, crop: Crop): string {
  const side = outputSide(crop);
  const canvas = canvasOf(side, side);
  drawRegion(source, { x: crop.x, y: crop.y, width: crop.side, height: crop.side }, canvas);
  return canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
}
