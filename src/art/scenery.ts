/**
 * Set dressing that gives each hole a sense of place. None of it affects play:
 *   drawFloor         flat details on the ground (clipped to it), under zones and shadows
 *   drawSurroundings  things floating in space around the course, drawn behind it
 */
import type { Decor } from '../holes/types';
import { mulberry32 } from './draw';
import { hollySurroundings } from './holly';
import { stockingSurroundings } from './stocking';
import { northpoleFloor, northpoleSurroundings } from './northpole';
import { treeSurroundings } from './tree';
import { drawLine, lineWidth } from './lettering';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Run `paint` with the origin moved to (x, y), optionally turned and scaled. */
function at(ctx: Ctx, x: number, y: number, turn: number, scale: number, paint: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  paint();
  ctx.restore();
}

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** A floating chunk of snowy rock to stand things on. (x, y) is the middle of its top. */
function islet(ctx: Ctx, x: number, y: number, w: number) {
  const g = ctx.createLinearGradient(0, y, 0, y + w * 0.42);
  g.addColorStop(0, '#7d86a8');
  g.addColorStop(1, '#2b2f4c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x - w * 0.28, y + w * 0.22);
  ctx.lineTo(x - w * 0.08, y + w * 0.4);
  ctx.lineTo(x + w * 0.14, y + w * 0.26);
  ctx.lineTo(x + w * 0.33, y + w * 0.18);
  ctx.lineTo(x + w / 2, y);
  ctx.fill();
  ctx.fillStyle = '#eef6ff';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, w * 0.1, 0, 0, TAU);
  ctx.fill();
}

/** A snow-dusted pine. (x, y) is its foot. */
function pine(ctx: Ctx, x: number, y: number, h: number) {
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(x - h * 0.05, y - h * 0.16, h * 0.1, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.22;
    const half = h * (0.18 + i * 0.07);
    const bottom = top + h * 0.4;
    ctx.fillStyle = ['#2f7d4f', '#276b43', '#1f5a38'][i];
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, bottom);
    ctx.lineTo(x - half, bottom);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half * 0.5, top + h * 0.2);
    ctx.quadraticCurveTo(x + half * 0.15, top + h * 0.12, x, top + h * 0.19);
    ctx.quadraticCurveTo(x - half * 0.2, top + h * 0.12, x - half * 0.5, top + h * 0.2);
    ctx.fill();
  }
}

// ---- 1 Up on the Moontop ---------------------------------------------------

function cottage(ctx: Ctx, x: number, y: number, w: number, wall: string, chimney: boolean) {
  const h = w * 0.42;
  ctx.fillStyle = wall;
  ctx.fillRect(x - w * 0.42, y - h, w * 0.84, h);
  ctx.fillStyle = '#6b2a22';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, y - h);
  ctx.lineTo(x - w * 0.3, y - h * 1.75);
  ctx.lineTo(x + w * 0.3, y - h * 1.75);
  ctx.lineTo(x + w * 0.55, y - h);
  ctx.fill();
  if (chimney) {
    ctx.fillStyle = '#9c3b2e';
    ctx.fillRect(x + w * 0.1, y - h * 2.2, w * 0.14, h * 0.75);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w * 0.07, y - h * 2.26, w * 0.2, h * 0.14);
    ctx.fillStyle = 'rgba(230, 235, 255, 0.25)';
    for (let i = 0; i < 3; i++) disc(ctx, x + w * 0.19 + i * 6, y - h * 2.45 - i * 11, 5 + i * 2.5, ctx.fillStyle);
  }
  // Snow on the roof, dripping a little
  ctx.fillStyle = '#f4f9ff';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y - h * 1.18);
  ctx.lineTo(x - w * 0.3, y - h * 1.78);
  ctx.lineTo(x + w * 0.3, y - h * 1.78);
  ctx.lineTo(x + w * 0.5, y - h * 1.18);
  for (let i = 0; i <= 6; i++) ctx.lineTo(x + w * (0.5 - i / 6), y - h * (i % 2 ? 1.32 : 1.16));
  ctx.fill();
  for (const wx of [-0.22, 0.2]) {
    ctx.shadowColor = '#ffd27a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x + w * wx - w * 0.08, y - h * 0.72, w * 0.16, h * 0.4);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + w * wx - w * 0.08, y - h * 0.72, w * 0.16, h * 0.4);
  }
}

