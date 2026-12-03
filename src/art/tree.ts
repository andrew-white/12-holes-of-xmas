import * as ex from 'excalibur';
import type { Point } from '../holes/types';

/**
 * Hole 11, O' Christmas Tee: branches near the top of the tree trimmed with tinsel, strings of
 * lights between them, big glass bulbs that light up in turn, and baubles.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Bulb colors, by platform. */
export const BULB_COLORS = ['#ff4d5e', '#ffd23f', '#4fc3ff', '#5dff9b'];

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

function trace(ctx: Ctx, pts: Point[], closed = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (closed) ctx.closePath();
}

function boundsOf(pts: Point[], pad: number) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs) - pad);
  const y = Math.floor(Math.min(...ys) - pad);
  return { x, y, w: Math.ceil(Math.max(...xs) + pad) - x, h: Math.ceil(Math.max(...ys) + pad) - y };
}

/** A graphic covering a polygon, drawn in its own local coordinates. Place it at `pos` with anchor (0,0). */
function piece(pts: Point[], pad: number, draw: (ctx: Ctx, local: Point[], at: (p: Point) => Point) => void) {
  const b = boundsOf(pts, pad);
  const at = ([x, y]: Point): Point => [x - b.x, y - b.y];
  const local = pts.map(at);
  return { graphic: new ex.Canvas({ width: b.w, height: b.h, cache: true, draw: (ctx) => draw(ctx, local, at) }), pos: ex.vec(b.x, b.y) };
}

// ---------------------------------------------------------------------------
// Branches

/** A branch's surface, clipped to it already: a woody stem down the middle and rows of needles. */
export function drawBough(ctx: Ctx, poly: Point[], seed: number) {
  const b = boundsOf(poly, 0);
  const cy = b.y + b.h / 2;
  // Branches point away from the trunk in the middle of the view.
  const tip = b.x + b.w / 2 < 640 ? -1 : b.x + b.w / 2 > 640 ? 1 : 0;
  const base = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  base.addColorStop(0, '#24704a');
  base.addColorStop(0.5, '#1c5c3a');
  base.addColorStop(1, '#134429');
  ctx.fillStyle = base;
  ctx.fillRect(b.x, b.y, b.w, b.h);

  const rand = rand32(seed * 97 + 3);
  const greens = ['rgba(60, 150, 90, 0.55)', 'rgba(20, 80, 45, 0.6)', 'rgba(90, 175, 110, 0.4)'];
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (let y = b.y + 3; y < b.y + b.h; y += 6) {
    const side = Math.sign(y - cy) || 1;
    for (let x = b.x + ((y * 3) % 7); x < b.x + b.w; x += 8) {
      const lean = (tip || (x < b.x + b.w / 2 ? -1 : 1)) * 0.55;
      const len = 8 + rand() * 4;
      ctx.strokeStyle = greens[Math.floor(rand() * greens.length)];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean * len, y + side * 0.8 * len);
      ctx.stroke();
    }
  }
  // The stem
  ctx.strokeStyle = 'rgba(92, 64, 40, 0.75)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(b.x - 10, cy);
  ctx.lineTo(b.x + b.w + 10, cy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160, 120, 80, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x - 10, cy - 1.5);
  ctx.lineTo(b.x + b.w + 10, cy - 1.5);
  ctx.stroke();
}

