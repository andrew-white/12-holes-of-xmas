/**
 * The little scenes painted on each planet ornament on the map, so every hole's theme reads at a
 * glance. Each painter draws in a unit frame: the ornament's middle is (0, 0) and its radius is 1.
 * The caller has already clipped to the ball, and adds the glassy shading and rim on top.
 */

import * as ex from 'excalibur';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function dot(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function vertical(ctx: Ctx, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, -1, 0, 1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(-1.5, -1.5, 3, 3);
}

function snowflakes(ctx: Ctx, pts: [number, number, number][]) {
  for (const [x, y, r] of pts) dot(ctx, x, y, r, 'rgba(255, 255, 255, 0.9)');
}

/** A little cottage standing on `y`, `w` wide. */
function cottage(ctx: Ctx, x: number, y: number, w: number, wall: string) {
  const h = w * 0.62;
  // Chimney and a puff of smoke
  ctx.fillStyle = '#7a4a3a';
  ctx.fillRect(x + w * 0.18, y - h - w * 0.42, w * 0.14, w * 0.3);
  dot(ctx, x + w * 0.3, y - h - w * 0.55, w * 0.09, 'rgba(255,255,255,0.55)');
  dot(ctx, x + w * 0.42, y - h - w * 0.72, w * 0.12, 'rgba(255,255,255,0.4)');
  ctx.fillStyle = wall;
  ctx.fillRect(x - w / 2, y - h, w, h);
  // Roof, with snow on it
  ctx.fillStyle = '#d62839';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - h + 0.01);
  ctx.lineTo(x, y - h - w * 0.45);
  ctx.lineTo(x + w * 0.62, y - h + 0.01);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - h - w * 0.23);
  ctx.lineTo(x, y - h - w * 0.45);
  ctx.lineTo(x + w * 0.3, y - h - w * 0.23);
  ctx.quadraticCurveTo(x, y - h - w * 0.3, x - w * 0.3, y - h - w * 0.23);
  ctx.fill();
  // A lit window and the door
  ctx.fillStyle = '#ffd96b';
  ctx.fillRect(x - w * 0.34, y - h * 0.7, w * 0.22, w * 0.2);
  ctx.fillStyle = '#6b3a24';
  ctx.fillRect(x + w * 0.08, y - h * 0.62, w * 0.2, h * 0.62);
}

// ---- 1 Up on the Moontop: a peppermint moon with a cottage on top ---------------------------
function moontop(ctx: Ctx) {
  vertical(ctx, '#141d45', '#2f3d7a');
  snowflakes(ctx, [
    [-0.55, -0.55, 0.035],
    [0.5, -0.62, 0.03],
    [0.7, -0.15, 0.025],
    [-0.75, -0.1, 0.025],
  ]);
  // A crescent moon in the sky
  dot(ctx, 0.48, -0.45, 0.17, '#fff4c2');
  dot(ctx, 0.56, -0.5, 0.15, '#1a2453');
  // The moon's surface, peppermint striped
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 1.25, 1.02, 0, TAU);
  ctx.clip();
  ctx.fillStyle = '#f4eef2';
  ctx.fillRect(-1.5, 0, 3, 2);
  ctx.fillStyle = 'rgba(214, 40, 57, 0.85)';
  for (let k = 0; k < 10; k++) {
    const a0 = (k / 10) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 1.25);
    ctx.arc(0, 1.25, 1.1, a0, a0 + TAU / 20);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, y, r] of [
    [-0.5, 0.55, 0.1],
    [0.45, 0.5, 0.08],
    [0.05, 0.78, 0.12],
  ]) {
    ctx.fillStyle = 'rgba(120, 40, 60, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  cottage(ctx, -0.12, 0.28, 0.5, '#d9b48a');
}