function parkedSleigh(ctx: Ctx, x: number, y: number) {
  at(ctx, x, y, 0, 1, () => {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(28, 0);
    ctx.quadraticCurveTo(42, -2, 38, -14);
    ctx.moveTo(-20, 0);
    ctx.lineTo(-20, -10);
    ctx.moveTo(14, 0);
    ctx.lineTo(14, -10);
    ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(-36, -36);
    ctx.quadraticCurveTo(-30, -18, -8, -20);
    ctx.lineTo(18, -22);
    ctx.quadraticCurveTo(32, -24, 34, -32);
    ctx.quadraticCurveTo(38, -8, 18, -8);
    ctx.lineTo(-24, -8);
    ctx.quadraticCurveTo(-40, -10, -36, -36);
    ctx.fill();
    disc(ctx, -18, -30, 13, '#8a5a2e'); // sack
    ctx.fillStyle = '#2f7fd1';
    ctx.fillRect(-12, -46, 12, 12);
    ctx.fillStyle = '#3aa35a';
    ctx.fillRect(-28, -48, 10, 12);
  });
}

function moontopFloor(ctx: Ctx) {
  const rand = mulberry32(101);
  // Craters in the peppermint dust
  for (const [x, y, r] of [
    [200, 290, 34],
    [330, 560, 22],
    [430, 275, 18],
    [720, 540, 40],
    [800, 380, 20],
    [1090, 370, 26],
    [860, 160, 24],
    [690, 270, 16],
    [150, 585, 14],
  ]) {
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(150, 90, 120, 0.34)');
    g.addColorStop(0.75, 'rgba(190, 130, 155, 0.2)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    disc(ctx, x, y, r, g);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.94, 0.2, 2.4);
    ctx.stroke();
  }
  // Sleigh tracks sweeping in for a landing
  ctx.strokeStyle = 'rgba(150, 70, 100, 0.28)';
  ctx.lineWidth = 4;
  for (const d of [-11, 11]) {
    ctx.beginPath();
    ctx.moveTo(120, 470 + d);
    ctx.bezierCurveTo(330, 640 + d, 560, 560 + d, 700, 440 + d);
    ctx.bezierCurveTo(800, 350 + d, 960, 420 + d, 1180, 300 + d);
    ctx.stroke();
  }
  // Reindeer prints between them
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const x = 140 + t * 960;
    const y = 430 - Math.sin(t * 5) * 70 + (i % 2) * 22;
    at(ctx, x, y, 0.3, 0.9, () => {
      ctx.fillStyle = 'rgba(140, 60, 90, 0.36)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(2, s * 3.6, 6, 2.6, s * 0.25, 0, TAU);
        ctx.fill();
      }
    });
  }
  for (let i = 0; i < 160; i++) disc(ctx, rand() * 1280, rand() * 720, 0.6 + rand() * 1.6, 'rgba(255, 255, 255, 0.8)');
}

function moontopSurroundings(ctx: Ctx) {
  islet(ctx, 250, 176, 250);
  cottage(ctx, 180, 178, 92, '#d9b48a', true);
  cottage(ctx, 286, 180, 74, '#c98f8f', false);
  pine(ctx, 350, 180, 46);
  parkedSleigh(ctx, 182, 110);
  islet(ctx, 1040, 560, 170);
  cottage(ctx, 1030, 563, 84, '#b9c4d9', true);
  pine(ctx, 1094, 563, 58);
  pine(ctx, 972, 562, 42);
}

// ---- 2 Dashing Through the Slow --------------------------------------------

