import * as ex from 'excalibur';
import { HOLLY } from '../holes/shapes';
import type { Point } from '../holes/types';

/**
 * Hole 8, Deck the Holes: giant holly leaves adrift in space, wormholes ringed with holly wreaths,
 * and bunches of berries. Leaf outlines come from `hollyLeaf` in shapes.ts: point 0 is the stem,
 * point `HOLLY.perSide` the tip, with a spine every `perSide / bays` points along each side.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const GREEN = { light: '#4fae63', mid: '#22733f', dark: '#134a28', deep: '#0b3119', vein: '#8fd08a' };
const BERRY = { light: '#ff6b6b', mid: '#d62839', dark: '#8c1020' };
/** Bow colors, one per pair of wreaths. */
export const WREATH_BOWS = ['#d62839', '#e8b730', '#5b9be0'];

function rand32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function trace(ctx: Ctx, pts: Point[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Where a leaf's parts are, read back from its outline. */
function anatomy(pts: Point[]) {
  const n = HOLLY.perSide;
  const stem = pts[0];
  const tip = pts[n];
  const len = Math.hypot(tip[0] - stem[0], tip[1] - stem[1]);
  const ux = (tip[0] - stem[0]) / len;
  const uy = (tip[1] - stem[1]) / len;
  const along = (t: number): Point => [stem[0] + ux * len * t, stem[1] + uy * len * t];
  const step = n / HOLLY.bays;
  const spines: { at: Point; t: number }[] = [];
  for (let k = 1; k < HOLLY.bays; k++) {
    const i = Math.round(k * step);
    spines.push({ at: pts[i], t: i / n }, { at: pts[2 * n - i], t: i / n });
  }
  return { stem, tip, len, ux, uy, along, spines };
}

/** A thin, dark edge below the leaf, so it reads as a leaf floating rather than a flat shape. Draw before the surface. */
export function drawLeafUnderside(ctx: Ctx, pts: Point[]) {
  for (let dy = 7; dy > 0; dy--) {
    ctx.save();
    ctx.translate(0, dy);
    trace(ctx, pts);
    ctx.fillStyle = dy > 4 ? GREEN.deep : GREEN.dark;
    ctx.fill();
    ctx.restore();
  }
}

/** The leaf's glossy top: lighter along the midrib, veins out to each spine, and a sheen. Clipped to the leaf. */
export function drawLeafSurface(ctx: Ctx, pts: Point[]) {
  const a = anatomy(pts);
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  // Darker toward the edges: the leaf curls up a little from its midrib.
  const [mx, my] = a.along(0.5);
  const body = ctx.createRadialGradient(mx, my, 10, mx, my, a.len * 0.55);
  body.addColorStop(0, '#1d6a37');
  body.addColorStop(0.6, '#155a2e');
  body.addColorStop(1, '#0e4222');
  ctx.fillStyle = body;
  ctx.fillRect(mx - a.len, my - a.len, a.len * 2, a.len * 2);

  ctx.lineCap = 'round';
  // Side veins, curving from the midrib out toward each spine
  for (const s of a.spines) {
    const [bx, by] = a.along(Math.max(0.04, s.t - 0.1));
    const [cx, cy] = a.along(s.t);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx, cy, s.at[0] * 0.88 + cx * 0.12, s.at[1] * 0.88 + cy * 0.12);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(143, 208, 138, 0.18)';
    ctx.stroke();
  }
  // Midrib
  const [sx, sy] = a.along(0);
  const [tx, ty] = a.along(0.97);
  const rib = ctx.createLinearGradient(sx, sy, tx, ty);
  rib.addColorStop(0, 'rgba(170, 220, 140, 0.6)');
  rib.addColorStop(1, 'rgba(170, 220, 140, 0.15)');
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.lineWidth = 5;
  ctx.strokeStyle = rib;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(230, 255, 210, 0.35)';
  ctx.stroke();

  // Wax sheen: a broad soft highlight on the upper-left half
  const nx = -a.uy;
  const ny = a.ux;
  const side = nx + ny < 0 ? 1 : -1; // whichever side faces the upper left
  const [gx, gy] = a.along(0.42);
  const hx = gx + nx * side * 35;
  const hy = gy + ny * side * 35;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(a.uy, a.ux));
  const sheen = ctx.createRadialGradient(0, 0, 0, 0, 0, a.len * 0.3);
  sheen.addColorStop(0, 'rgba(230, 255, 230, 0.16)');
  sheen.addColorStop(1, 'rgba(230, 255, 230, 0)');
  ctx.scale(1, 0.3);
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(0, 0, a.len * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** The leaf's edge: a raised, lighter margin, sharp spines, and the stalk. */
export function drawHollyRim(ctx: Ctx, pts: Point[]) {
  const a = anatomy(pts);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Stalk
  const [sx, sy] = a.stem;
  ctx.beginPath();
  ctx.moveTo(sx + a.ux * 6, sy + a.uy * 6);
  ctx.quadraticCurveTo(sx - a.ux * 22 + a.uy * 8, sy - a.uy * 22 - a.ux * 8, sx - a.ux * 38 + a.uy * 4, sy - a.uy * 38 - a.ux * 4);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#5a6b2a';
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(200, 220, 140, 0.5)';
  ctx.stroke();

  // Spines: sharp points sticking out of the edge, raked toward the tip.
  const spine = (p: Point, out: [number, number], size: number) => {
    const [px, py] = p;
    const fx = out[0] * 0.75 + a.ux * 0.55;
    const fy = out[1] * 0.75 + a.uy * 0.55;
    const tx = -out[1];
    const ty = out[0];
    ctx.beginPath();
    ctx.moveTo(px + tx * 5, py + ty * 5);
    ctx.lineTo(px + fx * size, py + fy * size);
    ctx.lineTo(px - tx * 5, py - ty * 5);
    ctx.closePath();
    ctx.fillStyle = GREEN.mid;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GREEN.light;
    ctx.stroke();
  };
  for (const s of a.spines) {
    const [cx, cy] = a.along(s.t);
    const d = Math.hypot(s.at[0] - cx, s.at[1] - cy) || 1;
    spine(s.at, [(s.at[0] - cx) / d, (s.at[1] - cy) / d], 20);
  }
  // The tip's own spine, straight out
  {
    const [px, py] = a.tip;
    ctx.beginPath();
    ctx.moveTo(px - a.uy * 5 - a.ux * 4, py + a.ux * 5 - a.uy * 4);
    ctx.lineTo(px + a.ux * 22, py + a.uy * 22);
    ctx.lineTo(px + a.uy * 5 - a.ux * 4, py - a.ux * 5 - a.uy * 4);
    ctx.closePath();
    ctx.fillStyle = GREEN.mid;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GREEN.light;
    ctx.stroke();
  }

  // Raised margin: dark outer line, light rolled edge, a fine highlight on top.
  trace(ctx, pts);
  ctx.lineWidth = 8;
  ctx.strokeStyle = GREEN.dark;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#2f8048';
  ctx.stroke();
  ctx.save();
  ctx.translate(-1, -1.5);
  trace(ctx, pts);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(210, 255, 200, 0.55)';
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Berries

function berry(ctx: Ctx, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, BERRY.light);
  g.addColorStop(0.5, BERRY.mid);
  g.addColorStop(1, BERRY.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.18, -0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 10, 10, 0.6)'; // the little dark star where the flower was
  ctx.beginPath();
  ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.12, 0, TAU);
  ctx.fill();
}

/** A small holly leaf: pointed, with a couple of spines a side. */
function sprigLeaf(ctx: Ctx, x: number, y: number, angle: number, size: number, shade: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size * 0.3, -size * 0.28);
  ctx.lineTo(size * 0.42, -size * 0.18);
  ctx.lineTo(size * 0.62, -size * 0.3);
  ctx.lineTo(size * 0.75, -size * 0.14);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * 0.75, size * 0.14);
  ctx.lineTo(size * 0.62, size * 0.3);
  ctx.lineTo(size * 0.42, size * 0.18);
  ctx.lineTo(size * 0.3, size * 0.28);
  ctx.closePath();
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(10, 40, 20, 0.6)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size * 0.08, 0);
  ctx.lineTo(size * 0.9, 0);
  ctx.strokeStyle = 'rgba(170, 230, 150, 0.45)';
  ctx.stroke();
  ctx.restore();
}