/** A tinsel garland: a twist of gold with a fringe of strands and the odd sparkle. */
export function drawTinselWall(ctx: Ctx, pts: Point[]) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Shade under it
  ctx.save();
  ctx.translate(3, 5);
  trace(ctx, pts, false);
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(10, 20, 10, 0.35)';
  ctx.stroke();
  ctx.restore();
  trace(ctx, pts, false);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#b8862a';
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#e8b730';
  ctx.stroke();
  // Strands
  const rand = rand32(Math.round(pts[0][0] * 13 + pts[0][1]));
  ctx.lineWidth = 1.3;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let d = 0; d < len; d += 3) {
      const x = ax + ((bx - ax) * d) / len;
      const y = ay + ((by - ay) * d) / len;
      const s = (rand() - 0.5) * 2;
      const r = 4 + rand() * 4;
      ctx.strokeStyle = rand() < 0.3 ? '#fff1b0' : rand() < 0.5 ? '#d9a531' : '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + nx * s * r + (rand() - 0.5) * 3, y + ny * s * r + (rand() - 0.5) * 3);
      ctx.stroke();
    }
  }
  // Sparkles
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 10 + rand() * 20; d < len; d += 35 + rand() * 25) {
      const x = ax + ((bx - ax) * d) / len;
      const y = ay + ((by - ay) * d) / len;
      ctx.fillStyle = 'rgba(255, 255, 240, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Lights

/** A light string bridge: a warm walkway of light, with the wire and its little bulbs down the middle. */
export function lightString(poly: Point[], seed: number) {
  return piece(poly, 12, (ctx, local) => {
    const b = boundsOf(local, 0);
    const horizontal = b.w >= b.h;
    const glow = horizontal ? ctx.createLinearGradient(0, b.y, 0, b.y + b.h) : ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.15)');
    glow.addColorStop(0.5, 'rgba(255, 230, 160, 0.5)');
    glow.addColorStop(1, 'rgba(255, 210, 120, 0.15)');
    trace(ctx, local);
    ctx.fillStyle = glow;
    ctx.fill();
    // The wire, sagging a little, with a bulb every so often
    const n = 7;
    const along = horizontal ? b.w : b.h;
    const wire = (t: number): Point => {
      const sag = Math.sin(t * Math.PI) * 6;
      return horizontal ? [b.x + t * along, b.y + b.h / 2 + sag] : [b.x + b.w / 2 + sag, b.y + t * along];
    };
    ctx.strokeStyle = '#173d22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const [x, y] = wire(i / 30);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let k = 0; k < n; k++) {
      const [x, y] = wire((k + 0.5) / n);
      const color = BULB_COLORS[(k + seed) % BULB_COLORS.length];
      const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y + (k % 2 ? 4 : -4), 3.5, 5, 0, 0, TAU);
      ctx.fill();
    }
  });
}

/** One of the big bulbs the cup rides in: glowing glass on a short neck, with its socket at the branch. */
export function bulbPlatform(poly: Point[], center: Point, seed: number) {
  const color = BULB_COLORS[seed % BULB_COLORS.length];
  return piece(poly, 24, (ctx, local, at) => {
    const [cx, cy] = at(center);
    const xs = local.map((p) => p[0]);
    const ys = local.map((p) => p[1]);
    const r = Math.max(...xs.map((x) => Math.abs(x - cx)), ...ys.map((y) => Math.abs(y - cy))) * 0.62;
    // Glow around it
    const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.6);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalAlpha = 1;
    // Glass
    const glass = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.4);
    glass.addColorStop(0, '#ffffff');
    glass.addColorStop(0.25, color);
    glass.addColorStop(1, 'rgba(40, 10, 30, 0.9)');
    trace(ctx, local);
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.stroke();
    // Socket where the neck meets the branch
    const [n0, n1] = [local[0], local[local.length - 1]];
    const mx = (n0[0] + n1[0]) / 2;
    const my = (n0[1] + n1[1]) / 2;
    const ux = (mx - cx) / Math.hypot(mx - cx, my - cy);
    const uy = (my - cy) / Math.hypot(mx - cx, my - cy);
    ctx.save();
    ctx.translate(mx - ux * 10, my - uy * 10);
    ctx.rotate(Math.atan2(uy, ux));
    const half = Math.hypot(n1[0] - n0[0], n1[1] - n0[1]) / 2 + 2;
    ctx.fillStyle = '#2f6b3f';
    ctx.fillRect(-10, -half, 22, half * 2);
    ctx.strokeStyle = 'rgba(200, 230, 170, 0.5)';
    ctx.lineWidth = 1.5;
    for (let k = -6; k <= 8; k += 5) {
      ctx.beginPath();
      ctx.moveTo(k, -half);
      ctx.lineTo(k, half);
      ctx.stroke();
    }
    ctx.restore();
    // Highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.32, r * 0.14, -0.6, 0, TAU);
    ctx.fill();
  });
}

