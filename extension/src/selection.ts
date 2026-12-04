import type { Rect } from './core';

export interface Point { x: number; y: number }

/** Convert viewport coordinates to intrinsic image pixels, clamped to the image edges. */
export function pointerToImagePoint(
  clientX: number,
  clientY: number,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  imageWidth: number,
  imageHeight: number,
): Point {
  const scaleX = imageWidth / Math.max(bounds.width, 1);
  const scaleY = imageHeight / Math.max(bounds.height, 1);
  return {
    x: Math.max(0, Math.min(imageWidth, (clientX - bounds.left) * scaleX)),
    y: Math.max(0, Math.min(imageHeight, (clientY - bounds.top) * scaleY)),
  };
}

/** Normalize any drag direction into a positive-size image-space rectangle. */
export function selectionRect(start: Point, end: Point, tool: Rect['tool']): Rect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    w: Math.abs(end.x - start.x),
    h: Math.abs(end.y - start.y),
    tool,
  };
}

/** Ignore accidental selections smaller than four intrinsic image pixels in either dimension. */
export function isUsableSelection(rect: Rect, minSize = 4): boolean {
  return rect.w >= minSize && rect.h >= minSize;
}

/** Isolated, non-committed pointer draft. Committing returns the rectangle for the caller to add to history. */
export class SelectionDraft {
  private draft: { start: Point; current: Point; pointerId: number; tool: Rect['tool'] } | undefined;

  get active(): boolean { return !!this.draft; }
  get preview(): Rect | undefined {
    return this.draft ? selectionRect(this.draft.start, this.draft.current, this.draft.tool) : undefined;
  }

  begin(start: Point, pointerId: number, tool: Rect['tool']): void {
    this.draft = { start, current: start, pointerId, tool };
  }

  update(pointerId: number, end: Point): boolean {
    if (!this.draft || this.draft.pointerId !== pointerId) return false;
    this.draft.current = end;
    return true;
  }

  commit(pointerId: number, end: Point): Rect | undefined {
    if (!this.update(pointerId, end) || !this.draft) return undefined;
    const rect = selectionRect(this.draft.start, this.draft.current, this.draft.tool);
    this.draft = undefined;
    return isUsableSelection(rect) ? rect : undefined;
  }

  cancel(): void { this.draft = undefined; }
}
