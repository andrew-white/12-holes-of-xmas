import { STOCKING } from '../holes/hole09-coal-in-one';
import type { Point } from '../holes/types';

/**
 * Hole 9, Coal in One: a giant cream knitted stocking with a fur cuff, green heel and toe, and red
 * Fair Isle bands, drifting in space with a few more stockings (coal poking out of each).
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const KNIT = { cream: '#ece0c6', shade: '#c9b48f', red: '#b8283a', redDark: '#8a1a2a', green: '#2f7a46', greenDark: '#1f5a32' };

function trace(ctx: Ctx, pts: Point[], closed = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (closed) ctx.closePath();
}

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

/** The fabric's thickness, showing under its edge. Draw before the surface. */
export function drawStockingUnderside(ctx: Ctx, pts: Point[]) {
  for (let dy = 6; dy > 0; dy--) {
    ctx.save();
    ctx.translate(0, dy);
    trace(ctx, pts);
    ctx.fillStyle = dy > 3 ? '#6e5a40' : '#9c8562';
    ctx.fill();
    ctx.restore();
  }
}

/** Rows of knit stitches: little V's running along the leg toward the toe, then up the foot. */
function stitches(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, up: boolean, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const along = 7;
  const across = 9;
  if (!up) {
    for (let y = y0; y < y1; y += across) {
      for (let x = x0; x < x1; x += along) {
        ctx.moveTo(x, y - 3);
        ctx.lineTo(x + 4, y);
        ctx.lineTo(x, y + 3);
      }
    }
  } else {
    for (let x = x0; x < x1; x += across) {
      for (let y = y1; y > y0; y -= along) {
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x, y - 4);
        ctx.lineTo(x + 3, y);
      }
    }
  }
  ctx.stroke();
}

/** A Fair Isle band across the leg: red, edged in green, with a row of little cream snowflakes. */
function fairIsle(ctx: Ctx, x0: number, x1: number) {
  const w = x1 - x0;
  ctx.fillStyle = KNIT.red;
  ctx.fillRect(x0, 300, w, 400);
  ctx.fillStyle = KNIT.green;
  ctx.fillRect(x0, 300, 5, 400);
  ctx.fillRect(x1 - 5, 300, 5, 400);
  // Snowflakes down the middle of the band
  const cx = (x0 + x1) / 2;
  ctx.strokeStyle = 'rgba(245, 236, 215, 0.9)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const { legTop, legBottom } = STOCKING;
  for (let y = (legTop + legBottom) / 2 - 64; y <= legBottom - 10; y += 32) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 9, y - Math.sin(a) * 9);
      ctx.lineTo(cx + Math.cos(a) * 9, y + Math.sin(a) * 9);
      ctx.stroke();
    }
  }
  // Little zigzags between the snowflakes and the edges
  ctx.strokeStyle = 'rgba(245, 236, 215, 0.55)';
  ctx.lineWidth = 1.5;
  for (const zx of [x0 + 9, x1 - 9]) {
    ctx.beginPath();
    for (let y = 380, i = 0; y < 620; y += 6, i++) ctx.lineTo(zx + (i % 2 ? 3 : -3), y);
    ctx.stroke();
  }
}