// ---- 2 Dashing Through the Slow: a banked luge run on ice -----------------------------------
function luge(ctx: Ctx) {
  vertical(ctx, '#e4f5ff', '#8fcaee');
  const run = () => {
    ctx.beginPath();
    ctx.moveTo(-1.3, 0.55);
    ctx.bezierCurveTo(-0.2, 1.05, 0.15, -0.95, 1.3, -0.4);
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3f8fd6';
  ctx.lineWidth = 0.56;
  run();
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.4;
  run();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(63, 143, 214, 0.35)';
  ctx.lineWidth = 0.04;
  ctx.setLineDash([0.12, 0.1]);
  run();
  ctx.stroke();
  ctx.setLineDash([]);
  // The ornament whizzing down it, with speed lines
  dot(ctx, 0.12, -0.04, 0.12, '#d62839');
  dot(ctx, 0.08, -0.08, 0.04, 'rgba(255,255,255,0.8)');
  ctx.strokeStyle = 'rgba(63, 143, 214, 0.8)';
  ctx.lineWidth = 0.035;
  for (const k of [0, 1, 2]) {
    ctx.beginPath();
    ctx.moveTo(-0.08 - k * 0.04, 0.06 + k * 0.09 - 0.08);
    ctx.lineTo(-0.36 - k * 0.04, 0.2 + k * 0.09 - 0.08);
    ctx.stroke();
  }
  // Snowdrifts
  dot(ctx, -0.55, -0.75, 0.32, '#ffffff');
  dot(ctx, -0.2, -0.85, 0.25, '#ffffff');
  dot(ctx, 0.62, 0.78, 0.36, '#ffffff');
  snowflakes(ctx, [
    [0.55, 0.1, 0.035],
    [-0.65, 0.05, 0.03],
    [0.2, 0.55, 0.03],
  ]);
}

// ---- 3 Gift Warp: wrapping paper, ribbon and a bow ------------------------------------------
function gift(ctx: Ctx) {
  vertical(ctx, '#2c7a4a', '#1b5534');
  for (let y = -1; y <= 1.01; y += 0.3) {
    for (let x = -1; x <= 1.01; x += 0.3) {
      const off = Math.round((y + 1) / 0.3) % 2 ? 0.15 : 0;
      dot(ctx, x + off, y, 0.045, '#ffd34d');
    }
  }
  // Ribbon
  ctx.fillStyle = '#d62839';
  ctx.fillRect(-0.15, -1.2, 0.3, 2.4);
  ctx.fillRect(-1.2, 0.05, 2.4, 0.3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(-0.1, -1.2, 0.05, 2.4);
  ctx.fillRect(-1.2, 0.1, 2.4, 0.05);
  // Bow on top of the knot
  ctx.fillStyle = '#e23447';
  ctx.strokeStyle = '#8f1424';
  ctx.lineWidth = 0.04;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 0.24, 0.02, 0.27, 0.15, s * 0.45, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.05, 0.25);
    ctx.lineTo(s * 0.28, 0.6);
    ctx.lineTo(s * 0.12, 0.58);
    ctx.closePath();
    ctx.fill();
  }
  dot(ctx, 0, 0.18, 0.1, '#b81f31');
}

// ---- 4 The Puttcracker Sweet: gingerbread with icing ----------------------------------------
function gingerbread(ctx: Ctx) {
  vertical(ctx, '#8f5530', '#6a3a1e');
  // Icing zigzags round the top and bottom
  ctx.strokeStyle = '#fff6ea';
  ctx.lineWidth = 0.07;
  ctx.lineJoin = 'round';
  for (const y of [-0.72, 0.74]) {
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) ctx.lineTo(-1.1 + i * 0.16, y + (i % 2 ? 0.08 : -0.08));
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) dot(ctx, -0.75 + i * 0.3, -0.92, 0.05, i % 2 ? '#ff9fc0' : '#8ee0a8');
  // A gingerbread man
  ctx.fillStyle = '#c98348';
  ctx.strokeStyle = '#fff6ea';
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.arc(0, -0.32, 0.17, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = 'round';
  const limb = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = '#c98348';
    ctx.lineWidth = 0.17;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  limb(-0.3, -0.05, 0.3, -0.05);
  limb(0, -0.15, 0, 0.2);
  limb(0, 0.15, -0.2, 0.48);
  limb(0, 0.15, 0.2, 0.48);
  // Icing trim and buttons
  ctx.strokeStyle = '#fff6ea';
  ctx.lineWidth = 0.035;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.25, -0.1);
    ctx.lineTo(s * 0.25, 0);
    ctx.moveTo(s * 0.11, 0.4);
    ctx.lineTo(s * 0.21, 0.4);
    ctx.stroke();
  }
  dot(ctx, -0.06, -0.35, 0.03, '#3a1d0e');
  dot(ctx, 0.06, -0.35, 0.03, '#3a1d0e');
  ctx.beginPath();
  ctx.arc(0, -0.3, 0.07, 0.3, Math.PI - 0.3);
  ctx.stroke();
  dot(ctx, 0, -0.04, 0.045, '#ff6b8a');
  dot(ctx, 0, 0.1, 0.045, '#6bd68e');
}