/** A bauble bumper: a glossy glass ball with a gold cap. */
export function bauble(radius: number, seed: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 10);
  const c = size / 2;
  const color = ['#c62a3d', '#2a6fc6', '#c69b2a', '#7a2ac6'][seed % 4];
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(c - radius * 0.35, c - radius * 0.4, radius * 0.1, c, c, radius);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, color);
      g.addColorStop(1, 'rgba(20, 10, 30, 1)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      // A band of gold glitter round the middle
      ctx.strokeStyle = 'rgba(255, 215, 90, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(c, c, radius * 0.98, radius * 0.3, 0, 0, TAU);
      ctx.stroke();
      // Cap
      ctx.fillStyle = '#e8c35a';
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.22, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#a07a1e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    },
  });
}

// ---------------------------------------------------------------------------
// Around the course

/** A thin thread with a little gold hook at the bottom. */
function thread(ctx: Ctx, x: number, y0: number, y1: number) {
  ctx.strokeStyle = 'rgba(230, 220, 200, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1 - 4);
  ctx.stroke();
  ctx.strokeStyle = '#e8c35a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y1 - 1, 3, Math.PI, 0);
  ctx.stroke();
}

function glassBall(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = '#c9a54a';
  ctx.fillRect(x - r * 0.3, y - r - 4, r * 0.6, 6);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, color);
  g.addColorStop(1, 'rgba(15, 8, 25, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.98, r * 0.28, 0, 0, TAU);
  ctx.stroke();
}

/** A long glass drop, tapering to a point. */
function finial(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = '#c9a54a';
  ctx.fillRect(x - 4 * s, y - 4, 8 * s, 6);
  const g = ctx.createLinearGradient(x - 10 * s, 0, x + 10 * s, 0);
  g.addColorStop(0, 'rgba(20, 10, 30, 1)');
  g.addColorStop(0.35, '#ffffff');
  g.addColorStop(0.5, color);
  g.addColorStop(1, 'rgba(20, 10, 30, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + 16 * s, y + 6 * s, x + 12 * s, y + 26 * s, x, y + 52 * s);
  ctx.bezierCurveTo(x - 12 * s, y + 26 * s, x - 16 * s, y + 6 * s, x, y);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.5)';
  ctx.lineWidth = 1.2;
  for (const t of [0.3, 0.5]) {
    ctx.beginPath();
    ctx.ellipse(x, y + 52 * s * t, 9 * s * (1 - t * 0.6), 2.5 * s, 0, 0, TAU);
    ctx.stroke();
  }
}

/** A candy cane hung by its crook. */
function candyCane(ctx: Ctx, x: number, y: number, s: number) {
  const path = () => {
    ctx.beginPath();
    ctx.arc(x + 8 * s, y + 8 * s, 8 * s, Math.PI, 0);
    ctx.moveTo(x, y + 8 * s);
    ctx.lineTo(x, y + 60 * s);
  };
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 7 * s;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  path();
  ctx.setLineDash([5 * s, 5 * s]);
  ctx.strokeStyle = '#d62839';
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A gold star ornament. */
function starOrnament(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + r + Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(x - r * 0.2, y + r * 0.8, 1, x, y + r, r);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(1, '#d9a531');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#a07a1e';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** A gingerbread man, iced. */
function gingerbreadMan(ctx: Ctx, x: number, y: number, s: number) {
  ctx.fillStyle = '#b8733d';
  ctx.beginPath();
  ctx.arc(x, y + 9 * s, 9 * s, 0, TAU);
  ctx.roundRect(x - 9 * s, y + 16 * s, 18 * s, 22 * s, 6 * s);
  ctx.roundRect(x - 21 * s, y + 19 * s, 42 * s, 9 * s, 4.5 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y + 34 * s);
  ctx.lineTo(x - 10 * s, y + 50 * s);
  ctx.moveTo(x + 5 * s, y + 34 * s);
  ctx.lineTo(x + 10 * s, y + 50 * s);
  ctx.lineWidth = 9 * s;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#b8733d';
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y + 11 * s, 4 * s, 0.2, Math.PI - 0.2);
  ctx.moveTo(x - 17 * s, y + 21 * s);
  ctx.lineTo(x - 17 * s, y + 26 * s);
  ctx.moveTo(x + 17 * s, y + 21 * s);
  ctx.lineTo(x + 17 * s, y + 26 * s);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const [dx, dy] of [[-3, 7], [3, 7]]) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, 1.3 * s, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#d62839';
  for (const dy of [20, 27]) {
    ctx.beginPath();
    ctx.arc(x, y + dy * s, 2 * s, 0, TAU);
    ctx.fill();
  }
}