function lugeFloor(ctx: Ctx) {
  const rand = mulberry32(202);
  // Deep blue pools where the ice is thickest
  for (let i = 0; i < 16; i++) {
    const x = rand() * 1150;
    const y = rand() * 700;
    const r = 40 + rand() * 80;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(40, 130, 200, 0.22)');
    g.addColorStop(1, 'rgba(40, 130, 200, 0)');
    disc(ctx, x, y, r, g);
  }
  // Cracks
  ctx.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    let x = 150 + rand() * 1000;
    let y = 120 + rand() * 490;
    let a = rand() * TAU;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      a += (rand() - 0.5) * 1.3;
      x += Math.cos(a) * 20;
      y += Math.sin(a) * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Skate marks: loops and figure eights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  for (const [x, y, r] of [
    [330, 530, 30],
    [840, 540, 34],
    [1040, 350, 42],
    [620, 205, 28],
  ]) {
    ctx.beginPath();
    ctx.arc(x - r, y, r, 0, TAU);
    ctx.arc(x + r, y, r, Math.PI, Math.PI * 3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(150, 560);
  ctx.bezierCurveTo(500, 470, 820, 640, 1010, 520);
  ctx.bezierCurveTo(1160, 400, 1080, 240, 960, 190);
  ctx.bezierCurveTo(820, 150, 620, 260, 320, 200);
  ctx.stroke();
  // Fish frozen below
  for (const [x, y, t, color] of [
    [360, 490, 0.3, '#e08a3a'],
    [960, 430, -1.2, '#d95f5f'],
    [560, 160, 2.8, '#5a8fd0'],
    [800, 585, 0.1, '#5a8fd0'],
  ] as const) {
    ctx.globalAlpha = 0.5;
    at(ctx, x, y, t, 1, () => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, TAU);
      ctx.moveTo(-11, 0);
      ctx.lineTo(-22, -7);
      ctx.lineTo(-22, 7);
      ctx.fill();
      disc(ctx, 8, -2, 1.6, '#102040');
    });
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(140 + rand() * 1010, 120 + rand() * 490, 1 + rand() * 4, 0, TAU);
    ctx.stroke();
  }
}

function lugeSurroundings(ctx: Ctx) {
  islet(ctx, 1190, 610, 160);
  pine(ctx, 1155, 612, 70);
  pine(ctx, 1200, 616, 96);
  pine(ctx, 1238, 612, 58);
  islet(ctx, 1200, 150, 130);
  // Igloo
  const g = ctx.createLinearGradient(1160, 100, 1240, 150);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#a9c8e8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(1200, 150, 40, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 140, 190, 0.6)';
  ctx.lineWidth = 1.5;
  for (const r of [14, 27]) {
    ctx.beginPath();
    ctx.moveTo(1200 - Math.sqrt(1600 - r * r), 150 - r);
    ctx.lineTo(1200 + Math.sqrt(1600 - r * r), 150 - r);
    ctx.stroke();
  }
  ctx.fillStyle = '#26496e';
  ctx.beginPath();
  ctx.arc(1200, 150, 15, Math.PI, 0);
  ctx.fill();
  islet(ctx, 66, 250, 96);
  pine(ctx, 46, 252, 60);
  pine(ctx, 86, 252, 44);
  // Road sign, for anyone dashing
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(60, 500, 8, 74);
  islet(ctx, 64, 574, 90);
  at(ctx, 64, 492, 0, 1, () => {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f2b632';
    ctx.fillRect(-28, -28, 56, 56);
    ctx.strokeStyle = '#3a2a08';
    ctx.lineWidth = 3;
    ctx.strokeRect(-24, -24, 48, 48);
  });
  drawLine(ctx, 'SLOW', 64 - lineWidth('SLOW', 12, 2) / 2, 486, 12, { color: '#3a2a08', weight: 2 });
}

// ---- 3 Gift Warp -----------------------------------------------------------