// ---- 5 Carol of the Belts: a conveyor belt of toys in the workshop --------------------------
function workshop(ctx: Ctx) {
  vertical(ctx, '#9a6d40', '#6f4a28');
  ctx.strokeStyle = 'rgba(60, 35, 15, 0.35)';
  ctx.lineWidth = 0.03;
  for (let y = -0.9; y < 1; y += 0.28) {
    ctx.beginPath();
    ctx.moveTo(-1.2, y);
    ctx.lineTo(1.2, y);
    ctx.stroke();
  }
  // The belt, with its rollers and arrows
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(-1.2, 0.1, 2.4, 0.36);
  ctx.fillStyle = '#4a5060';
  ctx.fillRect(-1.2, 0.1, 2.4, 0.05);
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 0.05;
  for (let x = -0.9; x < 1; x += 0.3) {
    ctx.beginPath();
    ctx.moveTo(x, 0.2);
    ctx.lineTo(x + 0.08, 0.28);
    ctx.lineTo(x, 0.36);
    ctx.stroke();
  }
  for (let x = -0.95; x < 1; x += 0.38) dot(ctx, x, 0.53, 0.07, '#8a90a0');
  // Toy blocks riding on it
  const block = (x: number, s: number, face: string, top: string, mark: string) => {
    const y = 0.1 - s;
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s * 0.3, y - s * 0.25);
    ctx.lineTo(x + s * 1.3, y - s * 0.25);
    ctx.lineTo(x + s, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + s, y);
    ctx.lineTo(x + s * 1.3, y - s * 0.25);
    ctx.lineTo(x + s * 1.3, y + s * 0.75);
    ctx.lineTo(x + s, y + s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = face;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = mark;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? s * 0.13 : s * 0.3;
      ctx.lineTo(x + s / 2 + Math.cos(a) * rr, y + s / 2 + Math.sin(a) * rr);
    }
    ctx.fill();
  };
  block(-0.62, 0.48, '#d62839', '#ff6b7f', '#ffffff');
  block(0.12, 0.36, '#1f9d55', '#6bd68e', '#ffd34d');
  // A gift going by up top
  ctx.fillStyle = '#3f8fd6';
  ctx.fillRect(0.3, -0.7, 0.34, 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0.44, -0.7, 0.06, 0.3);
}

