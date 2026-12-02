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

/** A soft-edged blob, for snowdrifts. `seed` varies the outline. */
export function drift(cx: number, cy: number, rx: number, ry: number, seed = 1): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const wobble = 1 + 0.07 * Math.sin(a * 5 + seed) + 0.04 * Math.sin(a * 9 + seed * 2.3);
    pts.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
  }
  return pts;
}

/** A band of snow across a lane, from x1 to x2, with wavy left and right edges. */
export function driftBand(x1: number, x2: number, y1: number, y2: number, seed = 1): Point[] {
  const edge = (x: number, phase: number): Point[] =>
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      return [x + 9 * Math.sin(t * 9 + phase) + 4 * Math.sin(t * 21 + phase * 2), y1 + (y2 - y1) * t];
    });
  return [...edge(x1, seed), ...edge(x2, seed + 2).reverse()];
}