/** A bumper: a bunch of three glossy holly berries on a pair of leaves. */
export function berries(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 20);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const turn = seed * 1.3;
      sprigLeaf(ctx, c, c, turn + 0.6, radius * 1.45, GREEN.mid);
      sprigLeaf(ctx, c, c, turn + 2.6, radius * 1.35, '#1c6236');
      const r = radius * 0.5;
      const spots: Point[] = [
        [c - r * 0.85, c + r * 0.45],
        [c + r * 0.85, c + r * 0.45],
        [c, c - r * 0.8],
      ];
      for (const [x, y] of spots) berry(ctx, x, y, r);
    },
  });
}

// ---------------------------------------------------------------------------
// Wreaths and wormholes

export const WREATH_RADIUS = 31;

/** A holly wreath round a wormhole, with a bow on its front (the way a ball comes out). */
export function drawWreath(ctx: Ctx, x: number, y: number, bow: string, facing: number | undefined, seed: number) {
  const rand = rand32(seed * 31 + 5);
  const R = WREATH_RADIUS;
  ctx.save();
  ctx.translate(x, y);
  // Soft shadow under the ring
  ctx.beginPath();
  ctx.arc(4, 6, R + 2, 0, TAU);
  ctx.arc(4, 6, R - 14, 0, TAU, true);
  ctx.fillStyle = 'rgba(5, 20, 10, 0.35)';
  ctx.fill();
  // Leaves all round, two layers
  const count = 16;
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < count; i++) {
      const a = ((i + layer * 0.5) / count) * TAU + rand() * 0.15;
      const r = R - 8 + (layer ? -2 : 3);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      const lean = a + Math.PI / 2 + (rand() - 0.5) * 0.8 + (layer ? 0.5 : -0.5);
      sprigLeaf(ctx, px - Math.cos(lean) * 7, py - Math.sin(lean) * 7, lean, 16 + rand() * 4, layer ? GREEN.mid : '#1a5d33');
    }
  }
  // Berries in bunches of three
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4 + rand() * 0.3;
    const bx = Math.cos(a) * (R - 8);
    const by = Math.sin(a) * (R - 8);
    berry(ctx, bx - 3, by + 1, 3.6);
    berry(ctx, bx + 3, by + 1, 3.6);
    berry(ctx, bx, by - 3.5, 3.6);
  }
  // The bow on the front, its tails streaming out the way the ball will come out
  if (facing !== undefined) {
    const f = (facing * Math.PI) / 180;
    ctx.rotate(f);
    ctx.translate(R - 4, 0);
    const tail = (side: number) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(10, side * 4, 20, side * 9);
      ctx.lineTo(17, side * 13);
      ctx.quadraticCurveTo(9, side * 8, 0, side * 2.5);
      ctx.closePath();
      ctx.fillStyle = bow;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.stroke();
    };
    tail(1);
    tail(-1);
    const loop = (side: number) => {
      ctx.beginPath();
      ctx.ellipse(-2, side * 7, 5, 8, side * 0.5, 0, TAU);
      ctx.fillStyle = bow;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.stroke();
    };
    loop(1);
    loop(-1);
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fillStyle = bow;
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(-1, -1, 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The wormhole inside a wreath: a dark swirl with a glint of the far side. Turn it slowly. */
export function wormhole(tint: string): ex.Canvas {
  const R = WREATH_RADIUS - 9;
  const size = R * 2 + 4;
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(c, c, 0, c, c, R);
      g.addColorStop(0, '#000000');
      g.addColorStop(0.55, '#120a2a');
      g.addColorStop(1, '#2b1c55');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.fill();
      // Spiral arms, tinted with the pair's bow color
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const a = (arm / 3) * TAU + t * 3.2;
          const r = R * (0.95 - t * 0.85);
          const px = c + Math.cos(a) * r;
          const py = c + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 2;
        ctx.strokeStyle = tint;
        ctx.globalAlpha = 0.45;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const rand = rand32(R);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < 7; i++) {
        const a = rand() * TAU;
        const r = rand() * R * 0.8;
        ctx.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 1.3, 1.3);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Around the course

/** Sprigs of holly drifting in space round the leaves. */
export function hollySurroundings(ctx: Ctx) {
  const sprigs: [number, number, number, number][] = [
    [70, 150, 0.4, 0.9],
    [1180, 150, 2.4, 1],
    [1210, 330, -0.8, 0.7],
    [560, 660, 2.9, 0.8],
    [80, 330, -2.2, 0.6],
  ];
  for (const [x, y, turn, s] of sprigs) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    sprigLeaf(ctx, x, y, turn, 46 * s, '#1c6236');
    sprigLeaf(ctx, x, y, turn + 1.9, 42 * s, GREEN.mid);
    ctx.globalAlpha = 0.7;
    berry(ctx, x - 4 * s, y + 3 * s, 6 * s);
    berry(ctx, x + 5 * s, y + 2 * s, 6 * s);
    berry(ctx, x, y - 6 * s, 6 * s);
    ctx.restore();
  }
}