/** A white snowflake ornament. */
function snowflake(ctx: Ctx, x: number, y: number, r: number) {
  const cy = y + r;
  ctx.strokeStyle = '#eef6ff';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU - Math.PI / 2;
    const [ex2, ey2] = [x + Math.cos(a) * r, cy + Math.sin(a) * r];
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(ex2, ey2);
    for (const side of [-1, 1]) {
      const b = a + side * 0.6;
      const [mx, my] = [x + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6];
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(b) * r * 0.3, my + Math.sin(b) * r * 0.3);
    }
    ctx.stroke();
  }
}

/** Ornaments hanging round the edges of the view, off the course. */
function hangings(ctx: Ctx) {
  // From somewhere higher up the tree
  thread(ctx, 90, 0, 140);
  glassBall(ctx, 90, 158, 16, '#c62a3d');
  thread(ctx, 300, 0, 210);
  finial(ctx, 300, 212, 1, '#5b9be0');
  thread(ctx, 470, 0, 110);
  candyCane(ctx, 470, 108, 1);
  thread(ctx, 845, 0, 185);
  starOrnament(ctx, 845, 185, 20);
  thread(ctx, 1235, 0, 160);
  gingerbreadMan(ctx, 1235, 160, 0.9);
  // From the undersides of the branches
  thread(ctx, 210, 500, 585);
  snowflake(ctx, 210, 585, 20);
  thread(ctx, 330, 500, 560);
  glassBall(ctx, 330, 578, 13, '#2fa86a');
  thread(ctx, 1140, 500, 570);
  finial(ctx, 1140, 572, 0.8, '#e8b730');
}

/** Gold garland swagged across the tree behind, faint. */
function swags(ctx: Ctx) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x0, x1, y, sag] of [
    [-20, 560, 40, 60],
    [560, 1300, 30, 70],
    [-20, 700, 690, -50],
    [700, 1300, 700, -40],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(232, 183, 48, 0.16)';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 230, 150, 0.22)';
    ctx.stroke();
  }
  ctx.restore();
}

/** The rest of the tree, dim behind the branches, with the star's glow above. */
export function treeSurroundings(ctx: Ctx) {
  // Star glow at the very top
  const glow = ctx.createRadialGradient(640, -40, 10, 640, -40, 320);
  glow.addColorStop(0, 'rgba(255, 230, 150, 0.35)');
  glow.addColorStop(1, 'rgba(255, 230, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 400);
  // The tree tapering up toward it
  for (const [half, top, alpha] of [
    [760, -60, 0.16],
    [520, 20, 0.12],
  ] as const) {
    ctx.fillStyle = `rgba(20, 70, 40, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(640, top);
    ctx.lineTo(640 + half, 760);
    ctx.lineTo(640 - half, 760);
    ctx.closePath();
    ctx.fill();
  }
  // A strand of lights draped across the tree behind, softly lit
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const x = 60 + t * 1160;
    const y = 668 + Math.sin(t * Math.PI) * -40;
    const color = BULB_COLORS[i % BULB_COLORS.length];
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  swags(ctx);
  hangings(ctx);
}
