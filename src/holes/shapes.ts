import type { Point } from './types';

/** Helpers for authoring hole geometry. */

export function rect(x: number, y: number, w: number, h: number): Point[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

/** Rectangle from two corners. */
export function box(x1: number, y1: number, x2: number, y2: number): Point[] {
  return rect(x1, y1, x2 - x1, y2 - y1);
}

export function circle(cx: number, cy: number, r: number, segments = 48, rotation = 0): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const a = rotation + (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** A thin solid bar between two points, for walls that need thickness. */
export function bar(x1: number, y1: number, x2: number, y2: number, thickness = 16): Point[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (thickness / 2);
  const ny = (dx / len) * (thickness / 2);
  return [
    [x1 + nx, y1 + ny],
    [x2 + nx, y2 + ny],
    [x2 - nx, y2 - ny],
    [x1 - nx, y1 - ny],
  ];
}
