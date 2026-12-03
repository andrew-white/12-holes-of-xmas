import * as ex from 'excalibur';
import type { Point } from '../holes/types';

/**
 * Hole 7's giant mug of cocoa, seen from above and in front: the cocoa is the course, the mug's lip
 * is its edge, and the body and handle hang below it in space. Also what's in the cocoa: froth,
 * a spoon, and the marshmallows.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const VIEW_H = 720;

/** Lip width at the sides (it looks thinner at the far and near sides, seen at a slant). */
const LIP = 17;
/** How much of the mug's inside wall shows above the cocoa, at the far side. */
const INNER = 18;

const GLAZE = { light: '#e04a52', mid: '#bf2a36', dark: '#7d1520', deep: '#560d16' };
const CREAM = { light: '#fbf3e6', mid: '#efe1ca', dark: '#c9b293' };

export interface Mug {
  cx: number;
  cy: number;
  /** The cocoa's ellipse (the course's ground). */
  rx: number;
  ry: number;
}

export function mugOf(ground: Point[]): Mug {
  const xs = ground.map((p) => p[0]);
  const ys = ground.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
}

/** The rim, seen at a slant: inner edge (where the inside wall meets the lip) and outer edge. */
function rim(m: Mug) {
  const k = m.ry / m.rx;
  const cy = m.cy - INNER / 2;
  return {
    cy,
    inner: { rx: m.rx + 1, ry: m.ry + INNER / 2 },
    outer: { rx: m.rx + LIP, ry: m.ry + INNER / 2 + LIP * k * 1.4 },
  };
}

function ellipsePath(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, ccw = false) {
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU, ccw);
}

// ---------------------------------------------------------------------------
// Behind the course: the mug's body, handle and steam

export function drawMugBody(ctx: Ctx, m: Mug) {
  const r = rim(m);
  const left = m.cx - r.outer.rx;
  const right = m.cx + r.outer.rx;
  const top = r.cy;

  drawSteam(ctx, m, r.cy - r.outer.ry);
  drawHandle(ctx, right, top);

  // Glazed body: a cylinder lit from the upper left.
  const body = ctx.createLinearGradient(left, 0, right, 0);
  body.addColorStop(0, GLAZE.dark);
  body.addColorStop(0.08, GLAZE.mid);
  body.addColorStop(0.2, GLAZE.light);
  body.addColorStop(0.45, GLAZE.mid);
  body.addColorStop(0.82, GLAZE.dark);
  body.addColorStop(1, GLAZE.deep);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, VIEW_H - top + 10);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();

  // A cream Fair Isle band round the mug: two rules and a row of snowflakes, all following its curve.
  const along = (d: number) => {
    ctx.beginPath();
    ctx.ellipse(m.cx, r.cy + d, r.outer.rx, r.outer.ry, 0, 0, Math.PI);
  };
  const BAND = [44, 104];
  ctx.strokeStyle = 'rgba(251, 243, 230, 0.92)';
  for (const d of [BAND[0], BAND[0] + 9, BAND[1] - 9, BAND[1]]) {
    along(d);
    ctx.lineWidth = d === BAND[0] || d === BAND[1] ? 4 : 2;
    ctx.stroke();
  }
  const flakes = 26;
  for (let i = 0; i < flakes; i++) {
    const a = ((i + 0.5) / flakes) * Math.PI;
    const squeeze = Math.sin(a); // foreshortened round the sides
    if (squeeze < 0.18) continue;
    const x = m.cx + Math.cos(a) * r.outer.rx;
    const y = r.cy + Math.sin(a) * r.outer.ry + (BAND[0] + BAND[1]) / 2;
    if (y > VIEW_H + 20) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(squeeze, 1);
    snowflake(ctx, i % 2 ? 11 : 8);
    ctx.restore();
  }

  // Shade the band's sides into the cylinder too.
  const roll = ctx.createLinearGradient(left, 0, right, 0);
  roll.addColorStop(0, 'rgba(40, 0, 10, 0.45)');
  roll.addColorStop(0.12, 'rgba(40, 0, 10, 0)');
  roll.addColorStop(0.75, 'rgba(40, 0, 10, 0)');
  roll.addColorStop(1, 'rgba(40, 0, 10, 0.55)');
  ctx.fillStyle = roll;
  ctx.fillRect(left, top, right - left, VIEW_H - top + 10);
  // A long gloss stripe
  const gloss = ctx.createLinearGradient(left + (right - left) * 0.13, 0, left + (right - left) * 0.2, 0);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(left, top, right - left, VIEW_H - top + 10);
  ctx.restore();
}