// ---- 6 Over the Hill and Through the Snow: a snowy hill with the flag on top ---------------
function snowglobe(ctx: Ctx) {
  vertical(ctx, '#7fb6e6', '#d6ecff');
  // The hill, with the flag on top
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0.1, 0.95, 1.15, 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 170, 220, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0.45, 1.05, 0.8, 0.6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  ctx.moveTo(0.1, 0.16);
  ctx.lineTo(0.1, -0.3);
  ctx.stroke();
  ctx.fillStyle = '#d62839';
  ctx.beginPath();
  ctx.moveTo(0.1, -0.3);
  ctx.lineTo(0.38, -0.2);
  ctx.lineTo(0.1, -0.1);
  ctx.closePath();
  ctx.fill();
  cottage(ctx, -0.55, 0.62, 0.36, '#c98f8f');
  // Picket fence
  ctx.fillStyle = '#b8875a';
  ctx.strokeStyle = '#7a5434';
  ctx.lineWidth = 0.02;
  for (let i = 0; i < 6; i++) {
    const x = 0.15 + i * 0.13;
    ctx.beginPath();
    ctx.moveTo(x, 0.78);
    ctx.lineTo(x, 0.6);
    ctx.lineTo(x + 0.04, 0.55);
    ctx.lineTo(x + 0.08, 0.6);
    ctx.lineTo(x + 0.08, 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  snowflakes(ctx, [
    [-0.6, -0.5, 0.04],
    [-0.25, -0.75, 0.03],
    [0.55, -0.6, 0.04],
    [0.7, 0.05, 0.03],
    [-0.4, -0.1, 0.03],
    [-0.8, 0.2, 0.03],
  ]);
}

// ---- 7 We Wish You a 'Mallow Christmas: cocoa with happy marshmallows -----------------------
function cocoa(ctx: Ctx) {
  vertical(ctx, '#6a3820', '#3f1f10');
  ctx.strokeStyle = 'rgba(160, 100, 60, 0.45)';
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i * 0.32;
    const rr = 0.08 + i * 0.014;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.stroke();
  const mallow = (x: number, y: number, s: number, rot: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.roundRect(-s / 2 + 0.03, -s / 2 + 0.05, s, s, s * 0.3);
    ctx.fill();
    ctx.fillStyle = '#fff8ee';
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.3);
    ctx.fill();
    ctx.fillStyle = '#f2dcc8';
    ctx.fillRect(-s / 2 + s * 0.15, s * 0.2, s * 0.7, s * 0.1);
    dot(ctx, -s * 0.17, -s * 0.08, s * 0.07, '#3a2010');
    dot(ctx, s * 0.17, -s * 0.08, s * 0.07, '#3a2010');
    ctx.strokeStyle = '#3a2010';
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0.0, s * 0.16, 0.4, Math.PI - 0.4);
    ctx.stroke();
    dot(ctx, -s * 0.3, s * 0.08, s * 0.07, 'rgba(255, 140, 160, 0.6)');
    dot(ctx, s * 0.3, s * 0.08, s * 0.07, 'rgba(255, 140, 160, 0.6)');
    ctx.restore();
  };
  mallow(-0.38, -0.3, 0.46, -0.25);
  mallow(0.4, -0.1, 0.42, 0.3);
  mallow(-0.05, 0.45, 0.44, 0.1);
}

// ---- 8 Deck the Holes: a white bauble with a sprig of holly --------------------------------
function holly(ctx: Ctx) {
  vertical(ctx, '#fbf7ec', '#e4dcc6');
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-1.2, 0.62, 2.4, 0.14);
  ctx.fillRect(-1.2, -0.76, 2.4, 0.14);
  ctx.fillStyle = '#e8c35a';
  ctx.fillRect(-1.2, 0.8, 2.4, 0.04);
  ctx.fillRect(-1.2, -0.84, 2.4, 0.04);
  const leaf = (angle: number) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = '#2f8a4f';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const n = 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      ctx.lineTo(0.1 + t * 0.55, -0.2 + Math.sin(t * Math.PI) * -0.05 + (i % 2 ? -0.05 : 0.04));
    }
    ctx.lineTo(0.72, 0);
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      ctx.lineTo(0.1 + t * 0.55, 0.2 + Math.sin(t * Math.PI) * 0.05 + (i % 2 ? 0.05 : -0.04));
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b5c33';
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(0.05, 0);
    ctx.lineTo(0.66, 0);
    ctx.stroke();
    ctx.restore();
  };
  leaf(-2.5);
  leaf(-0.65);
  leaf(0.9);
  for (const [x, y] of [
    [-0.1, 0.02],
    [0.1, 0.06],
    [0, -0.14],
  ]) {
    dot(ctx, x, y, 0.13, '#c0392b');
    dot(ctx, x - 0.04, y - 0.04, 0.04, 'rgba(255,255,255,0.7)');
  }
}