function bow(ctx: Ctx, color: string, dark: string) {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = dark;
  ctx.fillStyle = color;
  for (const [a, l] of [
    [-0.5, 26],
    [0.5, 26],
    [Math.PI - 0.5, 26],
    [Math.PI + 0.5, 26],
    [Math.PI / 2, 20],
    [-Math.PI / 2, 20],
  ]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(l * 0.55, 0, l * 0.55, 8, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  disc(ctx, 0, 0, 7, color);
  ctx.stroke();
}

function wrappingFloor(ctx: Ctx) {
  const rand = mulberry32(303);
  // Printed pattern: little trees, stars and dots, kept quiet
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 14; col++) {
      const x = 190 + col * 72 + (row % 2) * 36;
      const y = 160 + row * 64;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#d8f0c8';
      if ((row + col) % 3 === 0) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          ctx.moveTo(x, y - 16 + i * 8);
          ctx.lineTo(x + 5 + i * 3, y - 5 + i * 8);
          ctx.lineTo(x - 5 - i * 3, y - 5 + i * 8);
        }
        ctx.fill();
      } else if ((row + col) % 3 === 1) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 4 : 10;
          ctx.lineTo(x + Math.cos(i * 0.628 - 1.57) * r, y + Math.sin(i * 0.628 - 1.57) * r);
        }
        ctx.fill();
      } else {
        disc(ctx, x, y, 4, '#d8f0c8');
      }
    }
  }
  ctx.globalAlpha = 1;
  // Fold creases
  for (const x of [400, 640, 880]) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fillRect(x, 130, 2, 500);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(x + 2, 130, 2, 500);
  }
  // Curls of ribbon
  ctx.lineCap = 'round';
  for (const [x, y, color] of [
    [230, 190, '#e0464f'],
    [380, 560, '#ffd34d'],
    [1075, 290, '#e0464f'],
    [880, 590, '#ffd34d'],
    [430, 200, '#ffd34d'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) ctx.lineTo(x + i * 2 + Math.cos(i * 0.55) * 9, y + Math.sin(i * 0.55) * 11);
    ctx.stroke();
  }
  at(ctx, 235, 560, 0.4, 1, () => bow(ctx, '#e0464f', '#8a1222'));
  ctx.globalAlpha = 0.75; // tools lie flat, so keep them softer than the real obstacles
  // Scissors
  at(ctx, 340, 250, -0.6, 1, () => {
    ctx.fillStyle = '#c9d2de';
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.rotate(s * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(58, 0);
      ctx.lineTo(0, 4);
      ctx.fill();
      ctx.strokeStyle = '#d63a30';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(-22, s * 2, 15, 10, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    disc(ctx, 0, 0, 4, '#5a6472');
  });
  // Roll of tape
  at(ctx, 330, 500, 0, 1, () => {
    ctx.strokeStyle = 'rgba(240, 235, 215, 0.85)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 235, 215, 0.4)';
    ctx.fillRect(14, 16, 60, 13);
  });
  ctx.globalAlpha = 1;
  // Name tag
  at(ctx, 270, 290, 0.25, 1, () => {
    ctx.fillStyle = '#e2bf8a';
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(-26, -17);
    ctx.lineTo(44, -17);
    ctx.lineTo(44, 17);
    ctx.lineTo(-26, 17);
    ctx.fill();
    disc(ctx, -28, 0, 3.5, '#24683f');
    drawLine(ctx, 'TO ELF', -17, -5, 9.5, { color: '#7a2a1a', weight: 1.6 });
  });
  for (let i = 0; i < 40; i++) {
    at(ctx, 180 + rand() * 920, 150 + rand() * 460, rand() * TAU, 1, () => {
      ctx.fillStyle = ['#e0464f', '#ffd34d', '#f4f4f4'][i % 3];
      ctx.fillRect(-4, -2.5, 8, 5);
    });
  }
}

function parcel(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, ribbon: string, turn: number) {
  at(ctx, x, y, turn, 1, () => {
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(-w / 2, h / 2 - h * 0.22, w, h * 0.22);
    ctx.fillStyle = ribbon;
    ctx.fillRect(-w * 0.09, -h / 2, w * 0.18, h);
    ctx.fillRect(-w / 2, -h * 0.16, w, h * 0.16);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * w * 0.17, -h * 0.6, w * 0.18, h * 0.12, s * -0.4, 0, TAU);
      ctx.fill();
    }
  });
}

function wrappingSurroundings(ctx: Ctx) {
  // Presents adrift, as if the warp had pulled them off the pile
  parcel(ctx, 76, 190, 62, 56, '#c2334d', '#ffd34d', -0.3);
  parcel(ctx, 60, 420, 50, 62, '#2f7fd1', '#f4f4f4', 0.25);
  parcel(ctx, 96, 590, 70, 50, '#7a4fb5', '#ffd34d', -0.12);
  parcel(ctx, 1210, 170, 56, 64, '#2c8a49', '#e0464f', 0.35);
  parcel(ctx, 1196, 400, 72, 54, '#e08a2a', '#f4f4f4', -0.2);
  parcel(ctx, 1222, 580, 52, 52, '#c2334d', '#ffd34d', 0.5);
}

// ---- 4 The Puttcracker Sweet -----------------------------------------------

