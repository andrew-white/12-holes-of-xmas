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

const RAD = Math.PI / 180;

/** A point at `angle` degrees (0 = right, 90 = down) and distance `r` from a center. */
export function polar(cx: number, cy: number, r: number, angle: number): Point {
  return [cx + Math.cos(angle * RAD) * r, cy + Math.sin(angle * RAD) * r];
}

/** A `long` x `deep` box centered `r` out from a center at `angle` degrees, its long side tangent to the circle. */
export function ringBox(cx: number, cy: number, r: number, angle: number, long: number, deep: number): Point[] {
  const ux = Math.cos(angle * RAD); // outward
  const uy = Math.sin(angle * RAD);
  const tx = -uy; // along the ring
  const ty = ux;
  const [mx, my] = polar(cx, cy, r, angle);
  return [
    [mx - ux * (deep / 2) - tx * (long / 2), my - uy * (deep / 2) - ty * (long / 2)],
    [mx - ux * (deep / 2) + tx * (long / 2), my - uy * (deep / 2) + ty * (long / 2)],
    [mx + ux * (deep / 2) + tx * (long / 2), my + uy * (deep / 2) + ty * (long / 2)],
    [mx + ux * (deep / 2) - tx * (long / 2), my + uy * (deep / 2) - ty * (long / 2)],
  ];
}

/** An open arc of a circle from angle `a0` to `a1` (degrees), as a polyline. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number, step = 5): Point[] {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => polar(cx, cy, r, a0 + ((a1 - a0) * i) / n));
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, segments = 72): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** How a holly leaf outline is built: points per side, and how many scalloped bays between the spines. */
export const HOLLY = { perSide: 60, bays: 5, bayDepth: 11 };

export interface Leaf {
  center: Point;
  length: number;
  width: number;
  /** Which way the tip points, in degrees (0 = right, 90 = down). */
  angle: number;
}

/** Half the leaf's width at `t` (0 = stem, 1 = tip), before the bays are cut in. */
const leafHalf = (leaf: Leaf, t: number) => (leaf.width / 2) * Math.pow(Math.sin(Math.PI * t), 0.55);

/** A point on a leaf: `u` runs stem (-1) to tip (1) along the midrib, `v` across, as a share of its half-width there. */
export function onLeaf(leaf: Leaf, u: number, v: number): Point {
  const t = (u + 1) / 2;
  const x = (u * leaf.length) / 2;
  const y = v * leafHalf(leaf, t);
  const a = (leaf.angle * Math.PI) / 180;
  return [leaf.center[0] + x * Math.cos(a) - y * Math.sin(a), leaf.center[1] + x * Math.sin(a) + y * Math.cos(a)];
}

/**
 * A holly leaf's outline: pointed at both ends, with shallow scalloped bays between its spines.
 * Point 0 is the stem and point `HOLLY.perSide` the tip; the spines sit every `perSide / bays` points on each side.
 */
export function hollyLeaf(leaf: Leaf): Point[] {
  const { perSide: n, bays, bayDepth } = HOLLY;
  const side = (i: number, sign: number): Point => {
    const t = i / n;
    const half = leafHalf(leaf, t);
    const bay = bayDepth * Math.min(1, half / 40) * Math.sin(Math.PI * ((t * bays) % 1));
    const v = half > 0 ? (sign * (half - bay)) / half : 0;
    return onLeaf(leaf, t * 2 - 1, v);
  };
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) out.push(side(i, 1));
  for (let i = n - 1; i >= 1; i--) out.push(side(i, -1));
  return out;
}