function snowflake(ctx: Ctx, s: number) {
  ctx.strokeStyle = 'rgba(251, 243, 230, 0.92)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    ctx.save();
    ctx.rotate((k / 6) * TAU);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s);
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(-s * 0.28, -s * 0.8);
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(s * 0.28, -s * 0.8);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHandle(ctx: Ctx, side: number, top: number) {
  const y0 = top + 70;
  const y1 = top + 230;
  const out = 84;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(side - 10, y0);
    ctx.bezierCurveTo(side + out * 1.25, y0 - 12, side + out * 1.1, y1 + 4, side - 10, y1);
  };
  ctx.save();
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 36;
  ctx.strokeStyle = GLAZE.deep;
  ctx.stroke();
  path();
  ctx.lineWidth = 30;
  ctx.strokeStyle = GLAZE.dark;
  ctx.stroke();
  ctx.translate(-3, -3);
  path();
  ctx.lineWidth = 20;
  ctx.strokeStyle = GLAZE.mid;
  ctx.stroke();
  ctx.translate(-2, -2);
  path();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 220, 220, 0.45)';
  ctx.stroke();
  ctx.restore();
}

/** Faint curls of steam off the top of the cocoa. */
function drawSteam(ctx: Ctx, m: Mug, rimTop: number) {
  ctx.save();
  ctx.lineCap = 'round';
  const wisps: [number, number, number][] = [
    [m.cx - 190, 1, 0.9],
    [m.cx + 40, -1, 1.1],
    [m.cx + 250, 1, 0.8],
  ];
  for (const [x, turn, size] of wisps) {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x, rimTop + 4);
      ctx.bezierCurveTo(x + turn * 40 * size, rimTop - 40 * size, x - turn * 50 * size, rimTop - 70 * size, x + turn * 10 * size, rimTop - 110 * size);
    };
    for (const [w, a] of [
      [26, 0.035],
      [16, 0.05],
      [7, 0.06],
    ]) {
      path();
      ctx.lineWidth = w * size;
      ctx.strokeStyle = `rgba(255, 245, 235, ${a})`;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The edge of the course: the inside wall above the cocoa, and the lip

export function drawMugLip(ctx: Ctx, m: Mug) {
  const r = rim(m);
  ctx.save();

  // The inside wall, showing between the lip and the cocoa at the far side.
  ctx.beginPath();
  ellipsePath(ctx, m.cx, r.cy, r.inner.rx, r.inner.ry);
  ellipsePath(ctx, m.cx, m.cy, m.rx, m.ry, true);
  const wall = ctx.createLinearGradient(0, r.cy - r.inner.ry, 0, m.cy - m.ry + 6);
  wall.addColorStop(0, CREAM.mid);
  wall.addColorStop(1, CREAM.dark);
  ctx.fillStyle = wall;
  ctx.fill('evenodd');
  // The far-left inside is in the lip's shade; the far right catches the light.
  const across = ctx.createLinearGradient(m.cx - m.rx, 0, m.cx + m.rx, 0);
  across.addColorStop(0, 'rgba(70, 35, 20, 0.35)');
  across.addColorStop(0.5, 'rgba(70, 35, 20, 0)');
  across.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
  ctx.fillStyle = across;
  ctx.fill('evenodd');

  // A cocoa line where the drink meets the wall.
  ctx.beginPath();
  ellipsePath(ctx, m.cx, m.cy, m.rx + 1, m.ry + 1);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(120, 60, 30, 0.55)';
  ctx.stroke();

  // The lip: red glaze rolled over the top, with a cream edge where the inside glaze starts.
  ctx.beginPath();
  ellipsePath(ctx, m.cx, r.cy, r.outer.rx, r.outer.ry);
  ellipsePath(ctx, m.cx, r.cy, r.inner.rx, r.inner.ry, true);
  const lip = ctx.createLinearGradient(m.cx - r.outer.rx, r.cy - r.outer.ry, m.cx + r.outer.rx * 0.6, r.cy + r.outer.ry);
  lip.addColorStop(0, GLAZE.light);
  lip.addColorStop(0.5, GLAZE.mid);
  lip.addColorStop(1, GLAZE.dark);
  ctx.fillStyle = lip;
  ctx.fill('evenodd');

  ctx.beginPath();
  ellipsePath(ctx, m.cx, r.cy, r.inner.rx + 1.5, r.inner.ry + 1);
  ctx.lineWidth = 3;
  ctx.strokeStyle = CREAM.light;
  ctx.stroke();

  // Its rounded top: a highlight along the upper left, shade along the lower right.
  const midRx = (r.inner.rx + r.outer.rx) / 2;
  const midRy = (r.inner.ry + r.outer.ry) / 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(m.cx, r.cy - 1, midRx, midRy, 0, Math.PI * 1.02, Math.PI * 1.42);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 235, 235, 0.75)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(m.cx, r.cy - 1, midRx, midRy, 0, Math.PI * 1.5, Math.PI * 1.56);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 235, 235, 0.6)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(m.cx, r.cy + 1.5, midRx, midRy, 0, Math.PI * 0.05, Math.PI * 0.6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(50, 0, 10, 0.3)';
  ctx.stroke();

  // The front of the lip rolls over into the body.
  ctx.beginPath();
  ctx.ellipse(m.cx, r.cy, r.outer.rx, r.outer.ry, 0, 0, Math.PI);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(40, 0, 8, 0.55)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(m.cx, r.cy + 3, r.outer.rx - 1, r.outer.ry, 0, Math.PI * 0.55, Math.PI * 0.95);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 200, 200, 0.35)';
  ctx.stroke();
  ctx.restore();
}