function gingerbreadFloor(ctx: Ctx) {
  const rand = mulberry32(404);
  // Icing border, piped in scallops
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.9)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const y of [152, 588]) {
    for (let x = 148; x < 1136; x += 28) {
      ctx.beginPath();
      ctx.arc(x + 14, y, 14, y < 300 ? 0 : Math.PI, y < 300 ? Math.PI : TAU);
      ctx.stroke();
    }
  }
  // A peppermint rug, faint so nobody takes it for a bumper, in the first hall and the last
  for (const [cx, cy, r] of [
    [280, 260, 78],
    [830, 250, 66],
  ]) {
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(214, 40, 57, 0.2)' : 'rgba(255, 246, 240, 0.16)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, (i / 16) * TAU, ((i + 1) / 16) * TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  // Icing snowflakes
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
  ctx.lineWidth = 3;
  for (const [x, y, r] of [
    [330, 480, 34],
    [590, 400, 40],
    [640, 190, 26],
    [1040, 450, 36],
    [800, 560, 24],
    [180, 560, 24],
  ]) {
    for (let i = 0; i < 6; i++) {
      at(ctx, x, y, (i / 6) * TAU, 1, () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(r * 0.8, -r * 0.24);
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(r * 0.8, r * 0.24);
        ctx.stroke();
      });
    }
  }
  // Scattered sugar plums and sprinkles
  for (let i = 0; i < 26; i++) {
    const x = 150 + rand() * 980;
    const y = 180 + rand() * 390;
    const r = 4 + rand() * 4;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, '#e9b7f2');
    g.addColorStop(1, '#8a3f9c');
    ctx.globalAlpha = 0.7;
    disc(ctx, x, y, r, g);
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 3;
  for (let i = 0; i < 130; i++) {
    ctx.strokeStyle = ['#ff5c8a', '#4cd964', '#ffcc00', '#5ac8fa', '#ffffff'][i % 5];
    const x = 140 + rand() * 1000;
    const y = 140 + rand() * 470;
    const a = rand() * TAU;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.stroke();
  }
}

/** A nutcracker soldier on guard. (x, y) is between his boots. */
function nutcracker(ctx: Ctx, x: number, y: number, coat: string) {
  at(ctx, x, y, 0, 1, () => {
    ctx.fillStyle = '#4a2c18';
    ctx.fillRect(-34, 0, 68, 12); // stand
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(-20, -26, 15, 26); // boots
    ctx.fillRect(5, -26, 15, 26);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(-19, -62, 13, 38); // trousers
    ctx.fillRect(6, -62, 13, 38);
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.roundRect(-25, -124, 50, 68, 8);
    ctx.fill();
    ctx.fillRect(-38, -120, 13, 50); // arms
    ctx.fillRect(25, -120, 13, 50);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(-25, -66, 50, 7);
    for (const s of [-1, 1]) {
      ctx.fillRect(s * 31 - 10, -124, 20, 7); // epaulettes
      for (let i = 0; i < 3; i++) disc(ctx, s * 9, -112 + i * 15, 3, '#ffd34d');
      disc(ctx, s * 31.5, -66, 6.5, '#f0c9a0');
    }
    ctx.fillStyle = '#f0c9a0';
    ctx.beginPath();
    ctx.roundRect(-20, -166, 40, 44, 8);
    ctx.fill();
    disc(ctx, -9, -150, 3.4, '#20222c');
    disc(ctx, 9, -150, 3.4, '#20222c');
    disc(ctx, 0, -143, 4, '#e08a6a');
    ctx.fillStyle = '#ffffff'; // moustache, teeth, beard
    ctx.beginPath();
    ctx.ellipse(-8, -137, 9, 3.6, 0.2, 0, TAU);
    ctx.ellipse(8, -137, 9, 3.6, -0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7a1a1a';
    ctx.fillRect(-9, -133, 18, 9);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) ctx.fillRect(-8 + i * 4.2, -133, 3.4, 5);
    ctx.beginPath();
    ctx.moveTo(-14, -124);
    ctx.lineTo(14, -124);
    ctx.lineTo(0, -104);
    ctx.fill();
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath();
    ctx.roundRect(-23, -212, 46, 48, 9);
    ctx.fill(); // hat
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(-24, -172, 48, 8);
    disc(ctx, 0, -190, 8, '#d62839');
    disc(ctx, 0, -190, 4, '#ffd34d');
  });
}

