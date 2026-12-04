import * as ex from 'excalibur';
import { drawLine, lineWidth } from './lettering';
import { drawFloor, drawSurroundings } from './scenery';
import type { HoleDef, PlanetTheme, Point, WallStyle, ZoneDef } from '../holes/types';
import { hillHeight } from '../course/world';
import { drawCocoa, drawLipShadow, drawMugBody, drawMugLip, drawSpoon, drawSpoonBowl, mugOf } from './mug';
import { drawBough, drawTinselWall } from './tree';
import { mapRing, paintOrnamentScene } from './mapOrnaments';
import { drawFurWall, drawKnitWall, drawStockingKnit, drawStockingUnderside } from './stocking';
import { drawHollyRim, drawLeafSurface, drawLeafUnderside, drawWreath, WREATH_BOWS, WREATH_RADIUS } from './holly';

/**
 * All art is drawn procedurally with the 2D canvas API and wrapped in
 * Excalibur `Canvas` graphics. No image assets to wait on during the jam;
 * swap in sprites later if there's time.
 */

export const VIEW_W = 1280;
export const VIEW_H = 720;
const TAU = Math.PI * 2;

export const CHIMNEY_COLORS = ['#ff6b7f', '#6bffb0', '#6bc5ff', '#ffd96b'];

function tracePolygon(ctx: CanvasRenderingContext2D, pts: Point[], closed = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
}

/** Darken (f < 0) or lighten (f > 0) a "#rrggbb" color. */
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

/** Seeded RNG so procedural details are identical every load. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Bounding box of points, padded. */
function bounds(pts: Point[], pad: number) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs) - pad);
  const y = Math.floor(Math.min(...ys) - pad);
  return { x, y, w: Math.ceil(Math.max(...xs) + pad) - x, h: Math.ceil(Math.max(...ys) + pad) - y };
}

// ---------------------------------------------------------------------------
// Backgrounds and course
// ---------------------------------------------------------------------------

export function nebulae(seed: number): ex.Canvas {
  return new ex.Canvas({
    width: VIEW_W,
    height: VIEW_H,
    cache: true,
    draw: (ctx) => {
      const rand = mulberry32(seed);
      const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      bg.addColorStop(0, '#070a1f');
      bg.addColorStop(1, '#120a24');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Soft nebulae in Christmas red and green.
      const nebulae: [number, number, number, string][] = [
        [rand() * 400, rand() * 300, 320, 'rgba(40, 160, 90, 0.16)'],
        [900 + rand() * 300, 450 + rand() * 250, 380, 'rgba(200, 40, 70, 0.14)'],
        [500 + rand() * 300, 200 + rand() * 300, 260, 'rgba(90, 80, 200, 0.10)'],
      ];
      for (const [x, y, r, c] of nebulae) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    },
  });
}

/** One screen-sized, see-through layer of stars. */
export function starLayer(seed: number, count: number, size: number, alpha: number): ex.Canvas {
  return new ex.Canvas({
    width: VIEW_W,
    height: VIEW_H,
    cache: true,
    draw: (ctx) => {
      const rand = mulberry32(seed);
      for (let i = 0; i < count; i++) {
        // Stay clear of the side edges so the layer tiles without cut-off stars.
        const x = 4 + rand() * (VIEW_W - 8);
        const y = rand() * VIEW_H;
        ctx.globalAlpha = alpha * (0.5 + rand() * 0.5);
        ctx.fillStyle = rand() < 0.15 ? '#ffe9a8' : '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, size * (0.5 + rand() * 0.5), 0, TAU);
        ctx.fill();
      }
    },
  });
}

/** A bright four-pointed star for twinkling. */
export function sparkle(): ex.Canvas {
  return new ex.Canvas({
    width: 24,
    height: 24,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 11);
      g.addColorStop(0, 'rgba(255, 244, 214, 0.55)');
      g.addColorStop(1, 'rgba(255, 244, 214, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 24, 24);
      ctx.fillStyle = '#fffaf0';
      star(ctx, 12, 12, 11, 1.8, 4);
      ctx.fill();
    },
  });
}

/** Fill the current clip region with the planet's surface pattern. */
function drawPattern(ctx: CanvasRenderingContext2D, theme: PlanetTheme, w: number, h: number, seed: number) {
  const rand = mulberry32(seed);
  ctx.fillStyle = theme.surfaceAccent;
  ctx.strokeStyle = theme.surfaceAccent;
  switch (theme.pattern) {
    case 'stripes':
      ctx.lineWidth = 18;
      for (let x = -h; x < w + h; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
      break;
    case 'dots':
      for (let y = 0; y < h; y += 40) {
        for (let x = (y / 40) % 2 === 0 ? 0 : 20; x < w; x += 40) {
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, TAU);
          ctx.fill();
        }
      }
      break;
    case 'speckle':
      for (let i = 0; i < (w * h) / 900; i++) {
        ctx.globalAlpha = 0.3 + rand() * 0.7;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 1 + rand() * 3.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'bricks':
      ctx.lineWidth = 2;
      for (let y = 0, row = 0; y < h; y += 26, row++) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        for (let x = row % 2 ? 0 : 36; x < w; x += 72) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 26);
          ctx.stroke();
        }
      }
      break;
    case 'bands':
      for (let y = 0; y < h; y += 70) {
        ctx.globalAlpha = 0.5 + rand() * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 40) ctx.lineTo(x, y + Math.sin(x / 90 + y) * 8);
        ctx.lineTo(w, y + 26);
        for (let x = w; x >= 0; x -= 40) ctx.lineTo(x, y + 26 + Math.sin(x / 70 + y) * 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'planks':
      // Floorboards: staggered joints, a little grain, and nail heads
      for (let y = 0, row = 0; y < h; y += 38, row++) {
        ctx.globalAlpha = 0.18 + rand() * 0.5;
        ctx.fillRect(0, y, w, 38);
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          const gx = rand() * w;
          const gy = y + 6 + rand() * 26;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + 40, gy + (rand() - 0.5) * 6, gx + 60 + rand() * 60, gy);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(30, 15, 5, 0.45)';
        ctx.fillRect(0, y, w, 2);
        for (let x = (row % 2) * 110 + rand() * 60; x < w; x += 220) {
          ctx.fillRect(x, y, 2, 38);
          for (const ny of [9, 29]) {
            ctx.beginPath();
            ctx.arc(x - 6, y + ny, 1.6, 0, TAU);
            ctx.arc(x + 8, y + ny, 1.6, 0, TAU);
            ctx.fill();
          }
        }
        ctx.fillStyle = theme.surfaceAccent;
      }
      break;
    case 'grid':
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 10;
      for (let x = 0; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
  }
}

/** How tall walls stand, in px. Their side faces are drawn this far below the top. */
const WALL_HEIGHT = 9;
/** How thick the floating slab of ground looks. */
const SLAB_DEPTH = 20;
/** Where shadows fall, relative to the object: the light comes from the upper left. */
const SHADOW_X = 8;
const SHADOW_Y = 12;

function perimeter(pts: Point[], closed: boolean) {
  let sum = 0;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    sum += Math.hypot(bx - ax, by - ay);
  }
  return sum;
}

const wallWidth = (style: WallStyle) =>
  style === 'gingerbread' || style === 'fur' ? 20 : style === 'gift' || style === 'blocks' || style === 'cottage' || style === 'spoon' ? 3 : style === 'picket' ? 5 : 14;
const wallHeight = (style: WallStyle) => (style === 'gift' || style === 'blocks' ? 16 : WALL_HEIGHT);

/**
 * Draw only the blurred shadow of whatever `paint` draws. (Canvas `filter: blur` doesn't work in
 * every Safari, so the real shape is painted far off-screen and only its shadow lands here.)
 */
function softShadow(ctx: CanvasRenderingContext2D, dx: number, dy: number, blur: number, alpha: number, paint: () => void) {
  const away = 5000;
  ctx.save();
  ctx.shadowColor = `rgba(10, 6, 24, ${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = away + dx;
  ctx.shadowOffsetY = dy;
  ctx.translate(-away, 0);
  ctx.strokeStyle = ctx.fillStyle = '#000';
  paint();
  ctx.restore();
}

/** A wall's soft shadow on the ground. */
function drawWallShadow(ctx: CanvasRenderingContext2D, pts: Point[], closed: boolean, fill: boolean, style: WallStyle) {
  softShadow(ctx, SHADOW_X, SHADOW_Y, 10, style === 'glass' ? 0.15 : 0.36, () => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = wallWidth(style);
    tracePolygon(ctx, pts, closed);
    ctx.stroke();
    if (fill) ctx.fill();
  });
}

const BLOCK_COLORS = ['#d63a30', '#2670bf', '#b9690a', '#2c8a49'];

/** A row of wooden alphabet blocks filling a box. */
function drawBlocks(ctx: CanvasRenderingContext2D, pts: Point[], label: string) {
  const b = bounds(pts, 0);
  const vertical = b.h > b.w;
  const size = Math.min(b.w, b.h);
  const count = label.length || Math.max(1, Math.round(Math.max(b.w, b.h) / size));
  const step = Math.max(b.w, b.h) / count;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const x = vertical ? b.x : b.x + i * step;
    const y = vertical ? b.y + i * step : b.y;
    const w = vertical ? size : step;
    const h = vertical ? step : size;
    const color = BLOCK_COLORS[(i + Math.round(b.x / 100)) % BLOCK_COLORS.length];
    ctx.fillStyle = '#8a6235'; // front face
    ctx.fillRect(x, y + h, w, wallHeight('blocks'));
    ctx.fillStyle = '#e9c893'; // wooden top with a painted border
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(60, 35, 10, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.round(Math.min(w, h) * 0.52)}px ${UI_FONT}`;
    ctx.fillText(label[i] ?? '', x + w / 2, y + h / 2 + 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x + 1.5, y + 1.5, w - 3, 2);
  }
  ctx.restore();
}

const COTTAGE_LOOKS = [
  { wall: '#efe0c4', roof: '#b8322a' },
  { wall: '#dce6ee', roof: '#2e6fb0' },
  { wall: '#f1d6b4', roof: '#2f7d4f' },
  { wall: '#efe0c4', roof: '#7a4a9c' },
];

/**
 * A cottage seen from above: plaster walls with lit windows, a pitched roof under a blanket of
 * snow, and a chimney. `pts` is the footprint from `ringBox`: inner-left, inner-right, outer-right,
 * outer-left (the ridge runs along the long side).
 */