/** The lip's shadow on the cocoa: the light is upper left, so it falls inside the far-left rim. */
export function drawLipShadow(ctx: Ctx, m: Mug) {
  ctx.save();
  ctx.beginPath();
  ellipsePath(ctx, m.cx, m.cy, m.rx, m.ry);
  ctx.clip();
  for (const [w, a] of [
    [30, 0.1],
    [18, 0.14],
    [8, 0.18],
  ]) {
    ctx.beginPath();
    ellipsePath(ctx, m.cx - 6, m.cy - 9, m.rx, m.ry);
    ctx.lineWidth = w;
    ctx.strokeStyle = `rgba(20, 6, 0, ${a})`;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The cocoa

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

/** A clump of froth floating on the cocoa: overlapping soft bubbles of foam. */
function froth(ctx: Ctx, x: number, y: number, size: number, rand: () => number) {
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * size * 0.55;
    puffs.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, size * (0.22 + rand() * 0.25)]);
  }
  const all = (grow: number, color: string, dx = 0, dy = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [px, py, r] of puffs) {
      ctx.moveTo(px + dx + r + grow, py + dy);
      ctx.arc(px + dx, py + dy, r + grow, 0, TAU);
    }
    ctx.fill();
  };
  all(2, 'rgba(60, 25, 8, 0.12)', 0.5, 1); // soaking in at the edge
  all(0, 'rgba(196, 150, 106, 0.75)');
  all(-size * 0.08, 'rgba(222, 188, 148, 0.4)', -size * 0.04, -size * 0.05);
  for (let i = 0; i < 6; i++) {
    const [px, py, r] = puffs[Math.floor(rand() * puffs.length)];
    ctx.beginPath();
    ctx.arc(px + (rand() - 0.5) * r, py + (rand() - 0.5) * r, 1 + rand() * 2, 0, TAU);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(250, 230, 200, 0.5)';
    ctx.stroke();
  }
}