function gingerbreadSurroundings(ctx: Ctx) {
  nutcracker(ctx, 62, 470, '#c2334d');
  nutcracker(ctx, 1218, 470, '#2670bf');
  // Candy canes in the corners
  for (const [x, y, flip] of [
    [84, 168, 1],
    [1196, 168, -1],
  ]) {
    at(ctx, x, y, 0, 1, () => {
      ctx.scale(flip, 1);
      ctx.lineCap = 'round';
      for (const [color, dash] of [
        ['#ffffff', []],
        ['#d62839', [10, 10]],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 13;
        ctx.lineCap = dash.length ? 'butt' : 'round';
        ctx.setLineDash([...dash]);
        ctx.beginPath();
        ctx.moveTo(0, 60);
        ctx.lineTo(0, -40);
        ctx.arc(-20, -40, 20, 0, Math.PI, true);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    });
  }
}

// ---- 12 Twinkle Twinkle Little Par -----------------------------------------

function treetopFloor(ctx: Ctx) {
  const [cx, cy] = [640, 392];
  // Facets: each point of the star is folded like a paper tree topper
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const b = a + Math.PI / 5;
    const [ra, rb] = i % 2 ? [156, 292] : [292, 156];
    ctx.fillStyle = i % 2 ? 'rgba(255, 246, 200, 0.3)' : 'rgba(120, 70, 0, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * ra, cy + Math.sin(a) * ra);
    ctx.lineTo(cx + Math.cos(b) * rb, cy + Math.sin(b) * rb);
    ctx.fill();
  }
  // Engraved rings and glitter
  ctx.strokeStyle = 'rgba(255, 250, 220, 0.6)';
  ctx.lineWidth = 2;
  for (const r of [34, 72, 128]) {
    ctx.setLineDash(r === 72 ? [3, 9] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const rand = mulberry32(1212);
  for (let i = 0; i < 240; i++) {
    disc(ctx, 340 + rand() * 600, 90 + rand() * 600, 0.6 + rand() * 1.8, rand() < 0.5 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 235, 150, 0.9)');
  }
}

function treetopSurroundings(ctx: Ctx) {
  // The top of the tree, dark and hung with lights, below the star
  for (let i = 0; i < 3; i++) {
    const top = 540 + i * 52;
    const half = 130 + i * 130;
    ctx.fillStyle = ['#1d5a38', '#184e30', '#123f27'][i];
    ctx.beginPath();
    ctx.moveTo(640, top - 60);
    ctx.lineTo(640 + half, top + 90);
    ctx.lineTo(640 - half, top + 90);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x = 250 + t * 780;
    const y = 618 + Math.sin(t * Math.PI) * 28;
    ctx.shadowBlur = 14;
    ctx.shadowColor = ['#ff5c6c', '#6bffb0', '#ffd96b', '#6bc5ff'][i % 4];
    disc(ctx, x, y, 5, ctx.shadowColor);
  }
  ctx.shadowBlur = 0;
  // "Like a diamond in the sky"
  for (const [x, y, r] of [
    [150, 260, 30],
    [238, 440, 18],
    [1120, 250, 34],
    [1050, 420, 18],
    [330, 170, 15],
    [970, 160, 16],
  ]) {
    at(ctx, x, y, 0, r / 20, () => {
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#9fdcff';
      ctx.fillStyle = '#c9ecff';
      ctx.beginPath();
      ctx.moveTo(-20, -6);
      ctx.lineTo(-11, -18);
      ctx.lineTo(11, -18);
      ctx.lineTo(20, -6);
      ctx.lineTo(0, 20);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#4b9ad0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, -6);
      ctx.lineTo(20, -6);
      ctx.moveTo(-7, -6);
      ctx.lineTo(0, 20);
      ctx.lineTo(7, -6);
      ctx.moveTo(-11, -18);
      ctx.lineTo(-7, -6);
      ctx.lineTo(0, -18);
      ctx.lineTo(7, -6);
      ctx.lineTo(11, -18);
      ctx.stroke();
    });
  }
}

// ---------------------------------------------------------------------------

const FLOORS: Partial<Record<Decor, (ctx: Ctx) => void>> = {
  moontop: moontopFloor,
  luge: lugeFloor,
  wrapping: wrappingFloor,
  gingerbread: gingerbreadFloor,
  treetop: treetopFloor,
  northpole: northpoleFloor,
};

const SURROUNDINGS: Partial<Record<Decor, (ctx: Ctx) => void>> = {
  moontop: moontopSurroundings,
  luge: lugeSurroundings,
  wrapping: wrappingSurroundings,
  gingerbread: gingerbreadSurroundings,
  treetop: treetopSurroundings,
  holly: hollySurroundings,
  stocking: stockingSurroundings,
  northpole: northpoleSurroundings,
  tree: treeSurroundings,
};

function paint(list: Partial<Record<Decor, (ctx: Ctx) => void>>, ctx: Ctx, decor?: Decor) {
  const draw = decor && list[decor];
  if (!draw) return;
  ctx.save();
  draw(ctx);
  ctx.restore();
}

export const drawFloor = (ctx: Ctx, decor?: Decor) => paint(FLOORS, ctx, decor);
export const drawSurroundings = (ctx: Ctx, decor?: Decor) => paint(SURROUNDINGS, ctx, decor);