function drawCottage(ctx: CanvasRenderingContext2D, pts: Point[], seed: number) {
  const look = COTTAGE_LOOKS[seed % COTTAGE_LOOKS.length];
  const H = 17; // wall height
  const [p0, p1, , p3] = pts;
  const cx = pts.reduce((a, p) => a + p[0], 0) / 4;
  const cy = pts.reduce((a, p) => a + p[1], 0) / 4;
  const long = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const deep = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  const t: Point = [(p1[0] - p0[0]) / long, (p1[1] - p0[1]) / long];
  const u: Point = [(p3[0] - p0[0]) / deep, (p3[1] - p0[1]) / deep];
  const P = (a: number, b: number, lift = 0): Point => [cx + t[0] * a + u[0] * b, cy + t[1] * a + u[1] * b - lift];
  ctx.save();
  ctx.lineJoin = 'round';

  // Window light spilling onto the snow.
  for (const side of [-1, 1]) {
    for (const along of [-0.25, 0.25]) {
      const [x, y] = P(along * long, side * (deep / 2 + 10));
      const g = ctx.createRadialGradient(x, y + H * 0.6, 0, x, y + H * 0.6, 26);
      g.addColorStop(0, 'rgba(255, 186, 84, 0.42)');
      g.addColorStop(1, 'rgba(255, 186, 84, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 26, y + H * 0.6 - 26, 52, 52);
    }
  }

  // Walls, extruded downward like every other wall.
  for (let dy = H; dy > 0; dy--) {
    ctx.save();
    ctx.translate(0, dy);
    tracePolygon(ctx, pts);
    ctx.fillStyle = shade(look.wall, -0.1 - 0.32 * (dy / H));
    ctx.fill();
    ctx.restore();
  }
  // Windows on the faces we can see (those facing down the screen).
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const ex_ = b[0] - a[0];
    const ey = b[1] - a[1];
    const len = Math.hypot(ex_, ey);
    const nx = -ey / len; // outward normal (ringBox winds counterclockwise on screen)
    const ny = ex_ / len;
    if (ny < 0.25) continue;
    const count = len > 50 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const f = count === 1 ? 0.5 : 0.3 + 0.4 * k;
      const w = Math.min(0.13, 9 / len);
      const q = (s: number, dy: number): Point => [a[0] + ex_ * s + nx * 0.5, a[1] + ey * s + ny * 0.5 + dy];
      const quad = [q(f - w, 4), q(f + w, 4), q(f + w, 12), q(f - w, 12)];
      ctx.save();
      ctx.shadowColor = '#ffc35a';
      ctx.shadowBlur = 8;
      tracePolygon(ctx, quad);
      ctx.fillStyle = '#ffd98a';
      ctx.fill();
      ctx.restore();
      tracePolygon(ctx, quad);
      ctx.strokeStyle = shade(look.wall, -0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  tracePolygon(ctx, pts);
  ctx.strokeStyle = 'rgba(20, 8, 24, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Roof: two planes meeting at a raised ridge, overhanging the walls a little.
  const L = long / 2 + 4;
  const D = deep / 2 + 4;
  const lift = 7;
  const ridge = [P(-L, 0, lift), P(L, 0, lift)];
  const light = Math.SQRT1_2;
  for (const side of [-1, 1]) {
    const plane = [P(-L, side * D), P(L, side * D), ridge[1], ridge[0]];
    tracePolygon(ctx, plane);
    ctx.fillStyle = look.roof;
    ctx.fill();
    // Snow over all but a strip of the eaves; the plane facing the light is brighter.
    const lit = -(u[0] * side + u[1] * side) * light; // -1..1
    const snow = [P(-L + 2, side * (D - 4)), P(L - 2, side * (D - 4)), P(L - 2, 0, lift), P(-L + 2, 0, lift)];
    tracePolygon(ctx, snow);
    ctx.fillStyle = lit > 0 ? '#ffffff' : lit > -0.5 ? '#e8f0fa' : '#d3dfef';
    ctx.fill();
    // A soft, lumpy edge where the snow ends.
    ctx.fillStyle = ctx.fillStyle as string;
    for (let k = 0; k <= 6; k++) {
      const [x, y] = P(-L + 4 + ((2 * L - 8) * k) / 6, side * (D - 4));
      ctx.beginPath();
      ctx.arc(x, y, 2.6 + (k % 2) * 0.8, 0, TAU);
      ctx.fill();
    }
    tracePolygon(ctx, plane);
    ctx.strokeStyle = shade(look.roof, -0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(...ridge[0]);
  ctx.lineTo(...ridge[1]);
  ctx.strokeStyle = 'rgba(120, 140, 185, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Chimney, on the outer plane toward one end.
  const [chx, chy] = P(long * (seed % 2 ? 0.24 : -0.24), D * 0.45, lift * 0.55);
  ctx.fillStyle = '#7d2e24';
  ctx.fillRect(chx - 5, chy - 4, 10, 10);
  ctx.fillStyle = '#9c3b2e';
  ctx.fillRect(chx - 5, chy - 9, 10, 7);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(chx - 6.5, chy - 11, 13, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = '#2a1410';
  ctx.fillRect(chx - 3, chy - 9.5, 6, 3);
  ctx.restore();
}

/** A white picket fence along a path: two rails with pointed pickets standing on them. */
function drawPicket(ctx: CanvasRenderingContext2D, pts: Point[]) {
  const H = 11;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [dy, color] of [[8, '#a8987a'], [3.5, '#c9bb9b']] as const) {
    ctx.save();
    ctx.translate(0, dy);
    tracePolygon(ctx, pts, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
  // Pickets every few px, drawn top to bottom so nearer ones overlap.
  const posts: Point[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / 7.5));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) posts.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  posts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of posts) {
    ctx.fillStyle = '#d6ccb4';
    ctx.fillRect(x - 2.3, y, 4.6, H);
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath();
    ctx.moveTo(x - 2.3, y + 1.5);
    ctx.lineTo(x - 2.3, y - 1.5);
    ctx.lineTo(x, y - 4);
    ctx.lineTo(x + 2.3, y - 1.5);
    ctx.lineTo(x + 2.3, y + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 50, 40, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x - 2.3, y, 4.6, H);
  }
  ctx.restore();
}

/** A raised wall: side faces extruded downward, then a lit top. */
function drawWall(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  closed: boolean,
  fill: boolean,
  style: WallStyle,
  theme: PlanetTheme,
  label = '',
) {
  if (style === 'blocks') {
    drawBlocks(ctx, pts, label);
    return;
  }
  if (style === 'cottage') {
    drawCottage(ctx, pts, Number(label) || 0);
    return;
  }
  if (style === 'picket') {
    drawPicket(ctx, pts);
    return;
  }
  if (style === 'mug') {
    drawMugLip(ctx, mugOf(pts));
    return;
  }
  if (style === 'holly') {
    drawHollyRim(ctx, pts);
    return;
  }
  if (style === 'fur') {
    drawFurWall(ctx, pts);
    return;
  }
  if (style === 'knit') {
    drawKnitWall(ctx, pts);
    return;
  }
  if (style === 'tinsel') {
    drawTinselWall(ctx, pts);
    return;
  }
  if (style === 'spoon') {
    drawSpoon(ctx, pts);
    // The bowl is every point but the handle's two on each side.
    const bowl = pts.slice(2, -2);
    const bx = bowl.reduce((a, p) => a + p[0], 0) / bowl.length;
    const by = bowl.reduce((a, p) => a + p[1], 0) / bowl.length;
    const tip = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2];
    const angle = Math.atan2(by - tip[1], bx - tip[0]);
    const along = bowl.map(([x, y]) => Math.abs((x - bx) * Math.cos(angle) + (y - by) * Math.sin(angle)));
    const across = bowl.map(([x, y]) => Math.abs(-(x - bx) * Math.sin(angle) + (y - by) * Math.cos(angle)));
    drawSpoonBowl(ctx, bx, by, angle, Math.max(...along), Math.max(...across));
    return;
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = closed ? 'butt' : 'round';

  const width = wallWidth(style);
  // Whole stripes only, so the pattern meets itself cleanly where a loop closes.
  const length = perimeter(pts, closed);
  const dash = length / (2 * Math.max(1, Math.round(length / 24)));

  /** One slice of the wall; `dark` shades the side faces. */
  const layer = (dark: number) => {
    tracePolygon(ctx, pts, closed);
    ctx.setLineDash([]);
    switch (style) {
      case 'candy':
        if (fill) {
          ctx.fillStyle = shade(theme.wallA, dark);
          ctx.fill();
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = shade(theme.wallA, dark);
        ctx.stroke();
        ctx.save();
        ctx.lineCap = 'butt'; // round caps would swell the stripes until they merge
        ctx.setLineDash([dash, dash]);
        ctx.strokeStyle = shade(theme.wallB, dark);
        ctx.stroke();
        ctx.restore();
        break;
      case 'ribbon':
        if (fill) {
          ctx.fillStyle = shade('#e8b730', dark);
          ctx.fill();
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = shade('#ffd34d', dark);
        ctx.stroke();
        break;
      case 'glass':
        ctx.lineWidth = 12;
        ctx.strokeStyle = 'rgba(190, 225, 255, 0.55)';
        ctx.stroke();
        break;
      case 'gift':
        ctx.fillStyle = shade('#c2334d', dark);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = shade('#c2334d', dark);
        ctx.stroke();
        break;
      case 'gingerbread':
        if (fill) {
          ctx.fillStyle = shade('#e0a463', dark);
          ctx.fill();
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = shade('#e0a463', dark);
        ctx.stroke();
        break;
    }
    ctx.setLineDash([]);
  };

  if (style === 'glass') {
    layer(0);
  } else {
    const height = wallHeight(style);
    for (let dy = height; dy > 0; dy--) {
      ctx.save();
      ctx.translate(0, dy);
      layer(-0.62 + 0.2 * (1 - dy / height));
      ctx.restore();
    }
    // A thin dark edge, so the top separates from the face and the ground.
    tracePolygon(ctx, pts, closed);
    ctx.lineWidth = width + 2;
    ctx.strokeStyle = 'rgba(20, 8, 24, 0.5)';
    ctx.stroke();
    layer(0);
  }

  if (fill && style !== 'glass') {
    // Light across a solid block's top.
    const b = bounds(pts, 0);
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    g.addColorStop(1, 'rgba(20, 5, 50, 0.28)');
    tracePolygon(ctx, pts);
    ctx.fillStyle = g;
    ctx.fill();
  }

  if (style === 'gift') {
    // A lid tied up with a gold ribbon and a bow
    const b = bounds(pts, 0);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const band = Math.min(b.w, b.h) * 0.18;
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(cx - band / 2, b.y - 1, band, b.h + 2);
    ctx.fillRect(b.x - 1, cy - band / 2, b.w + 2, band);
    ctx.fillStyle = shade('#e8b730', -0.45);
    ctx.fillRect(cx - band / 2, b.y + b.h + 1, band, wallHeight(style)); // ribbon down the front
    ctx.fillStyle = '#ffe38a';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * band * 1.05, cy - band * 0.5, band * 1.05, band * 0.62, side * -0.45, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy - band * 0.2, band * 0.48, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    ctx.restore();
    return;
  }

  // Rounded top: shade the lower-right side of the tube, light the upper-left.
  ctx.lineCap = 'round';
  const sheen = (offset: number, lineWidth: number, color: string) => {
    ctx.save();
    ctx.translate(offset, offset);
    tracePolygon(ctx, pts, closed);
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  };
  if (style !== 'glass') sheen(width * 0.22, width * 0.4, 'rgba(30, 5, 30, 0.2)');
  if (style === 'gingerbread') {
    ctx.setLineDash([7, 5]);
    sheen(0, 3, '#ffffff');
    ctx.setLineDash([]);
  }
  sheen(-width * 0.17, 3, style === 'glass' ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.55)');
  ctx.restore();
}

function drawZone(ctx: CanvasRenderingContext2D, z: ZoneDef, seed: number) {
  const rand = mulberry32(seed);
  const b = bounds(z.poly, 0);
  ctx.save();
  tracePolygon(ctx, z.poly);
  ctx.clip();
  switch (z.kind) {
    case 'ice': {
      ctx.fillStyle = 'rgba(190, 235, 255, 0.8)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < (b.w * b.h) / 2500; i++) {
        const x = b.x + rand() * b.w;
        const y = b.y + rand() * b.h;
        const s = 3 + rand() * 4;
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      }
      break;
    }
    case 'snow': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Powdery lumps: a blue shadow with a white cap
      for (let i = 0; i < (b.w * b.h) / 420; i++) {
        const x = b.x + rand() * b.w;
        const y = b.y + rand() * b.h;
        const r = 4 + rand() * 9;
        ctx.fillStyle = 'rgba(120, 160, 210, 0.22)';
        ctx.beginPath();
        ctx.arc(x + 2, y + 3, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      // Rounded-over edge, so it looks piled up
      ctx.lineJoin = 'round';
      for (const [w, a] of [
        [26, 0.1],
        [16, 0.14],
        [7, 0.22],
      ]) {
        tracePolygon(ctx, z.poly);
        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(95, 140, 200, ${a})`;
        ctx.stroke();
      }
      break;
    }
    case 'tape': {
      ctx.fillStyle = 'rgba(214, 190, 140, 0.85)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 6;
      for (let x = b.x - b.h; x < b.x + b.w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, b.y);
        ctx.lineTo(x + b.h, b.y + b.h);
        ctx.stroke();
      }
      break;
    }
    case 'conveyor': {
      // The bed of the belt; the moving slats are their own actors (see beltSlat).
      ctx.fillStyle = '#23262e';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      break;
    }
  }
  ctx.restore();
  // Soft edge
  ctx.save();
  tracePolygon(ctx, z.poly);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** One slat of a conveyor belt, moving toward +x; `across` is the belt's width. Kept low contrast: it moves fast. */
export function beltSlat(length: number, across: number): ex.Canvas {
  return new ex.Canvas({
    width: Math.ceil(length),
    height: Math.ceil(across),
    cache: true,
    draw: (ctx) => {
      ctx.fillStyle = '#454a55';
      ctx.fillRect(0, 0, length, across);
      const seam = ctx.createLinearGradient(0, 0, 14, 0); // a soft seam between slats
      seam.addColorStop(0, '#383c46');
      seam.addColorStop(1, '#454a55');
      ctx.fillStyle = seam;
      ctx.fillRect(0, 0, 14, across);
      ctx.fillStyle = '#747b89'; // side rails
      ctx.fillRect(0, 0, length, 5);
      ctx.fillRect(0, across - 5, length, 5);
    },
  });
}

function drawChimney(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const s = 40;
  ctx.save();
  ctx.translate(x, y);
  // Bricks
  ctx.fillStyle = '#9c3b2e';
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = '#6e241b';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 4; row++) {
    const yy = -s / 2 + row * (s / 4);
    ctx.beginPath();
    ctx.moveTo(-s / 2, yy);
    ctx.lineTo(s / 2, yy);
    ctx.stroke();
    for (let xx = -s / 2 + (row % 2 ? 0 : 10); xx < s / 2; xx += 20) {
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, yy + s / 4);
      ctx.stroke();
    }
  }
  // Snow cap
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-s / 2 - 3, -s / 2 - 4, s + 6, 9, 4);
  ctx.fill();
  // Opening with a colored glow so pairs are readable
  const g = ctx.createRadialGradient(0, 2, 2, 0, 2, 15);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.7, '#120818');
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(-13, -11, 26, 26);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(-13, -11, 26, 26);
  ctx.restore();
}

/** Soft round shadow baked into the ground under a fixed obstacle. */
function drawDropShadow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  softShadow(ctx, SHADOW_X, SHADOW_Y, 10, 0.42, () => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  });
}

/** Soft shadow for something that moves; a capsule when `halfLength` is given. Place it with `shadowOffset`. */
export function shadow(radius: number, halfLength = 0): ex.Canvas {
  const pad = 8;
  const w = Math.ceil((radius + halfLength + pad) * 2);
  const h = Math.ceil((radius + pad) * 2);
  return new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    draw: (ctx) => {
      softShadow(ctx, 0, 0, Math.min(8, radius * 0.5), 0.42, () => {
        ctx.beginPath();
        ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, radius);
        ctx.fill();
      });
    },
  });
}

/** How far below and right of an object its shadow falls, for objects of a given radius. */
export function shadowOffset(radius: number): ex.Vector {
  const k = Math.min(1, radius / 20);
  return ex.vec(SHADOW_X * k, SHADOW_Y * k);
}

const edgeStyleOf = (hole: HoleDef): WallStyle =>
  hole.decor === 'snowglobe' ? 'glass' : hole.decor === 'mug' ? 'mug' : hole.decor === 'holly' ? 'holly' : 'candy';
/** Breakable walls are left out: they're their own actors. */
const fixedWallsOf = (hole: HoleDef) => (hole.walls ?? []).filter((w) => !w.breakable);

export function course(hole: HoleDef): ex.Canvas {
  const { theme } = hole;
  return new ex.Canvas({
    width: VIEW_W,
    height: VIEW_H,
    cache: true,
    draw: (ctx) => {
      ctx.lineJoin = 'round';

      drawSurroundings(ctx, hole.decor);
      if (hole.decor === 'mug') drawMugBody(ctx, mugOf(hole.ground[0]));
      if (hole.decor === 'snowglobe') {
        // Wooden base under the globe
        const cx = VIEW_W / 2;
        ctx.fillStyle = '#5c3a21';
        ctx.beginPath();
        ctx.moveTo(cx - 250, 600);
        ctx.lineTo(cx + 250, 600);
        ctx.lineTo(cx + 300, 700);
        ctx.lineTo(cx - 300, 700);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd34d';
        ctx.fillRect(cx - 270, 640, 540, 8);
      }

      if (hole.decor === 'holly' || hole.decor === 'tree') for (const poly of hole.ground) drawLeafUnderside(ctx, poly);
      if (hole.decor === 'stocking') for (const poly of hole.ground) drawStockingUnderside(ctx, poly);
      for (const [gi, poly] of hole.ground.entries()) {
        ctx.save();
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = 40;
        tracePolygon(ctx, poly);
        ctx.fillStyle = theme.surface;
        ctx.fill();
        ctx.restore();

        if (hole.decor !== 'snowglobe' && hole.decor !== 'mug' && hole.decor !== 'holly' && hole.decor !== 'stocking' && hole.decor !== 'tree') {
          // The slab's underside: the ground is a chunk of planet floating in space.
          ctx.lineWidth = hole.enclose === false ? 1 : 14;
          for (let dy = SLAB_DEPTH; dy > 0; dy--) {
            ctx.save();
            ctx.translate(0, dy);
            tracePolygon(ctx, poly);
            ctx.fillStyle = ctx.strokeStyle = shade(theme.surface, -0.28 - 0.4 * (dy / SLAB_DEPTH));
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          tracePolygon(ctx, poly);
          ctx.fillStyle = theme.surface;
          ctx.fill();
        }

        ctx.save();
        tracePolygon(ctx, poly);
        ctx.clip();
        if (hole.decor === 'holly') drawLeafSurface(ctx, poly);
        else if (hole.decor === 'tree') drawBough(ctx, poly, gi);
        else if (hole.decor !== 'stocking') drawPattern(ctx, theme, VIEW_W, VIEW_H, hole.id * 100 + gi);
        ctx.restore();

        if (hole.enclose === false) {
          // Unwalled edge: a glowing rim warns that space is past it.
          ctx.save();
          tracePolygon(ctx, poly);
          ctx.strokeStyle = theme.glow;
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Zones stay on the ground, and snow is piled up enough to cast a shadow.
      ctx.save();
      ctx.beginPath();
      for (const poly of hole.ground) {
        poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
      }
      ctx.clip();
      if (hole.decor === 'workshop') drawWorkshopFloor(ctx);
      drawFloor(ctx, hole.decor);
      if (hole.decor === 'mug') drawCocoa(ctx, mugOf(hole.ground[0]));
      if (hole.decor === 'stocking') drawStockingKnit(ctx);
      for (const [i, z] of (hole.zones ?? []).entries()) {
        if (z.kind === 'snow') {
          softShadow(ctx, 3, 5, 10, 0.4, () => {
            tracePolygon(ctx, z.poly);
            ctx.fill();
          });
        }
        drawZone(ctx, z, hole.id * 7 + i);
      }
      ctx.restore();

      const edgeStyle = edgeStyleOf(hole);
      const fixedWalls = fixedWallsOf(hole);
      for (const poly of hole.ground) {
        ctx.save();
        tracePolygon(ctx, poly);
        ctx.clip();

        // Light across the surface, from the upper left.
        const b = bounds(poly, 0);
        const reach = Math.hypot(b.w, b.h);
        const light = ctx.createRadialGradient(b.x + b.w * 0.2, b.y, 0, b.x + b.w * 0.2, b.y, reach);
        light.addColorStop(0, 'rgba(255, 250, 235, 0.22)');
        light.addColorStop(0.35, 'rgba(255, 250, 235, 0)');
        light.addColorStop(0.5, 'rgba(12, 6, 40, 0)');
        light.addColorStop(1, 'rgba(12, 6, 40, 0.34)');
        ctx.fillStyle = light;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Shadows of everything that stays put.
        if (edgeStyle === 'mug') drawLipShadow(ctx, mugOf(poly));
        else if (hole.enclose !== false) drawWallShadow(ctx, poly, true, false, edgeStyle);
        for (const w of fixedWalls) drawWallShadow(ctx, w.points, !!(w.closed || w.fill), !!w.fill, w.style ?? 'candy');
        for (const bumper of hole.bumpers ?? []) drawDropShadow(ctx, bumper.pos[0], bumper.pos[1], bumper.radius);
        for (const t of hole.teleporters ?? []) {
          for (const [x, y] of [t.a, t.b]) drawDropShadow(ctx, x, y, hole.decor === 'holly' ? WREATH_RADIUS : 22);
        }
        ctx.restore();
      }

    },
  });
}

/** Reflections on a snow globe's glass: a bright window highlight upper left, a faint one lower right. */
function drawGlobeGlass(ctx: CanvasRenderingContext2D, poly: Point[]) {
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const r = Math.hypot(poly[0][0] - cx, poly[0][1] - cy);
  ctx.save();
  ctx.lineCap = 'round';
  const sweep = (rr: number, a0: number, a1: number, width: number, alpha: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, a0, a1);
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.stroke();
  };
  sweep(r - 16, Math.PI * 1.08, Math.PI * 1.36, 7, 0.55);
  sweep(r - 16, Math.PI * 1.41, Math.PI * 1.47, 7, 0.55);
  sweep(r - 28, Math.PI * 1.12, Math.PI * 1.27, 3, 0.35);
  sweep(r - 14, Math.PI * 0.12, Math.PI * 0.3, 4, 0.22);
  ctx.restore();
}

/** The course's fixed walls and chimneys, on a layer above gravity wells. */
export function courseWalls(hole: HoleDef): ex.Canvas {
  const { theme } = hole;
  return new ex.Canvas({
    width: VIEW_W,
    height: VIEW_H,
    cache: true,
    draw: (ctx) => {
      if (hole.enclose !== false) {
        for (const poly of hole.ground) drawWall(ctx, poly, true, false, edgeStyleOf(hole), theme);
      }
      if (hole.decor === 'snowglobe') drawGlobeGlass(ctx, hole.ground[0]);
      for (const w of fixedWallsOf(hole)) {
        drawWall(ctx, w.points, !!(w.closed || w.fill), !!w.fill, w.style ?? 'candy', theme, w.label);
      }

      for (const [i, t] of (hole.teleporters ?? []).entries()) {
        if (hole.decor === 'holly') {
          const bow = WREATH_BOWS[i % WREATH_BOWS.length];
          drawWreath(ctx, t.a[0], t.a[1], bow, t.aOut, i * 2);
          drawWreath(ctx, t.b[0], t.b[1], bow, t.bOut, i * 2 + 1);
          continue;
        }
        const color = CHIMNEY_COLORS[i % CHIMNEY_COLORS.length];
        drawChimney(ctx, t.a[0], t.a[1], color);
        drawChimney(ctx, t.b[0], t.b[1], color);
      }
    },
  });
}

/** A graphic sized to a polygon's bounding box. Place the actor at `pos` with anchor (0,0). */
export function polygonPiece(
  pts: Point[],
  pad: number,
  draw: (ctx: CanvasRenderingContext2D, local: Point[]) => void,
): { graphic: ex.Canvas; pos: ex.Vector } {
  const b = bounds(pts, pad);
  const local = pts.map(([x, y]) => [x - b.x, y - b.y] as Point);
  return {
    graphic: new ex.Canvas({ width: b.w, height: b.h, cache: true, draw: (ctx) => draw(ctx, local) }),
    pos: ex.vec(b.x, b.y),
  };
}

export function breakableWall(pts: Point[], closed: boolean, fill: boolean, theme: PlanetTheme, cracked = false) {
  return polygonPiece(pts, 32, (ctx, local) => {
    drawWallShadow(ctx, local, closed, fill, 'gingerbread');
    drawWall(ctx, local, closed, fill, 'gingerbread', theme);
    if (!cracked) return;
    // Jagged cracks, with a few bites taken out
    const b = bounds(local, 0);
    const rand = mulberry32(Math.round(pts[0][0] * 7 + pts[0][1]));
    ctx.lineJoin = 'round';
    for (let n = 0; n < 5; n++) {
      let x = b.x + b.w * (0.1 + 0.8 * rand());
      let y = b.y + b.h * ((n + 0.5) / 5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rand() - 0.5) * 26;
        y += (rand() - 0.5) * 26;
        ctx.lineTo(Math.min(b.x + b.w + 6, Math.max(b.x - 6, x)), Math.min(b.y + b.h + 6, Math.max(b.y - 6, y)));
      }
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#3a1c08';
      ctx.stroke();
    }
  });
}

export function bridge(pts: Point[]) {
  return polygonPiece(pts, 8, (ctx, local) => {
    const b = bounds(local, 0);
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(107, 255, 176, 0.85)');
    g.addColorStop(0.5, 'rgba(120, 220, 255, 0.85)');
    g.addColorStop(1, 'rgba(180, 140, 255, 0.85)');
    tracePolygon(ctx, local);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let x = -b.h; x < b.w + b.h; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + b.h * 0.4, b.h);
      ctx.stroke();
    }
    ctx.restore();
    tracePolygon(ctx, local);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

// ---------------------------------------------------------------------------
// Ball, cup, bumpers
// ---------------------------------------------------------------------------

/** The golf ball: a glass Christmas ornament. Cap points "up" in local space so it visibly tumbles as it rolls. */
export function ornament(radius: number, color = '#d62839'): ex.Canvas {
  const size = Math.ceil(radius * 2 + 20);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      ctx.fillStyle = '#e8c35a';
      ctx.fillRect(c - radius * 0.32, c - radius - 3, radius * 0.64, 5);
      ctx.strokeStyle = '#e8c35a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c, c - radius - 5, 2.5, 0, TAU);
      ctx.stroke();

      const g = ctx.createRadialGradient(c - radius * 0.35, c - radius * 0.35, radius * 0.1, c, c, radius);
      g.addColorStop(0, '#ff8a95');
      g.addColorStop(0.45, color);
      g.addColorStop(1, '#5c0612');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 215, 110, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(c, c, radius * 0.98, radius * 0.3, 0, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(c - radius * 0.38, c - radius * 0.42, radius * 0.22, radius * 0.13, -0.6, 0, TAU);
      ctx.fill();
    },
  });
}

/** Shade a disc like a dome lit from the upper left. */
function drawDome(ctx: CanvasRenderingContext2D, c: number, radius: number) {
  const g = ctx.createRadialGradient(c - radius * 0.35, c - radius * 0.4, radius * 0.1, c, c, radius);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
  g.addColorStop(0.5, 'rgba(40, 0, 30, 0)');
  g.addColorStop(1, 'rgba(40, 0, 30, 0.42)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, radius, 0, TAU);
  ctx.fill();
}

export function peppermint(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const wedges = 8;
      for (let i = 0; i < wedges; i++) {
        const a0 = (i / wedges) * TAU;
        const a1 = ((i + 1) / wedges) * TAU;
        ctx.fillStyle = i % 2 === 0 ? '#d62839' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.quadraticCurveTo(
          c + Math.cos(a0 + 0.5) * radius * 0.6,
          c + Math.sin(a0 + 0.5) * radius * 0.6,
          c + Math.cos(a0) * radius,
          c + Math.sin(a0) * radius,
        );
        ctx.arc(c, c, radius, a0, a1);
        ctx.quadraticCurveTo(c + Math.cos(a1 + 0.5) * radius * 0.6, c + Math.sin(a1 + 0.5) * radius * 0.6, c, c);
        ctx.fill();
      }
      drawDome(ctx, c, radius);
      ctx.strokeStyle = '#a01020';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c, c, radius - 1.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(c - radius * 0.35, c - radius * 0.4, radius * 0.35, radius * 0.16, -0.6, 0, TAU);
      ctx.fill();
    },
  });
}

const GUMDROP_COLORS = ['#ff5c8a', '#4cd964', '#ffcc00', '#5ac8fa', '#af52de'];

export function gumdrop(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  const color = GUMDROP_COLORS[seed % GUMDROP_COLORS.length];
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(c - radius * 0.3, c - radius * 0.3, 1, c, c, radius);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, color);
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      drawDome(ctx, c, radius);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      const rand = mulberry32(seed + 3);
      for (let i = 0; i < radius; i++) {
        const a = rand() * TAU;
        const r = rand() * radius * 0.85;
        ctx.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 1.6, 1.6);
      }
    },
  });
}

/** A spinning top seen from above. */
export function spinningTop(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  const colors = seed % 2 ? ['#2f7fd1', '#f2b632'] : ['#e2493f', '#3aa35a'];
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff4dc' : colors[(i / 2) % 2 | 0];
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.arc(c, c, radius, (i / 6) * TAU, ((i + 1) / 6) * TAU);
        ctx.fill();
      }
      ctx.strokeStyle = '#c9932f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c, c, radius - 1.5, 0, TAU);
      ctx.stroke();
      drawDome(ctx, c, radius);
      const knob = ctx.createRadialGradient(c - 2, c - 2, 1, c, c, radius * 0.3);
      knob.addColorStop(0, '#fff2c8');
      knob.addColorStop(1, '#a8702a');
      ctx.fillStyle = knob;
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.28, 0, TAU);
      ctx.fill();
    },
  });
}

/** A brass gear from the workshop's machinery. */
export function gear(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const teeth = 10;
      const g = ctx.createRadialGradient(c - radius * 0.3, c - radius * 0.35, 2, c, c, radius);
      g.addColorStop(0, '#ffe7a3');
      g.addColorStop(0.6, '#d9a441');
      g.addColorStop(1, '#8f6420');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < teeth * 4; i++) {
        const r = i % 4 < 2 ? radius : radius * 0.8;
        const a = (i / (teeth * 4)) * TAU;
        ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6b4714';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#6b4714';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * radius * 0.5, c + Math.sin(a) * radius * 0.5, radius * 0.11, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.2, 0, TAU);
      ctx.fill();
    },
  });
}

/** Things lying flat on the workshop floor: a blueprint, paint, shavings and a ruler. */
function drawWorkshopFloor(ctx: CanvasRenderingContext2D) {
  const rand = mulberry32(55);
  ctx.save();
  // Blueprint of a rocket-powered sleigh, naturally
  ctx.save();
  ctx.translate(228, 225);
  ctx.rotate(-0.14);
  ctx.fillStyle = 'rgba(38, 88, 150, 0.85)';
  ctx.fillRect(-66, -46, 132, 92);
  ctx.strokeStyle = 'rgba(215, 232, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -60; i <= 60; i += 15) {
    ctx.beginPath();
    ctx.moveTo(i, -46);
    ctx.lineTo(i, 46);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(235, 244, 255, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-38, -10, 66, 26, 10);
  ctx.moveTo(-44, 26);
  ctx.lineTo(34, 26);
  ctx.quadraticCurveTo(50, 24, 44, 8);
  ctx.moveTo(-38, -4);
  ctx.lineTo(-54, -12);
  ctx.lineTo(-54, 16);
  ctx.lineTo(-38, 10);
  ctx.stroke();
  ctx.restore();
  // Paint splats
  for (const [x, y, color] of [
    [180, 520, '#e2493f'],
    [252, 560, '#3aa35a'],
    [1085, 180, '#2f7fd1'],
    [620, 560, '#f2b632'],
  ] as const) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 9; i++) {
      const a = rand() * TAU;
      const d = rand() * 24;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, i === 0 ? 13 : 2 + rand() * 6, 0, TAU);
      ctx.fill();
    }
  }
  // Wood shavings
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = '#e6c48f';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = [170, 590, 960, 1060][i % 4] + (rand() - 0.5) * 130;
    const y = 160 + rand() * 430;
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 3, rand() * TAU, rand() * TAU + 2);
    ctx.stroke();
  }
  // Ruler along the bottom wall
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#e7bf55';
  ctx.fillRect(930, 588, 190, 16);
  ctx.fillStyle = '#5a3d12';
  for (let i = 0; i <= 19; i++) ctx.fillRect(932 + i * 9.8, 588, 1.5, i % 5 ? 5 : 10);
  ctx.restore();
}

/** Top-down snowman: stacked snowballs, coal eyes, a carrot nose and a red scarf. */
export function snowman(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 12);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const ball = (x: number, y: number, r: number) => {
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.6, '#eef5ff');
        g.addColorStop(1, '#9db8dc');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      };
      ball(c, c, radius);
      ctx.strokeStyle = '#d62839';
      ctx.lineWidth = radius * 0.2;
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.62, 0, TAU);
      ctx.stroke();
      ball(c, c, radius * 0.56);
      ctx.fillStyle = '#20222c';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * radius * 0.2, c - radius * 0.12, radius * 0.09, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath();
      ctx.moveTo(c - radius * 0.1, c + radius * 0.04);
      ctx.lineTo(c + radius * 0.1, c + radius * 0.04);
      ctx.lineTo(c, c + radius * 0.42);
      ctx.closePath();
      ctx.fill();
    },
  });
}

/** Top-down cottage with a snowy roof (round collider, square-ish art). */
export function house(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  const roof = ['#c0392b', '#2e86c1', '#27ae60'][seed % 3];
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const s = radius * 1.45;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(c - s / 2 + 3, c - s / 2 + 4, s, s);
      ctx.fillStyle = roof;
      ctx.fillRect(c - s / 2, c - s / 2, s, s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c - s / 2, c - s / 2, s, s * 0.42);
      ctx.fillRect(c - s / 2, c + s * 0.08, s, s * 0.42);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c - s / 2, c);
      ctx.lineTo(c + s / 2, c);
      ctx.stroke();
      ctx.fillStyle = '#9c3b2e';
      ctx.fillRect(c + s * 0.15, c - s * 0.38, 8, 8);
    },
  });
}

/** The cup: a little swirling wormhole. */
export function cup(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 16);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(c, c, 0, c, c, radius + 6);
      g.addColorStop(0, '#000000');
      g.addColorStop(0.6, '#1a0b3a');
      g.addColorStop(0.85, '#6a3cc8');
      g.addColorStop(1, 'rgba(120, 80, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius + 6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 180, 255, 0.7)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(c, c, radius * (0.35 + i * 0.22), i, i + Math.PI * 1.2);
        ctx.stroke();
      }
    },
  });
}

/** Flag on a pole with a star on top. Anchor at bottom of the pole. */
export function flag(): ex.Canvas {
  return new ex.Canvas({
    width: 44,
    height: 70,
    cache: true,
    draw: (ctx) => {
      ctx.fillStyle = '#d9d9e6';
      ctx.fillRect(8, 12, 3, 58);
      ctx.fillStyle = '#1f9d55';
      ctx.beginPath();
      ctx.moveTo(11, 14);
      ctx.lineTo(42, 22);
      ctx.lineTo(11, 32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd34d';
      star(ctx, 9.5, 9, 8, 3.5);
      ctx.fill();
    },
  });
}

// ---------------------------------------------------------------------------
// Wells and moving obstacles
// ---------------------------------------------------------------------------

function influenceRings(ctx: CanvasRenderingContext2D, c: number, radius: number, color: string, push = false) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  for (let i = 1; i <= 3; i++) {
    ctx.globalAlpha = push ? 0.15 + i * 0.12 : 0.55 - i * 0.12;
    ctx.beginPath();
    ctx.arc(c, c, (radius * i) / 3, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** How far up the screen a hilltop is drawn (the same raised view as the walls). */
export const HILL_LIFT = 36;

/**
 * A snowy hill in the game's raised view: rings of the slope stacked from the foot up, each
 * lifted by its height, so the near (south) slope shows as a long shaded face and the top sits
 * up the screen. Lit from the upper left like everything else.
 */
function hill(radius: number, top = 0): ex.Canvas {
  const pad = 40;
  const size = Math.ceil(radius * 2 + pad * 2);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      // The shadow it throws down and to the right.
      const cast = ctx.createRadialGradient(c + 16, c + 18, radius * 0.55, c + 16, c + 18, radius * 1.1);
      cast.addColorStop(0, 'rgba(60, 80, 140, 0.32)');
      cast.addColorStop(1, 'rgba(60, 80, 140, 0)');
      ctx.fillStyle = cast;
      ctx.fillRect(0, 0, size, size);

      for (let d = radius; d >= 0; d -= 1.5) {
        const t = hillHeight(radius, d, top);
        const y = c - HILL_LIFT * t;
        const r = Math.max(d, 0.5);
        // Lit upper left, blue in the lee; whiter toward the top.
        const g = ctx.createLinearGradient(c - r, y - r, c + r, y + r);
        const lit = Math.round(236 + 19 * t);
        g.addColorStop(0, `rgb(${lit}, ${Math.min(255, lit + 6)}, 255)`);
        g.addColorStop(0.55, `rgb(${Math.round(214 + 34 * t)}, ${Math.round(226 + 24 * t)}, ${Math.round(246 + 9 * t)})`);
        g.addColorStop(1, `rgb(${Math.round(118 + 80 * t)}, ${Math.round(146 + 66 * t)}, ${Math.round(208 + 34 * t)})`);
        ctx.fillStyle = g;
        ctx.globalAlpha = Math.min(1, 0.25 + t * 12); // the foot melts into the flat snow
        ctx.beginPath();
        ctx.arc(c, y, r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Sled tracks: pairs of grooves curving down the slope from near the top.
      const onSlope = (d: number, a: number): Point => [c + Math.cos(a) * d, c + Math.sin(a) * d - HILL_LIFT * hillHeight(radius, d, top)];
      ctx.lineCap = 'round';
      for (const [a0, bend] of [[1.95, 0.5], [0.55, -0.42], [3.75, 0.35]] as const) {
        for (const off of [-4, 4]) {
          ctx.beginPath();
          const from = Math.max(30, top + 4);
          for (let d = from; d <= radius * 0.9; d += 4) {
            const a = a0 + bend * (d / radius) ** 2 + off / d;
            const [x, y] = onSlope(d, a);
            if (d === from) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = 'rgba(110, 135, 190, 0.38)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      if (top > 0) {
        // The dish on top, shaded the opposite way to the slopes (it's hollow), with a soft rim.
        const sy = c - HILL_LIFT;
        const dish = ctx.createLinearGradient(c - top, sy - top, c + top, sy + top);
        dish.addColorStop(0, 'rgba(120, 148, 205, 0.28)');
        dish.addColorStop(0.55, 'rgba(120, 148, 205, 0.06)');
        dish.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
        ctx.fillStyle = dish;
        ctx.beginPath();
        ctx.arc(c, sy, top, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      // A soft glint on the lit shoulder.
      const summitY = c - HILL_LIFT;
      const glint = ctx.createRadialGradient(c - radius * 0.28, summitY - radius * 0.05, 0, c - radius * 0.28, summitY - radius * 0.05, radius * 0.45);
      glint.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
    },
  });
}

/** `danger` = radius inside which the ball can't rest; drawn as a warning ring. */
export function well(art: 'warp' | 'mound' | 'blackhole', radius: number, core: number, danger = 0, top = 0): ex.Canvas {
  if (art === 'mound') return hill(radius, top);
  const size = Math.ceil(radius * 2 + 10);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      if (art === 'warp') {
        // A pool of bent space: a tinted disc, spiral arms winding inward, and a bright eye.
        const pool = ctx.createRadialGradient(c, c, 0, c, c, radius);
        pool.addColorStop(0, 'rgba(60, 20, 120, 0.85)');
        pool.addColorStop(0.55, 'rgba(90, 50, 170, 0.45)');
        pool.addColorStop(1, 'rgba(140, 100, 240, 0.12)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(c, c, radius, 0, TAU);
        ctx.fill();
        ctx.lineCap = 'round';
        for (let arm = 0; arm < 5; arm++) {
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const t = k / 40;
            const r = radius * (0.97 - 0.82 * t);
            const a = (arm / 5) * TAU + t * 2.6;
            ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
          }
          ctx.strokeStyle = 'rgba(210, 180, 255, 0.5)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(200, 165, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.arc(c, c, radius, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        const eye = ctx.createRadialGradient(c, c, 0, c, c, 20);
        eye.addColorStop(0, '#ffffff');
        eye.addColorStop(0.35, '#c9a5ff');
        eye.addColorStop(1, 'rgba(120, 80, 255, 0)');
        ctx.fillStyle = eye;
        ctx.beginPath();
        ctx.arc(c, c, 20, 0, TAU);
        ctx.fill();
        return;
      }
      // Black hole: influence rings, a danger ring, a spiral accretion disk, and a pitch-black core.
      influenceRings(ctx, c, radius, '#ff9a3d');
      if (danger > 0) {
        const glow = ctx.createRadialGradient(c, c, danger * 0.6, c, c, danger);
        glow.addColorStop(0, 'rgba(255, 60, 60, 0)');
        glow.addColorStop(1, 'rgba(255, 60, 60, 0.16)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(c, c, danger, 0, TAU);
        ctx.fill();
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 90, 80, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(c, c, danger, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      const disk = core * 3.2;
      const g = ctx.createRadialGradient(c, c, core * 0.8, c, c, disk);
      g.addColorStop(0, 'rgba(255, 220, 140, 1)');
      g.addColorStop(0.35, 'rgba(255, 120, 60, 0.8)');
      g.addColorStop(0.7, 'rgba(160, 60, 200, 0.45)');
      g.addColorStop(1, 'rgba(60, 20, 120, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, disk, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.6)';
      ctx.lineWidth = 2;
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let t = 0; t < 1; t += 0.02) {
          const a = arm * (TAU / 3) + t * 4;
          const r = core + t * (disk - core);
          ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(c, c, core, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 200, 120, 0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    },
  });
}

export function toyDrum(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU;
        const r = i % 2 === 0 ? radius - 1 : radius - 6;
        ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.fillStyle = '#f7ecd8';
      ctx.beginPath();
      ctx.arc(c, c, radius - 8, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#1f3a93';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c, c, radius - 8, 0, TAU);
      ctx.stroke();
      // Drumsticks
      ctx.strokeStyle = '#8b5a2b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c - 6, c - 6);
      ctx.lineTo(c + 8, c + 4);
      ctx.moveTo(c + 6, c - 6);
      ctx.lineTo(c - 8, c + 4);
      ctx.stroke();
    },
  });
}

export function coal(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 12);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const rand = mulberry32(seed);
      ctx.save();
      ctx.shadowColor = 'rgba(255, 110, 40, 0.8)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#26222b';
      ctx.beginPath();
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU;
        const r = radius * (0.88 + rand() * 0.2);
        ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#ff7a2e';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        let x = c + (rand() - 0.5) * radius;
        let y = c + (rand() - 0.5) * radius;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 3; k++) {
          x += (rand() - 0.5) * radius * 0.6;
          y += (rand() - 0.5) * radius * 0.6;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(c - radius * 0.3, c - radius * 0.35, radius * 0.3, 0, TAU);
      ctx.fill();
    },
  });
}

/** Snowball moon, optionally with its gravity rings drawn around it. */
export function moon(radius: number, wellRadius = 0): ex.Canvas {
  const outer = Math.max(radius, wellRadius);
  const size = Math.ceil(outer * 2 + 10);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      if (wellRadius > 0) influenceRings(ctx, c, wellRadius, '#9ad1ff');
      const g = ctx.createRadialGradient(c - radius * 0.35, c - radius * 0.35, 2, c, c, radius);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#cfdcec');
      g.addColorStop(1, '#8a9bb5');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      const rand = mulberry32(radius);
      ctx.fillStyle = 'rgba(110, 130, 160, 0.35)';
      for (let i = 0; i < 6; i++) {
        const a = rand() * TAU;
        const r = rand() * radius * 0.65;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 3 + rand() * radius * 0.18, 0, TAU);
        ctx.fill();
      }
    },
  });
}

/** A little comet, flying toward +x with its tail behind. */
export function comet(radius: number): ex.Canvas {
  const tail = radius * 4;
  const w = Math.ceil(tail * 2 + radius * 2);
  const h = Math.ceil(radius * 2 + 16);
  return new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    draw: (ctx) => {
      const cx = w / 2;
      const cy = h / 2;
      const g = ctx.createLinearGradient(cx - tail, 0, cx, 0);
      g.addColorStop(0, 'rgba(160, 220, 255, 0)');
      g.addColorStop(1, 'rgba(220, 245, 255, 0.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - tail, cy);
      ctx.quadraticCurveTo(cx - radius, cy - radius * 1.2, cx + 4, cy - radius);
      ctx.lineTo(cx + 4, cy + radius);
      ctx.quadraticCurveTo(cx - radius, cy + radius * 1.2, cx - tail, cy);
      ctx.fill();
      const head = ctx.createRadialGradient(cx + 2, cy - 3, 1, cx + 4, cy, radius + 4);
      head.addColorStop(0, '#ffffff');
      head.addColorStop(0.6, '#a9dcff');
      head.addColorStop(1, '#4b87c9');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(cx + 2, cy, radius + 2, 0, TAU);
      ctx.fill();
    },
  });
}

/** One of the stars the ball lights up. */
export function starLight(radius: number, on: boolean): ex.Canvas {
  const size = Math.ceil(radius * 4);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      if (on) {
        const g = ctx.createRadialGradient(c, c, 2, c, c, c);
        g.addColorStop(0, 'rgba(255, 255, 235, 1)');
        g.addColorStop(0.4, 'rgba(255, 245, 180, 0.65)');
        g.addColorStop(1, 'rgba(255, 245, 180, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.lineJoin = 'round';
      star(ctx, c, c, radius, radius * 0.48);
      ctx.fillStyle = on ? '#ffffff' : '#6b4a10';
      ctx.fill();
      ctx.strokeStyle = on ? '#ffe9a0' : '#3f2a06';
      ctx.lineWidth = 3;
      ctx.stroke();
    },
  });
}

/** The cup while it's shut. */
export function cupLid(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 12);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(c - 5, c - 6, 1, c, c, radius);
      g.addColorStop(0, '#d9c08a');
      g.addColorStop(1, '#7a5a1c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#4a340c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      star(ctx, c, c, radius * 0.62, radius * 0.28);
      ctx.fillStyle = '#4a340c';
      ctx.fill();
    },
  });
}

/** Santa's sleigh, pointing along +x. Sized for a capsule collider. */
export function sleigh(halfLength: number, radius: number): ex.Canvas {
  const w = Math.ceil((halfLength + radius) * 2 + 8);
  const h = Math.ceil(radius * 2 + 12);
  const cx = w / 2;
  const cy = h / 2;
  return new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    draw: (ctx) => {
      const L = halfLength + radius;
      // Runners
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx - L + 4, cy + side * (radius + 2));
        ctx.lineTo(cx + L - 8, cy + side * (radius + 2));
        ctx.quadraticCurveTo(cx + L + 2, cy + side * (radius + 2), cx + L - 2, cy + side * (radius - 6));
        ctx.stroke();
      }
      // Body
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.roundRect(cx - L + 2, cy - radius, L * 2 - 10, radius * 2, radius * 0.8);
      ctx.fill();
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Gift sack and Santa's hat
      ctx.fillStyle = '#1f9d55';
      ctx.beginPath();
      ctx.arc(cx - L * 0.45, cy, radius * 0.7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.arc(cx + L * 0.25, cy, radius * 0.55, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + L * 0.25, cy, radius * 0.22, 0, TAU);
      ctx.fill();
    },
  });
}

// ---------------------------------------------------------------------------
// Characters and UI
// ---------------------------------------------------------------------------

/** Top-down elf facing +x, putter held out in front. Canvas is 72x72, centered. */
export function elf(): ex.Canvas {
  return new ex.Canvas({
    width: 72,
    height: 72,
    cache: true,
    draw: (ctx) => {
      const c = 36;
      ctx.lineCap = 'round';
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(c + 2, c + 3, 13, 17, 0, 0, TAU);
      ctx.fill();
      // Putter
      ctx.strokeStyle = '#c9ccd6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c + 9, c);
      ctx.lineTo(c + 22, c);
      ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(c + 20, c - 6, 5, 12);
      // Arms
      ctx.strokeStyle = '#1e7d43';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(c, c - 11);
      ctx.lineTo(c + 9, c - 1);
      ctx.moveTo(c, c + 11);
      ctx.lineTo(c + 9, c + 1);
      ctx.stroke();
      // Shoulders / tunic
      ctx.fillStyle = '#1f9d55';
      ctx.beginPath();
      ctx.ellipse(c, c, 9, 14, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(c - 9, c - 2, 18, 4);
      // Ears
      ctx.fillStyle = '#f2c9a0';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + 1, c + s * 6);
        ctx.lineTo(c - 3, c + s * 13);
        ctx.lineTo(c + 4, c + s * 7);
        ctx.closePath();
        ctx.fill();
      }
      // Head with hat flopping backwards
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(c + 1, c, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#d62839';
      ctx.beginPath();
      ctx.moveTo(c + 5, c - 7);
      ctx.lineTo(c - 18, c + 3);
      ctx.lineTo(c + 5, c + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c + 2, c - 7, 4, 14);
      ctx.beginPath();
      ctx.arc(c - 18, c + 3, 3.5, 0, TAU);
      ctx.fill();
    },
  });
}

/** Aim guide, redrawn each frame while dragging. Centered on the ball. */
export function aimGuide(state: { dir: ex.Vector; power: number }): ex.Canvas {
  const size = 560;
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: false,
    draw: (ctx) => {
      if (state.power <= 0) return;
      const len = 40 + state.power * 200;
      const hue = 120 - state.power * 120; // green -> red as power rises
      const color = `hsl(${hue}, 90%, 60%)`;
      const dots = 12;
      for (let i = 1; i <= dots; i++) {
        const t = i / dots;
        ctx.globalAlpha = 1 - t * 0.6;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(c + state.dir.x * len * t, c + state.dir.y * len * t, 2 + (1 - t) * 3, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const tip = { x: c + state.dir.x * (len + 12), y: c + state.dir.y * (len + 12) };
      const ang = Math.atan2(state.dir.y, state.dir.x);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - Math.cos(ang - 0.5) * 14, tip.y - Math.sin(ang - 0.5) * 14);
      ctx.lineTo(tip.x - Math.cos(ang + 0.5) * 14, tip.y - Math.sin(ang + 0.5) * 14);
      ctx.closePath();
      ctx.fill();
    },
  });
}

export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'; // only for the letters on toy blocks

/** UI art is drawn at double size so it stays crisp on sharp screens. */
const crisp = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) =>
  new ex.Canvas({ width, height, cache: true, quality: 2, smoothing: true, draw });

type RibbonColor = 'red' | 'green';
const RIBBON: Record<RibbonColor, [light: string, mid: string, dark: string, fold: string]> = {
  red: ['#e0464f', '#b81f30', '#8a1222', '#5c0a17'],
  green: ['#3fa56a', '#1f7a48', '#135a33', '#0a3a20'],
};

function holly(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(0.18);
    const g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
    g.addColorStop(0, '#4fb36b');
    g.addColorStop(1, '#14562f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const [a, b, c, d] of [
      [0.35, -0.25, 0.5, -0.55],
      [0.75, -0.3, 1.05, -0.5],
      [1.15, -0.2, 1.65, 0],
      [1.15, 0.2, 1.05, 0.5],
      [0.75, 0.3, 0.5, 0.55],
      [0.35, 0.25, 0, 0],
    ]) {
      ctx.quadraticCurveTo(a * s, b * s, c * s, d * s);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(8, 40, 20, 0.6)';
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.moveTo(s * 0.1, 0);
    ctx.lineTo(s * 1.45, 0);
    ctx.stroke();
    ctx.restore();
  }
  for (const [bx, by] of [
    [-0.2, 0.05],
    [0.22, 0.02],
    [0, 0.3],
  ]) {
    const g = ctx.createRadialGradient((bx - 0.07) * s, (by - 0.08) * s, 0, bx * s, by * s, s * 0.24);
    g.addColorStop(0, '#ff9a9a');
    g.addColorStop(0.4, '#d92a36');
    g.addColorStop(1, '#7d0f1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx * s, by * s, s * 0.23, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A satin ribbon banner with folded, swallow-tailed ends. The band is arched a little. */
export function banner(w: number, h: number, color: RibbonColor = 'red'): ex.Canvas {
  const [light, mid, dark, fold] = RIBBON[color];
  const tail = h * 0.95;
  const drop = h * 0.2;
  const arch = h * 0.1;
  return crisp(w, Math.ceil(h + drop + arch + 8), (ctx) => {
    const top = arch + 2;
    const inner = tail * 0.62;
    for (const side of [0, 1]) {
      ctx.save();
      if (side) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(2, top + drop);
      ctx.lineTo(inner + tail * 0.35, top + drop);
      ctx.lineTo(inner + tail * 0.35, top + drop + h);
      ctx.lineTo(2, top + drop + h);
      ctx.lineTo(tail * 0.3, top + drop + h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 211, 110, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, top + drop + 5);
      ctx.lineTo(inner + tail * 0.3, top + drop + 5);
      ctx.moveTo(8, top + drop + h - 5);
      ctx.lineTo(inner + tail * 0.3, top + drop + h - 5);
      ctx.stroke();
      ctx.fillStyle = fold;
      ctx.beginPath();
      ctx.moveTo(inner, top + h);
      ctx.lineTo(inner + tail * 0.35, top + h - 2);
      ctx.lineTo(inner + tail * 0.35, top + h + drop);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const band = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(inner, top + inset);
      ctx.quadraticCurveTo(w / 2, top + inset - arch * 2, w - inner, top + inset);
      ctx.lineTo(w - inner, top + h - inset);
      ctx.quadraticCurveTo(w / 2, top + h - inset - arch * 2, inner, top + h - inset);
      ctx.closePath();
    };
    const g = ctx.createLinearGradient(0, top - arch, 0, top + h);
    g.addColorStop(0, light);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, dark);
    band(0);
    ctx.fillStyle = g;
    ctx.fill();
    // Satin sheen
    const sheen = ctx.createLinearGradient(inner, 0, w - inner, 0);
    sheen.addColorStop(0, 'rgba(0,0,0,0.28)');
    sheen.addColorStop(0.22, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.78, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = sheen;
    ctx.fill();
    // Gold stitching
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#ffd36e';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 4]);
    for (const y of [5, h - 5]) {
      ctx.beginPath();
      ctx.moveTo(inner, top + y);
      ctx.quadraticCurveTo(w / 2, top + y - arch * 2, w - inner, top + y);
      ctx.stroke();
    }
    ctx.restore();
  });
}

/** Santa's list: a parchment scroll with rolled ends and a sprig of holly. */
export function scroll(w: number, h: number): ex.Canvas {
  const roll = 26;
  return crisp(w, h, (ctx) => {
    const rand = mulberry32(w * 3 + h);
    const left = 16;
    const right = w - 16;
    // Paper with slightly uneven edges
    ctx.beginPath();
    ctx.moveTo(left, roll);
    for (let y = roll; y <= h - roll; y += 14) ctx.lineTo(right + (rand() - 0.5) * 5, y);
    for (let y = h - roll; y >= roll; y -= 14) ctx.lineTo(left + (rand() - 0.5) * 5, y);
    ctx.closePath();
    const paper = ctx.createLinearGradient(left, 0, right, 0);
    paper.addColorStop(0, '#d9bd86');
    paper.addColorStop(0.12, '#f3e2b8');
    paper.addColorStop(0.88, '#f1deb0');
    paper.addColorStop(1, '#d2b47a');
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(150, 105, 45, ${0.03 + rand() * 0.06})`;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1 + rand() * 12, 0, TAU);
      ctx.fill();
    }
    for (const [y, dir] of [
      [roll, 1],
      [h - roll, -1],
    ]) {
      const s = ctx.createLinearGradient(0, y, 0, y + dir * 20);
      s.addColorStop(0, 'rgba(70, 40, 10, 0.5)');
      s.addColorStop(1, 'rgba(70, 40, 10, 0)');
      ctx.fillStyle = s;
      ctx.fillRect(0, Math.min(y, y + dir * 20), w, 20);
    }
    ctx.restore();
    // Rolled ends around wooden rods
    for (const y of [2, h - roll - 2]) {
      for (const x of [0, w - 10]) {
        const knob = ctx.createLinearGradient(0, y, 0, y + roll);
        knob.addColorStop(0, '#d7474f');
        knob.addColorStop(1, '#6d0f1c');
        ctx.fillStyle = knob;
        ctx.beginPath();
        ctx.roundRect(x, y + 5, 10, roll - 10, 4);
        ctx.fill();
      }
      const g = ctx.createLinearGradient(0, y, 0, y + roll);
      g.addColorStop(0, '#c9a868');
      g.addColorStop(0.35, '#fbeecb');
      g.addColorStop(0.75, '#d3b377');
      g.addColorStop(1, '#8d6a35');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(8, y, w - 16, roll, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90, 60, 20, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    holly(ctx, w / 2, 20, 22);
  });
}

/** A kraft-paper gift tag hanging from a string. The string takes up the top `string` px. */
export function giftTag(w: number, h: number, string: number): ex.Canvas {
  return crisp(w, h + string, (ctx) => {
    const rand = mulberry32(w + h);
    const cut = 34;
    const cx = w / 2;
    ctx.strokeStyle = '#d9c6a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx - 1, string + 20);
    ctx.moveTo(cx + 5, 0);
    ctx.lineTo(cx + 1, string + 20);
    ctx.stroke();
    const shape = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(cut + inset * 0.4, string + inset);
      ctx.lineTo(w - cut - inset * 0.4, string + inset);
      ctx.lineTo(w - inset, string + cut + inset * 0.4);
      ctx.lineTo(w - inset, string + h - inset);
      ctx.lineTo(inset, string + h - inset);
      ctx.lineTo(inset, string + cut + inset * 0.4);
      ctx.closePath();
    };
    shape(1);
    const g = ctx.createLinearGradient(0, string, w, string + h);
    g.addColorStop(0, '#e2bf8a');
    g.addColorStop(1, '#c0935a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1;
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = i % 2 ? '#6b431c' : '#fff0cf';
      const x = rand() * w;
      const y = string + rand() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 16, y + (rand() - 0.5) * 8);
      ctx.stroke();
    }
    ctx.restore();
    shape(8);
    ctx.strokeStyle = '#a51d2d';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Reinforced hole, with the string through it
    ctx.fillStyle = '#b33a3f';
    ctx.beginPath();
    ctx.arc(cx, string + 22, 11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0c0a20';
    ctx.beginPath();
    ctx.arc(cx, string + 22, 5.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d9c6a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, string - 2);
    ctx.lineTo(cx, string + 21);
    ctx.stroke();
  });
}

/** A glass bauble on a string, with an icon painted on it. */
export function bauble(icon: 'retry' | 'map', color: RibbonColor, r: number, string: number, hover: boolean): ex.Canvas {
  const [light, mid, dark] = RIBBON[color];
  const w = r * 2 + 12;
  return crisp(w, string + r * 2 + 20, (ctx) => {
    const cx = w / 2;
    const cy = string + 12 + r;
    ctx.strokeStyle = '#d9c6a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, string + 4);
    ctx.stroke();
    ctx.fillStyle = '#e8c35a';
    ctx.fillRect(cx - 7, string + 4, 14, 9);
    ctx.fillStyle = '#a8802a';
    for (let i = 0; i < 4; i++) ctx.fillRect(cx - 6 + i * 3.6, string + 4, 1.4, 9);
    if (hover) {
      ctx.shadowColor = 'rgba(255, 230, 150, 0.9)';
      ctx.shadowBlur = 18;
    }
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, hover ? '#fff0f0' : light);
    g.addColorStop(0.5, hover ? light : mid);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ctx.fillStyle = '#fff3d6';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (icon === 'retry') {
      // Clockwise around the circle, with the head pointing along it where the line ends
      const ring = r * 0.46;
      const end = -0.55;
      ctx.arc(cx, cy, ring, end - 4.9, end);
      ctx.stroke();
      const along = [-Math.sin(end), Math.cos(end)];
      const outward = [Math.cos(end), Math.sin(end)];
      const px = cx + outward[0] * ring;
      const py = cy + outward[1] * ring;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + along[0] * 10, py + along[1] * 10);
      ctx.lineTo(px + outward[0] * 7, py + outward[1] * 7);
      ctx.lineTo(px - outward[0] * 7, py - outward[1] * 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      for (let i = 0; i < 3; i++) {
        const top = cy - r * 0.58 + i * r * 0.28;
        const half = r * (0.24 + i * 0.12);
        ctx.moveTo(cx, top);
        ctx.lineTo(cx + half, top + r * 0.4);
        ctx.lineTo(cx - half, top + r * 0.4);
        ctx.closePath();
      }
      ctx.fill();
      ctx.fillRect(cx - 2.5, cy + r * 0.34, 5, r * 0.26);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.45, cy - r * 0.52, r * 0.24, r * 0.12, -0.7, 0, TAU);
    ctx.fill();
  });
}

/** A button: a short length of ribbon with notched ends. */
export function button(label: string, w: number, h: number, hover: boolean, primary: boolean): ex.Canvas {
  const [light, mid, dark] = RIBBON[primary ? 'red' : 'green'];
  return crisp(w, h, (ctx) => {
    const notch = h * 0.28;
    ctx.beginPath();
    ctx.moveTo(1, 1);
    ctx.lineTo(w - 1, 1);
    ctx.lineTo(w - notch, h / 2);
    ctx.lineTo(w - 1, h - 1);
    ctx.lineTo(1, h - 1);
    ctx.lineTo(notch, h / 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, hover ? '#ffd9a0' : light);
    g.addColorStop(0.5, hover ? light : mid);
    g.addColorStop(1, hover ? mid : dark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#ffd36e';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(w, 5);
    ctx.moveTo(0, h - 5);
    ctx.lineTo(w, h - 5);
    ctx.stroke();
    ctx.restore();
    let cap = h * 0.34;
    const room = w - notch * 2 - 14;
    cap = Math.min(cap, (cap * room) / lineWidth(label, cap, 1.7));
    drawLine(ctx, label, (w - lineWidth(label, cap, 1.7)) / 2, (h - cap) / 2, cap, { color: '#fff3d6', weight: 1.7, outline: 'rgba(60, 5, 15, 0.55)', outlineWeight: 1.4 });
  });
}

export type OrnamentState = 'locked' | 'open' | 'done';

/**
 * A planet drawn as a tree ornament for the constellation map. `light` is the direction (radians)
 * to the star at the top of the tree, which lights every planet like a sun: that side is bright,
 * the far side falls into night. Some planets wear rings.
 */
export function planetOrnament(theme: PlanetTheme, r: number, state: OrnamentState, seed: number, light = -Math.PI / 2): ex.Canvas {
  const ring = theme.ringed ? { color: theme.wallB, tilt: -0.35 } : mapRing(seed);
  const pad = ring ? r * 0.7 : 16;
  const w = Math.ceil(r * 2 + pad * 2);
  const h = Math.ceil(r * 2 + 40);
  const cx = w / 2;
  const cy = h / 2 + 6;
  const lx = Math.cos(light);
  const ly = Math.sin(light);
  return new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    draw: (ctx) => {
      if (state === 'done') {
        const glow = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r + 16);
        glow.addColorStop(0, 'rgba(255, 220, 120, 0.7)');
        glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 16, 0, TAU);
        ctx.fill();
      }
      // A thin atmosphere in the planet's own colour, thickest on the sunlit side
      const air = ctx.createRadialGradient(cx + lx * 2, cy + ly * 2, r * 0.95, cx + lx * 2, cy + ly * 2, r + 8);
      air.addColorStop(0, theme.glow);
      air.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = air;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, 0, TAU);
      ctx.fill();

      // Hook and cap
      ctx.strokeStyle = '#e8c35a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy - r - 9, 3.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#e8c35a';
      ctx.fillRect(cx - r * 0.3, cy - r - 6, r * 0.6, 7);

      const drawRing = (front: boolean) => {
        if (!ring) return;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.globalAlpha = 0.9;
        for (const [rx, width, alpha] of [
          [1.62, 3, 0.55],
          [1.42, 4, 1],
          [1.24, 2, 0.6],
        ]) {
          ctx.strokeStyle = ring.color;
          ctx.globalAlpha = 0.9 * alpha;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * rx, r * rx * 0.27, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawRing(false);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();
      if (!paintOrnamentScene(ctx, seed, cx, cy, r)) {
        ctx.fillStyle = theme.surface;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(cx - r, cy - r);
        ctx.scale(0.45, 0.45);
        drawPattern(ctx, theme, (r * 2) / 0.45, (r * 2) / 0.45, seed);
        ctx.restore();
      }
      // Night side: the half turned away from the star falls into shadow
      // (a circle of daylight offset toward the star, so the terminator curves like a planet's)
      const night = ctx.createRadialGradient(cx + lx * r * 0.55, cy + ly * r * 0.55, 0, cx + lx * r * 0.55, cy + ly * r * 0.55, r * 1.55);
      night.addColorStop(0, 'rgba(255, 250, 230, 0.12)');
      night.addColorStop(0.5, 'rgba(10, 12, 35, 0)');
      night.addColorStop(0.68, 'rgba(10, 12, 35, 0.5)');
      night.addColorStop(0.85, 'rgba(6, 8, 25, 0.78)');
      night.addColorStop(1, 'rgba(4, 5, 18, 0.88)');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, w, h);
      // Day side: a rim of starlight, and a glint on the glass facing the star
      ctx.strokeStyle = 'rgba(255, 248, 220, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, light - 1.1, light + 1.1);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath();
      ctx.ellipse(cx + lx * r * 0.5, cy + ly * r * 0.5, r * 0.2, r * 0.09, light + Math.PI / 2, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(232, 195, 90, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
      drawRing(true);

      if (state === 'locked') {
        // Drained of colour and sunk into shadow, so only the planets you can play stand out
        const bitmap = ctx.canvas;
        const snap = document.createElement('canvas');
        snap.width = bitmap.width;
        snap.height = bitmap.height;
        snap.getContext('2d')!.drawImage(bitmap, 0, 0);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, bitmap.width, bitmap.height);
        ctx.filter = 'grayscale(0.9) brightness(0.5)';
        ctx.drawImage(snap, 0, 0);
        ctx.restore();
      }
    },
  });
}

/** A constellation's star: a bright point with a soft glow and four little rays. */
function constellationStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
  glow.addColorStop(0, 'rgba(220, 255, 230, 0.55)');
  glow.addColorStop(1, 'rgba(220, 255, 230, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
  ctx.strokeStyle = 'rgba(235, 255, 240, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - size * 3, y);
  ctx.lineTo(x + size * 3, y);
  ctx.moveTo(x, y - size * 3);
  ctx.lineTo(x, y + size * 3);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fill();
}

/**
 * The constellation: a tiered tree traced in starlight, its trunk, and the garland that runs
 * between the ornaments in play order, lit as far as the player has got.
 */
export function constellation(
  nodes: ex.Vector[],
  completed: number,
  outline: ex.Vector[],
  trunk: { x: number; y: number; w: number; h: number },
): ex.Canvas {
  return new ex.Canvas({
    width: VIEW_W,
    height: VIEW_H,
    cache: true,
    draw: (ctx) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trace = () => {
        ctx.beginPath();
        outline.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
      };
      const top = Math.min(...outline.map((p) => p.y));
      const bottom = Math.max(...outline.map((p) => p.y));

      // A faint green glow fills the tree, brightest near the top
      const fill = ctx.createLinearGradient(0, top, 0, bottom);
      fill.addColorStop(0, 'rgba(90, 200, 130, 0.16)');
      fill.addColorStop(1, 'rgba(40, 120, 80, 0.07)');
      trace();
      ctx.fillStyle = fill;
      ctx.fill();

      // A sprinkle of tiny stars inside it
      const rand = mulberry32(1225);
      ctx.save();
      trace();
      ctx.clip();
      for (let i = 0; i < 70; i++) {
        const x = 300 + rand() * 680;
        const y = top + rand() * (bottom - top);
        ctx.fillStyle = `rgba(220, 255, 230, ${0.15 + rand() * 0.3})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + rand() * 0.9, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // The outline: a glow under a crisp line
      trace();
      ctx.strokeStyle = 'rgba(120, 230, 160, 0.18)';
      ctx.lineWidth = 9;
      ctx.stroke();
      trace();
      ctx.strokeStyle = 'rgba(190, 255, 210, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Trunk
      ctx.strokeStyle = 'rgba(230, 180, 130, 0.22)';
      ctx.lineWidth = 8;
      ctx.strokeRect(trunk.x, trunk.y, trunk.w, trunk.h);
      ctx.strokeStyle = 'rgba(240, 200, 150, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(trunk.x, trunk.y);
      ctx.lineTo(trunk.x, trunk.y + trunk.h);
      ctx.lineTo(trunk.x + trunk.w, trunk.y + trunk.h);
      ctx.lineTo(trunk.x + trunk.w, trunk.y);
      ctx.stroke();

      // Stars at every corner (the top one is the tree's star itself)
      for (const p of outline.slice(1)) constellationStar(ctx, p.x, p.y, 2.2);
      constellationStar(ctx, trunk.x, trunk.y + trunk.h, 1.8);
      constellationStar(ctx, trunk.x + trunk.w, trunk.y + trunk.h, 1.8);

      // Garland between the ornaments in play order, lit up to the latest completed hole
      const lights = ['#ff4d5e', '#ffd34d', '#4da6ff', '#6bffb0', '#ff8ad8'];
      let bulb = 0;
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const lit = i < completed - 1 || (i === completed - 1 && completed > 0);
        // A droop like a real garland, deeper on the level runs
        const sag = Math.abs(a.y - b.y) < 30 ? 20 : 8;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + sag;
        const at = (t: number) => ({
          x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x,
          y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y,
        });
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        if (lit) {
          ctx.strokeStyle = 'rgba(255, 215, 110, 0.25)';
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 225, 140, 0.95)';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // Little bulbs along the lit garland
          for (const t of [0.35, 0.65]) {
            const p = at(t);
            const color = lights[bulb++ % lights.length];
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 8);
            g.addColorStop(0, color);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.globalAlpha = 0.6;
            ctx.fillStyle = g;
            ctx.fillRect(p.x - 8, p.y - 8, 16, 16);
            ctx.globalAlpha = 1;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(p.x, p.y + 1, 2.6, 0, TAU);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    },
  });
}

/** The star on top of the tree: hole 12. Unlit until it's open, gold once it's done. */
export function treeStar(state: OrnamentState): ex.Canvas {
  const size = 120;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const c = size / 2;
      const lit = state === 'done';
      const open = state === 'open';
      // Long thin rays behind it
      if (lit || open) {
        ctx.strokeStyle = lit ? 'rgba(255, 236, 160, 0.7)' : 'rgba(255, 236, 160, 0.4)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const len = i % 2 ? 44 : 56;
          ctx.beginPath();
          ctx.moveTo(c + Math.cos(a) * 18, c + Math.sin(a) * 18);
          ctx.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
          ctx.stroke();
        }
      }
      star(ctx, c, c, 34, 15);
      if (state === 'locked') {
        ctx.fillStyle = 'rgba(255, 211, 77, 0.16)';
      } else {
        const g = ctx.createRadialGradient(c - 6, c - 8, 2, c, c, 34);
        g.addColorStop(0, '#fffbe6');
        g.addColorStop(0.4, '#ffe27a');
        g.addColorStop(1, '#e8a92a');
        ctx.fillStyle = g;
        ctx.globalAlpha = lit ? 1 : 0.75;
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = lit ? '#fff4c2' : 'rgba(255, 220, 120, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    },
  });
}

/** A soft round glow, for things that pulse on the map (the star, the hole that's up next). */
export function softGlow(radius: number, color: string): ex.Canvas {
  const size = Math.ceil(radius * 2);
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    },
  });
}