/** The cocoa: glossy and dark, a ring of froth clinging to the mug, a few clumps adrift, a faint stirred swirl. */
export function drawCocoa(ctx: Ctx, m: Mug) {
  const g = ctx.createRadialGradient(m.cx - m.rx * 0.25, m.cy - m.ry * 0.35, 10, m.cx, m.cy, m.rx * 1.05);
  g.addColorStop(0, '#6e3a22');
  g.addColorStop(0.6, '#5a2e1a');
  g.addColorStop(1, '#3f1e10');
  ctx.fillStyle = g;
  ctx.fillRect(m.cx - m.rx, m.cy - m.ry, m.rx * 2, m.ry * 2);

  // The stir: a couple of faint spiral sweeps of lighter cocoa.
  ctx.save();
  ctx.lineCap = 'round';
  for (const [k, a0, a1, w] of [
    [0.72, 3.6, 5.4, 16],
    [0.5, 0.4, 2.3, 12],
    [0.3, 3.9, 5.6, 9],
  ]) {
    ctx.beginPath();
    ctx.ellipse(m.cx, m.cy, m.rx * k, m.ry * k, 0, a0, a1);
    ctx.lineWidth = w;
    ctx.strokeStyle = 'rgba(150, 90, 55, 0.12)';
    ctx.stroke();
  }
  ctx.restore();

  // Froth clinging round the edge: a soft band, with a scalloped inner edge of bubbles.
  const rand = rand32(7);
  ctx.save();
  for (const [w, a] of [
    [30, 0.25],
    [18, 0.45],
  ]) {
    ctx.beginPath();
    ctx.ellipse(m.cx, m.cy, m.rx - 2, m.ry - 2, 0, 0, TAU);
    ctx.lineWidth = w;
    ctx.strokeStyle = `rgba(196, 150, 106, ${a})`;
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU + rand() * 0.03;
    const inset = 8 + rand() * 7;
    const x = m.cx + Math.cos(a) * (m.rx - inset);
    const y = m.cy + Math.sin(a) * (m.ry - inset * (m.ry / m.rx) - 3);
    froth(ctx, x, y, 12 + rand() * 10, rand);
  }
  // A few clumps adrift
  for (const [fx, fy, size] of [
    [-0.5, 0.12, 40],
    [0.18, 0.6, 32],
    [-0.2, -0.5, 28],
  ]) {
    froth(ctx, m.cx + fx * m.rx, m.cy + fy * m.ry, size, rand);
  }
}

// ---------------------------------------------------------------------------
// Things in the cocoa

/** A spoon: polished steel, its bowl catching the light. */
export function drawSpoon(ctx: Ctx, pts: Point[]) {
  const trace = () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  };
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  ctx.save();
  ctx.lineJoin = 'round';
  // Thickness
  for (let dy = 4; dy > 0; dy--) {
    ctx.save();
    ctx.translate(0, dy);
    trace();
    ctx.fillStyle = '#5d6570';
    ctx.fill();
    ctx.restore();
  }
  trace();
  const steel = ctx.createLinearGradient(x0, y0, x1, y1);
  steel.addColorStop(0, '#f4f7fb');
  steel.addColorStop(0.35, '#b9c2cd');
  steel.addColorStop(0.55, '#e3e8ee');
  steel.addColorStop(1, '#8a94a0');
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(40, 48, 60, 0.7)';
  ctx.stroke();
  ctx.restore();
}

/** The bowl's dip and shine, on top of drawSpoon. `bowl` is its centre; `angle` the handle's direction. */
export function drawSpoonBowl(ctx: Ctx, x: number, y: number, angle: number, long: number, wide: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const dip = ctx.createRadialGradient(-long * 0.25, -wide * 0.25, 2, 0, 0, long);
  dip.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  dip.addColorStop(0.35, 'rgba(160, 170, 182, 0.4)');
  dip.addColorStop(1, 'rgba(60, 70, 82, 0.45)');
  ctx.beginPath();
  ctx.ellipse(0, 0, long * 0.78, wide * 0.72, 0, 0, TAU);
  ctx.fillStyle = dip;
  ctx.fill();
  // A smear of cocoa in the bowl
  ctx.beginPath();
  ctx.ellipse(long * 0.2, wide * 0.15, long * 0.38, wide * 0.3, 0.2, 0, TAU);
  ctx.fillStyle = 'rgba(90, 46, 26, 0.55)';
  ctx.fill();
  ctx.restore();
}

/**
 * A jumbo marshmallow floating in the cocoa, having a lovely time: a squat cylinder seen from
 * above and in front, with a happy face on its front and little arms waving in the air.
 * `idle` waves its arms (`seed` sets the tempo, so they don't all wave in step); `whee` is for
 * when it's been knocked flying: arms straight up and mouth wide open.
 */