// ---- 9 Coal in One: a knitted stocking, with a lump of coal --------------------------------
function stocking(ctx: Ctx) {
  ctx.fillStyle = '#b8322a';
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
  // Knit stitches
  ctx.strokeStyle = 'rgba(90, 10, 10, 0.35)';
  ctx.lineWidth = 0.03;
  for (let y = -0.5; y < 1.1; y += 0.13) {
    for (let x = -1.05; x < 1.1; x += 0.14) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.07, y + 0.08);
      ctx.lineTo(x + 0.14, y);
      ctx.stroke();
    }
  }
  // Fair Isle band
  ctx.fillStyle = '#ece0c6';
  ctx.fillRect(-1.2, -0.12, 2.4, 0.38);
  ctx.fillStyle = '#2f7a46';
  for (let x = -1.1; x < 1.1; x += 0.24) {
    ctx.beginPath();
    ctx.moveTo(x, 0.07);
    ctx.lineTo(x + 0.08, -0.04);
    ctx.lineTo(x + 0.16, 0.07);
    ctx.lineTo(x + 0.08, 0.18);
    ctx.closePath();
    ctx.fill();
  }
  // Fur cuff
  ctx.fillStyle = '#f7f3ea';
  ctx.fillRect(-1.2, -1.2, 2.4, 0.72);
  for (let x = -1.1; x < 1.15; x += 0.16) dot(ctx, x, -0.48, 0.1, '#f7f3ea');
  ctx.fillStyle = 'rgba(200, 190, 170, 0.5)';
  for (let x = -0.95; x < 1.1; x += 0.3) dot(ctx, x, -0.7, 0.05, 'rgba(200, 190, 170, 0.5)');
  // A lump of coal
  ctx.fillStyle = '#1f1f24';
  ctx.beginPath();
  for (const [x, y] of [
    [0.05, 0.42],
    [0.32, 0.36],
    [0.52, 0.5],
    [0.5, 0.75],
    [0.25, 0.86],
    [0.02, 0.72],
  ]) {
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 170, 200, 0.5)';
  ctx.beginPath();
  ctx.moveTo(0.14, 0.47);
  ctx.lineTo(0.3, 0.42);
  ctx.lineTo(0.22, 0.56);
  ctx.closePath();
  ctx.fill();
}