/** The stocking's surface, clipped to it already: knit, bands, green heel and toe, and the fur cuff. */
export function drawStockingKnit(ctx: Ctx) {
  const { cuffEnd, legTop, legBottom, bands, footLeft, footRight, heel, toePatch } = STOCKING;
  ctx.save();
  // Warm shading: a little darker toward the edges of the leg
  const leg = ctx.createLinearGradient(0, legTop, 0, legBottom);
  leg.addColorStop(0, 'rgba(120, 90, 50, 0.12)');
  leg.addColorStop(0.3, 'rgba(120, 90, 50, 0)');
  leg.addColorStop(0.7, 'rgba(120, 90, 50, 0)');
  leg.addColorStop(1, 'rgba(120, 90, 50, 0.16)');
  ctx.fillStyle = leg;
  ctx.fillRect(cuffEnd, legTop, footLeft - cuffEnd, legBottom - legTop);

  for (const [x0, x1] of bands) fairIsle(ctx, x0, x1);

  // Green toe and heel
  ctx.fillStyle = KNIT.green;
  ctx.beginPath();
  ctx.moveTo(footLeft - 10, toePatch + 4);
  ctx.quadraticCurveTo((footLeft + footRight) / 2, toePatch + 30, footRight + 10, toePatch + 4);
  ctx.lineTo(footRight + 10, 150);
  ctx.lineTo(footLeft - 10, 150);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(footRight + 10, heel.cy - 25);
  ctx.quadraticCurveTo(heel.cx + 10, heel.cy, heel.cx - 75, heel.cy + 140);
  ctx.lineTo(footRight + 10, heel.cy + 160);
  ctx.closePath();
  ctx.fill();

  // Stitches everywhere, faint, so it reads as knit without getting busy
  stitches(ctx, cuffEnd, footLeft, legTop - 5, legBottom + 10, false, 'rgba(90, 60, 30, 0.13)');
  stitches(ctx, footLeft, footRight + 6, 180, 600, true, 'rgba(90, 60, 30, 0.13)');

  // The fur cuff: soft white tufts, with a shadow cast onto the leg
  const shadow = ctx.createLinearGradient(cuffEnd, 0, cuffEnd + 16, 0);
  shadow.addColorStop(0, 'rgba(60, 40, 20, 0.35)');
  shadow.addColorStop(1, 'rgba(60, 40, 20, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(cuffEnd, 400, 16, 180);
  ctx.fillStyle = '#f6f4ef';
  ctx.fillRect(100, 360, cuffEnd - 100, 260);
  const rand = rand32(9);
  for (let i = 0; i < 260; i++) {
    const x = 110 + rand() * (cuffEnd - 105);
    const y = 370 + rand() * 240;
    const r = 7 + rand() * 9;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    g.addColorStop(0.7, 'rgba(240, 238, 232, 0.5)');
    g.addColorStop(1, 'rgba(200, 196, 190, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  // Fluffy edge where the cuff meets the leg
  for (let y = 384; y < 600; y += 11) {
    const r = 9 + ((y * 7) % 5);
    ctx.fillStyle = 'rgba(200, 196, 188, 0.6)';
    ctx.beginPath();
    ctx.arc(cuffEnd + 2, y + 3, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#faf9f6';
    ctx.beginPath();
    ctx.arc(cuffEnd, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A rolled fur trim: a row of soft white puffs along the line. */
export function drawFurWall(ctx: Ctx, pts: Point[]) {
  ctx.save();
  const [[ax, ay], [bx, by]] = [pts[0], pts[pts.length - 1]];
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(len / 9);
  const rand = rand32(3);
  for (const pass of [0, 1]) {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx - ax) * t + (rand() - 0.5) * 4;
      const y = ay + (by - ay) * t;
      const r = 10 + rand() * 3;
      if (pass === 0) {
        ctx.fillStyle = 'rgba(30, 20, 40, 0.35)';
        ctx.beginPath();
        ctx.arc(x + 4, y + 6, r, 0, TAU);
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.75, '#ecebe7');
        g.addColorStop(1, '#c8c4bd');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** A ribbed green edge: a raised band with knit ribs across it. */
export function drawKnitWall(ctx: Ctx, pts: Point[]) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let dy = 6; dy > 0; dy--) {
    ctx.save();
    ctx.translate(0, dy);
    trace(ctx, pts, false);
    ctx.lineWidth = 14;
    ctx.strokeStyle = KNIT.greenDark;
    ctx.stroke();
    ctx.restore();
  }
  trace(ctx, pts, false);
  ctx.lineWidth = 14;
  ctx.strokeStyle = KNIT.green;
  ctx.stroke();
  // Ribs: short strokes across the band, every few pixels along it
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(15, 50, 25, 0.55)';
  ctx.beginPath();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let d = 0; d < len; d += 6) {
      const x = ax + ((bx - ax) * d) / len;
      const y = ay + ((by - ay) * d) / len;
      ctx.moveTo(x - nx * 5, y - ny * 5);
      ctx.lineTo(x + nx * 5, y + ny * 5);
    }
  }
  ctx.stroke();
  // Light along the top
  ctx.translate(-1, -2);
  trace(ctx, pts, false);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(170, 230, 180, 0.45)';
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Around the course

/** A little stocking, cuff at (0,0), leg down and foot to the right, with coal poking out of the top. */
function smallStocking(ctx: Ctx, x: number, y: number, s: number, turn: number, body: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(s, s);
  // Coal peeking out
  ctx.fillStyle = '#1d1a22';
  for (const [cx, cy, r] of [[-8, -8, 9], [6, -10, 8], [-1, -14, 7]] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(160, 150, 180, 0.6)';
  ctx.fillRect(4, -14, 3, 2);
  // Leg and foot
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.lineTo(16, 48);
  ctx.quadraticCurveTo(16, 56, 26, 58);
  ctx.lineTo(40, 60);
  ctx.quadraticCurveTo(52, 64, 48, 76);
  ctx.quadraticCurveTo(44, 84, 30, 82);
  ctx.lineTo(0, 80);
  ctx.quadraticCurveTo(-16, 78, -16, 62);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.stroke();
  // Band and cuff
  ctx.fillStyle = 'rgba(245, 236, 215, 0.8)';
  ctx.fillRect(-16, 26, 32, 5);
  ctx.fillStyle = '#f6f4ef';
  ctx.beginPath();
  ctx.roundRect(-19, -2, 38, 14, 6);
  ctx.fill();
  ctx.restore();
}

/** Fur puffs along the cuff's outside edges, so it's fluffy rather than a box. Drawn under the course. */
function cuffFluff(ctx: Ctx) {
  const { cuffEnd } = STOCKING;
  const edge: Point[] = [];
  for (let x = 128; x <= cuffEnd; x += 10) edge.push([x, 380], [x, 600]);
  for (let y = 386; y <= STOCKING.legTop; y += 8) edge.push([cuffEnd, y]);
  for (let y = STOCKING.legBottom; y <= 596; y += 8) edge.push([cuffEnd, y]);
  const rand = rand32(21);
  const puffs = edge.map(([x, y]) => [x + (rand() - 0.5) * 3, y + (rand() - 0.5) * 3, 9 + rand() * 4] as const);
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 30, 0.4)';
  for (const [x, y, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + 4, y + 6, r, 0, TAU);
    ctx.fill();
  }
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, '#ecebe7');
    g.addColorStop(1, '#c8c4bd');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function stockingSurroundings(ctx: Ctx) {
  cuffFluff(ctx);

  // The big stocking's hanging loop, off the top corner of its cuff
  ctx.save();
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a1a2a';
  ctx.beginPath();
  ctx.moveTo(128, 392);
  ctx.bezierCurveTo(60, 360, 60, 300, 100, 290);
  ctx.bezierCurveTo(140, 282, 150, 340, 140, 388);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 200, 200, 0.35)';
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.55;
  smallStocking(ctx, 300, 150, 1, -0.25, KNIT.red);
  smallStocking(ctx, 650, 200, 0.8, 0.35, KNIT.green);
  smallStocking(ctx, 1225, 90, 0.75, -0.5, KNIT.red);
  smallStocking(ctx, 1000, 640, 0.7, 1.2, KNIT.green);
  ctx.restore();
}