export function marshmallow(radius: number, seed = 0): { idle: ex.Animation; whee: ex.Canvas } {
  const pad = 14;
  const size = Math.ceil(radius * 2 + pad * 2);
  const c = size / 2;
  const rx = radius * 0.9;
  const ry = radius * 0.48;
  const tall = radius * 0.85;
  const topY = c - tall / 2 - 2;
  const frontY = topY + ry + tall / 2 - 1; // middle of the front face
  const frame = (lift: number, whee = false) =>
    new ex.Canvas({
      width: size,
      height: size,
      cache: true,
      draw: (ctx) => {
        // Ripple ring where it sits in the cocoa
        ctx.beginPath();
        ctx.ellipse(c, topY + tall + 1, rx + 4, ry + 3, 0, 0, TAU);
        ctx.fillStyle = 'rgba(40, 15, 4, 0.4)';
        ctx.fill();

        // Arms, behind the body: out from the sides, up in the air, with little round hands.
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          const sx = c + side * (rx - 2);
          const sy = frontY - 2;
          const a = lift; // radians above horizontal
          const ex1 = sx + side * Math.cos(a) * 8;
          const ey1 = sy - Math.sin(a) * 8;
          const ex2 = ex1 + side * Math.cos(a + 0.5) * 6;
          const ey2 = ey1 - Math.sin(a + 0.5) * 6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ex1, ey1, ex2, ey2);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#b9a58c';
          ctx.stroke();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = '#fbf4ea';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ex2, ey2, 2.8, 0, TAU);
          ctx.fillStyle = '#fbf4ea';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#b9a58c';
          ctx.stroke();
        }

        // Side
        const side = ctx.createLinearGradient(c - rx, 0, c + rx, 0);
        side.addColorStop(0, '#efe4d4');
        side.addColorStop(0.35, '#fffaf3');
        side.addColorStop(1, '#d6c5ae');
        ctx.beginPath();
        ctx.ellipse(c, topY + tall, rx, ry, 0, 0, Math.PI);
        ctx.lineTo(c - rx, topY);
        ctx.ellipse(c, topY, rx, ry, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fillStyle = side;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(170, 140, 110, 0.5)';
        ctx.stroke();
        // A damp cocoa line round the bottom
        ctx.beginPath();
        ctx.ellipse(c, topY + tall, rx, ry, 0, Math.PI * 0.08, Math.PI * 0.92);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(140, 85, 50, 0.55)';
        ctx.stroke();
        // Top
        const top = ctx.createRadialGradient(c - rx * 0.3, topY - ry * 0.3, 1, c, topY, rx);
        top.addColorStop(0, '#ffffff');
        top.addColorStop(0.7, '#fbf5ec');
        top.addColorStop(1, '#e9dccb');
        ctx.beginPath();
        ctx.ellipse(c, topY, rx, ry, 0, 0, TAU);
        ctx.fillStyle = top;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(170, 140, 110, 0.5)';
        ctx.stroke();

        // Happy face: squinty smiling eyes, a big grin, rosy cheeks.
        ctx.fillStyle = 'rgba(255, 140, 150, 0.55)';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(c + s * 9.5, frontY + 2, 3, 2, 0, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = '#4a2a1a';
        ctx.lineWidth = 1.8;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(c + s * 5, frontY - 1, 2.4, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        }
        ctx.beginPath();
        if (whee) ctx.ellipse(c, frontY + 4, 2.6, 3.2, 0, 0, TAU);
        else {
          ctx.arc(c, frontY + 1, 4, Math.PI * 0.12, Math.PI * 0.88);
          ctx.closePath();
        }
        ctx.fillStyle = '#6b2a2a';
        ctx.fill();
        ctx.stroke();
      },
    });
  const tempo = 240 + (seed % 5) * 35;
  const anim = new ex.Animation({
    frames: [
      { graphic: frame(0.55), duration: tempo },
      { graphic: frame(1.05), duration: tempo },
    ],
    strategy: ex.AnimationStrategy.Loop,
  });
  anim.goToFrame(seed % 2);
  return { idle: anim, whee: frame(1.45, true) };
}