// ---- 10 I Saw Three Sleighs: a sleigh crossing the aurora over the ice ----------------------
function northpole(ctx: Ctx) {
  vertical(ctx, '#0c1838', '#24487e');
  // Aurora
  for (const [color, dy, w] of [
    ['rgba(107, 255, 176, 0.35)', -0.35, 0.3],
    ['rgba(107, 220, 255, 0.25)', -0.15, 0.22],
  ] as [string, number, number][]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = -1.1 + i * 0.11;
      ctx.lineTo(x, dy + Math.sin(x * 3.2) * 0.14);
    }
    ctx.stroke();
  }
  snowflakes(ctx, [
    [-0.6, -0.65, 0.03],
    [0.45, -0.75, 0.03],
    [0.8, -0.3, 0.025],
  ]);
  // Two ice floes and the gap between them
  ctx.fillStyle = '#e8f1fa';
  ctx.beginPath();
  ctx.moveTo(-1.2, 0.55);
  ctx.lineTo(-0.25, 0.5);
  ctx.lineTo(-0.15, 1.2);
  ctx.lineTo(-1.2, 1.2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.25, 0.48);
  ctx.lineTo(1.2, 0.52);
  ctx.lineTo(1.2, 1.2);
  ctx.lineTo(0.18, 1.2);
  ctx.fill();
  ctx.fillStyle = '#c9dcef';
  ctx.fillRect(-1.2, 0.5, 2.4, 0.02);
  // North pole on the far floe
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0.66, 0.05, 0.08, 0.5);
  ctx.fillStyle = '#d62839';
  for (let y = 0.08; y < 0.55; y += 0.12) ctx.fillRect(0.66, y, 0.08, 0.05);
  dot(ctx, 0.7, 0.03, 0.07, '#ffd34d');
  // The sleigh and its team flying over the gap
  ctx.save();
  ctx.translate(-0.2, 0.12);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#d62839';
  ctx.beginPath();
  ctx.moveTo(-0.38, -0.18);
  ctx.lineTo(-0.02, -0.08);
  ctx.quadraticCurveTo(0.04, 0.1, -0.1, 0.12);
  ctx.lineTo(-0.38, 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(-0.42, 0.18);
  ctx.lineTo(0.02, 0.18);
  ctx.quadraticCurveTo(0.1, 0.18, 0.08, 0.1);
  ctx.stroke();
  // Reins
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.7)';
  ctx.lineWidth = 0.02;
  ctx.beginPath();
  ctx.moveTo(-0.04, -0.04);
  ctx.lineTo(0.62, -0.12);
  ctx.stroke();
  for (const rx of [0.3, 0.62]) {
    ctx.fillStyle = '#8b5a33';
    ctx.beginPath();
    ctx.ellipse(rx, -0.08, 0.14, 0.06, 0, 0, TAU);
    ctx.fill();
    dot(ctx, rx + 0.15, -0.16, 0.05, '#8b5a33');
    ctx.strokeStyle = '#8b5a33';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(rx - 0.08, -0.04);
    ctx.lineTo(rx - 0.16, 0.06);
    ctx.moveTo(rx + 0.08, -0.04);
    ctx.lineTo(rx + 0.14, 0.06);
    ctx.stroke();
    ctx.strokeStyle = '#e8d2a8';
    ctx.beginPath();
    ctx.moveTo(rx + 0.14, -0.2);
    ctx.lineTo(rx + 0.1, -0.3);
    ctx.moveTo(rx + 0.12, -0.26);
    ctx.lineTo(rx + 0.04, -0.28);
    ctx.stroke();
  }
  dot(ctx, 0.83, -0.16, 0.025, '#ff3b3b');
  ctx.restore();
}

// ---- 11 O' Christmas Tee: fir needles with a string of lights and tinsel --------------------
function tree(ctx: Ctx) {
  vertical(ctx, '#2a7448', '#154a2b');
  ctx.strokeStyle = 'rgba(110, 190, 130, 0.45)';
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'round';
  for (let y = -0.95; y < 1; y += 0.16) {
    for (let x = -1; x < 1.05; x += 0.16) {
      const s = (Math.round((x + y) * 10) % 2) ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s * 0.07, y + 0.1);
      ctx.stroke();
    }
  }
  // Tinsel
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 0.09;
  ctx.setLineDash([0.04, 0.03]);
  ctx.beginPath();
  ctx.moveTo(-1.1, 0.25);
  ctx.quadraticCurveTo(0, 0.95, 1.1, 0.35);
  ctx.stroke();
  ctx.setLineDash([]);
  // A string of lights
  const wire = (t: number): [number, number] => {
    const x = -1.1 + t * 2.2;
    return [x, -0.45 + 0.42 * (1 - Math.pow(x / 1.1, 2))];
  };
  ctx.strokeStyle = '#1a2a1a';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) ctx.lineTo(...wire(i / 20));
  ctx.stroke();
  const colors = ['#ff4d5e', '#ffd34d', '#4da6ff', '#6bffb0', '#ff8ad8'];
  for (let i = 0; i < 5; i++) {
    const [x, y] = wire(0.12 + i * 0.19);
    const glow = ctx.createRadialGradient(x, y + 0.12, 0, x, y + 0.12, 0.28);
    glow.addColorStop(0, colors[i]);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = glow;
    ctx.fillRect(x - 0.3, y - 0.2, 0.6, 0.6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2f3a2f';
    ctx.fillRect(x - 0.035, y - 0.01, 0.07, 0.06);
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.ellipse(x, y + 0.13, 0.06, 0.09, 0, 0, TAU);
    ctx.fill();
  }
}

const PAINTERS: Record<number, (ctx: Ctx) => void> = {
  1: moontop,
  2: luge,
  3: gift,
  4: gingerbread,
  5: workshop,
  6: snowglobe,
  7: cocoa,
  8: holly,
  9: stocking,
  10: northpole,
  11: tree,
};

/** Paint hole `id`'s scene into the ball at (cx, cy), radius r. Returns false if it has none. */
export function paintOrnamentScene(ctx: Ctx, id: number, cx: number, cy: number, r: number): boolean {
  const paint = PAINTERS[id];
  if (!paint) return false;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r, r);
  paint(ctx);
  ctx.restore();
  return true;
}

/** Rings for a few more planets on the map (the cocoa planet has its own, from its theme). */
const RINGS: Record<number, { color: string; tilt: number }> = {
  2: { color: '#cfeeff', tilt: 0.3 }, // ice
  10: { color: '#7dffc0', tilt: -0.22 }, // aurora
};

export function mapRing(id: number): { color: string; tilt: number } | null {
  return RINGS[id] ?? null;
}

/** A little moon orbiting a planet on the map, made of something from its hole. */
export interface MapMoon {
  radius: number;
  /** The orbit's half-width and half-height (it's seen from a little above), and its tilt. */
  rx: number;
  ry: number;
  tilt: number;
  period: number;
  phase: number;
  paint: (ctx: Ctx, r: number) => void;
}

const sphere = (base: string, light: string, dark: string) => (ctx: Ctx, r: number) => {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, light);
  g.addColorStop(0.5, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
};

const MOONS: Record<number, MapMoon> = {
  // A gumdrop
  4: {
    radius: 8,
    rx: 46,
    ry: 12,
    tilt: -0.25,
    period: 9,
    phase: 0.2,
    paint: (ctx, r) => {
      ctx.fillStyle = '#ff7fae';
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.7);
      ctx.quadraticCurveTo(-r, -r, 0, -r);
      ctx.quadraticCurveTo(r, -r, r, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (const [x, y] of [
        [-0.4, 0],
        [0.3, -0.3],
        [0.1, 0.35],
      ]) {
        ctx.fillRect(x * r, y * r, 1.5, 1.5);
      }
    },
  },
  // A snowball
  6: { radius: 8, rx: 46, ry: 13, tilt: 0.2, period: 11, phase: 0.6, paint: sphere('#eef6ff', '#ffffff', '#9fb8d6') },
  // A lump of coal
  9: {
    radius: 8,
    rx: 46,
    ry: 12,
    tilt: 0.3,
    period: 8,
    phase: 0.1,
    paint: (ctx, r) => {
      ctx.fillStyle = '#26262c';
      ctx.beginPath();
      for (const [x, y] of [
        [-1, -0.2],
        [-0.4, -0.95],
        [0.5, -0.8],
        [1, 0.1],
        [0.5, 0.9],
        [-0.6, 0.8],
      ]) {
        ctx.lineTo(x * r, y * r);
      }
      ctx.closePath();
      ctx.fill();
      // Still smouldering at the edges, so it shows up against space
      ctx.strokeStyle = 'rgba(255, 120, 40, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(170, 180, 210, 0.7)';
      ctx.fillRect(-r * 0.3, -r * 0.5, r * 0.5, r * 0.25);
    },
  },
  // A little gold bauble
  11: { radius: 7, rx: 46, ry: 12, tilt: -0.3, period: 10, phase: 0.45, paint: sphere('#ffd34d', '#fff6c8', '#a87412') },
};

export function mapMoon(id: number): MapMoon | null {
  return MOONS[id] ?? null;
}

/** A moon's picture, centred, with a faint glow so it reads against the dark. */
export function moonGraphic(moon: MapMoon): ex.Canvas {
  const size = Math.ceil(moon.radius * 2 + 14);
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      const c = size / 2;
      const glow = ctx.createRadialGradient(c, c, moon.radius * 0.6, c, c, c);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);
      ctx.save();
      ctx.translate(c, c);
      moon.paint(ctx, moon.radius);
      ctx.restore();
    },
  });
}
