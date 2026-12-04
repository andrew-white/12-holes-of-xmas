import * as ex from 'excalibur';
import { drawLine, lineWidth } from './lettering';

/**
 * The title screen, painted like the art on an old cartridge box: a dramatic, saturated
 * illustration that's bigger than the game itself. An elf finishes a mighty swing on a snowy
 * Christmas planet while the ornament streaks off into space, a bauble-planet hangs in the sky and
 * a candy-striped rocket blasts by.
 */

const W = 1280;
const H = 720;
const INKLINE = '#1a0b25';

/** Where the elf stands (the middle of their feet), in screen pixels. */
export const ELF_FEET = { x: 360, y: 648 };
/** Where the ornament is, streaking away from the swing. */
export const BALL_POS = { x: 838, y: 300 };

/** The surface of the Christmas planet in the foreground: a huge circle whose top is the horizon. */
const GROUND = { x: 640, y: 2350, r: 1800 };
const horizonY = (x: number) => GROUND.y - Math.sqrt(GROUND.r ** 2 - (x - GROUND.x) ** 2);

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, sy = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

/** Fill and outline the current path in the box-art style: bold dark ink round every shape. */
function inked(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, width = 4) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A left-to-right gradient: shadowed on the left, lit from the right. */
function sideLit(ctx: CanvasRenderingContext2D, x0: number, x1: number, dark: string, mid: string, light: string) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, light);
  return g;
}

function fourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.18;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  glow(ctx, x, y, r * 0.9, 'rgba(255,255,255,0.35)');
}

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------

function paintSky(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#070522');
  sky.addColorStop(0.45, '#1a0f4a');
  sky.addColorStop(0.75, '#3b1660');
  sky.addColorStop(1, '#5a1d62');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // A sweeping nebula, painted in soft washes
  const rand = rng(1225);
  const band = (t: number) => ({ x: -100 + t * 1500, y: 520 - t * 420 + Math.sin(t * 5) * 40 });
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const p = band(t);
    glow(ctx, p.x + (rand() - 0.5) * 120, p.y + (rand() - 0.5) * 80, 120 + rand() * 110, i % 3 === 0 ? 'rgba(255, 80, 160, 0.16)' : 'rgba(40, 190, 200, 0.13)', 0.7);
  }
  glow(ctx, 980, 140, 260, 'rgba(120, 70, 255, 0.22)');
  glow(ctx, 640, 540, 520, 'rgba(255, 110, 120, 0.18)', 0.45);

  // Stars
  for (let i = 0; i < 260; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.85;
    const s = rand() ** 3 * 1.8 + 0.4;
    ctx.fillStyle = `rgba(255, ${235 + rand() * 20}, ${215 + rand() * 40}, ${0.35 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, r] of [
    [560, 250, 11],
    [1010, 470, 9],
    [700, 420, 7],
    [90, 470, 8],
    [1200, 380, 10],
    [460, 60, 8],
  ] as const) {
    fourPointStar(ctx, x, y, r, '#fff6dc');
  }
}

// ---------------------------------------------------------------------------
// The bauble planet hanging in the sky, and a little moon
// ---------------------------------------------------------------------------

function paintBaublePlanet(ctx: CanvasRenderingContext2D) {
  const cx = 150;
  const cy = 210;
  const r = 150;
  const tilt = -0.32;
  glow(ctx, cx, cy, r * 1.7, 'rgba(255, 90, 110, 0.25)');

  const ring = (front: boolean) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.beginPath();
    if (front) ctx.rect(-r * 2.2, 0, r * 4.4, r * 2);
    else ctx.rect(-r * 2.2, -r * 2, r * 4.4, r * 2);
    ctx.clip();
    for (const [rx, w, c] of [
      [r * 1.95, 16, 'rgba(160, 230, 255, 0.55)'],
      [r * 1.7, 10, 'rgba(220, 245, 255, 0.75)'],
      [r * 1.5, 6, 'rgba(255, 220, 150, 0.6)'],
    ] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, rx * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  ring(false);

  // The cap and loop on top, like a hanging ornament
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt * 0.6);
  ctx.beginPath();
  ctx.ellipse(0, -r - 34, 18, 22, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#e8b64a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-34, -r - 18, 68, 30, 6);
  inked(ctx, sideLit(ctx, -34, 34, '#8a5a14', '#e3b448', '#fff0b0'), 3);
  ctx.strokeStyle = 'rgba(90, 50, 10, 0.6)';
  ctx.lineWidth = 2;
  for (let x = -24; x <= 24; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, -r - 14);
    ctx.lineTo(x, -r + 8);
    ctx.stroke();
  }
  ctx.restore();

  // The planet
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const body = ctx.createRadialGradient(cx + r * 0.4, cy - r * 0.35, r * 0.1, cx, cy, r);
  body.addColorStop(0, '#ff6b74');
  body.addColorStop(0.5, '#d42a40');
  body.addColorStop(1, '#6e0c22');
  inked(ctx, body, 5);
  ctx.clip();
  // Gold bands and white snowflake dots, curved round the sphere
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  for (const [y, w] of [
    [-55, 10],
    [0, 26],
    [55, 10],
  ] as const) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, y, r * 1.02, r * 0.22, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 250, 240, 0.9)';
  for (let i = -5; i <= 5; i++) {
    for (const y of [-28, 28]) {
      const x = i * 26;
      if (Math.abs(x) > r * 0.92) continue;
      const k = Math.sqrt(1 - (x / r) ** 2);
      ctx.beginPath();
      ctx.arc(x, y + k * 30 * Math.sign(y) * 0.2 + k * 14, 4.5 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Night side, a hard terminator for drama
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();
  const night = ctx.createRadialGradient(cx + r * 0.7, cy - r * 0.4, r * 0.6, cx + r * 0.5, cy - r * 0.3, r * 1.9);
  night.addColorStop(0, 'rgba(20, 5, 40, 0)');
  night.addColorStop(0.45, 'rgba(20, 5, 40, 0.15)');
  night.addColorStop(0.7, 'rgba(20, 5, 40, 0.65)');
  night.addColorStop(1, 'rgba(20, 5, 40, 0.85)');
  ctx.fillStyle = night;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // A window-shaped shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.42, cy - r * 0.5, r * 0.16, r * 0.08, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ring(true);

  // A little moon
  const mx = 1180;
  const my = 92;
  const mr = 26;
  glow(ctx, mx, my, mr * 2.4, 'rgba(200, 180, 255, 0.25)');
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  const moon = ctx.createRadialGradient(mx + 8, my - 8, 2, mx, my, mr);
  moon.addColorStop(0, '#f4eefe');
  moon.addColorStop(1, '#8d7fc0');
  inked(ctx, moon, 3);
  ctx.fillStyle = 'rgba(90, 70, 150, 0.45)';
  for (const [x, y, rr] of [
    [-8, 6, 6],
    [9, -4, 4],
    [4, 13, 3],
  ] as const) {
    ctx.beginPath();
    ctx.arc(mx + x, my + y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// The foreground planet
// ---------------------------------------------------------------------------

function pine(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  ctx.save();
  ctx.translate(x, y);
  const w = h * 0.42;
  ctx.fillStyle = '#4a2a20';
  ctx.fillRect(-h * 0.04, -h * 0.12, h * 0.08, h * 0.14);
  for (let i = 0; i < 3; i++) {
    const top = -h + i * h * 0.26;
    const bot = -h * 0.1 - (2 - i) * h * 0.12;
    const hw = w * (0.55 + i * 0.25);
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(hw, bot);
    ctx.lineTo(-hw, bot);
    ctx.closePath();
    inked(ctx, sideLit(ctx, -hw, hw, '#0f3d2c', '#1d6b45', '#3fa269'), 2.5);
    // Snow on the boughs
    ctx.fillStyle = '#f2f7ff';
    ctx.beginPath();
    ctx.moveTo(0, top + 2);
    ctx.lineTo(hw * 0.35, top + (bot - top) * 0.35);
    ctx.quadraticCurveTo(0, top + (bot - top) * 0.45, -hw * 0.35, top + (bot - top) * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function gift(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, box: string, ribbon: string) {
  ctx.save();
  ctx.translate(x, y);
  const top = w * 0.22;
  // Front
  ctx.beginPath();
  ctx.rect(-w / 2, -h, w, h);
  inked(ctx, sideLit(ctx, -w / 2, w / 2, box, box, '#ffffff22'), 3);
  ctx.fillStyle = box;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(-w / 2 + 2, -h + 2, w - 4, h - 4);
  ctx.globalAlpha = 1;
  // Lid
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h);
  ctx.lineTo(-w / 2 + top, -h - top * 0.6);
  ctx.lineTo(w / 2 + top, -h - top * 0.6);
  ctx.lineTo(w / 2, -h);
  ctx.closePath();
  inked(ctx, '#ffffff55', 3);
  // Side
  ctx.beginPath();
  ctx.moveTo(w / 2, -h);
  ctx.lineTo(w / 2 + top, -h - top * 0.6);
  ctx.lineTo(w / 2 + top, -top * 0.6);
  ctx.lineTo(w / 2, 0);
  ctx.closePath();
  inked(ctx, 'rgba(0,0,0,0.35)', 3);
  // Ribbon
  ctx.fillStyle = ribbon;
  ctx.fillRect(-5, -h, 10, h);
  ctx.beginPath();
  ctx.moveTo(-5 + top * 0.5, -h - top * 0.3);
  ctx.lineTo(w / 2 + top * 0.5, -h - top * 0.3);
  ctx.strokeStyle = ribbon;
  ctx.lineWidth = 6;
  ctx.stroke();
  // Bow
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(top * 0.5 + s * 12, -h - top * 0.3 - 8, 13, 8, s * 0.5, 0, Math.PI * 2);
    inked(ctx, ribbon, 2.5);
  }
  ctx.restore();
}

function paintGround(ctx: CanvasRenderingContext2D) {
  // The warm glow of a sun rising behind the planet's rim
  glow(ctx, 900, horizonY(900) + 10, 520, 'rgba(255, 150, 110, 0.45)', 0.28);
  glow(ctx, 900, horizonY(900), 180, 'rgba(255, 230, 190, 0.55)', 0.22);

  // The surface
  ctx.save();
  ctx.beginPath();
  ctx.arc(GROUND.x, GROUND.y, GROUND.r, 0, Math.PI * 2);
  const snow = ctx.createLinearGradient(0, horizonY(640), 0, H);
  snow.addColorStop(0, '#fdfbff');
  snow.addColorStop(0.25, '#d4e2fa');
  snow.addColorStop(1, '#7083c4');
  ctx.fillStyle = snow;
  ctx.fill();
  ctx.clip();
  // Sunlight grazing the snow from the right, shadow on the left
  const side = ctx.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(40, 30, 110, 0.4)');
  side.addColorStop(0.5, 'rgba(40, 30, 110, 0)');
  side.addColorStop(1, 'rgba(255, 190, 150, 0.25)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, W, H);
  // Rolling drifts and craters
  const rand = rng(77);
  for (let i = 0; i < 18; i++) {
    const x = rand() * W;
    const y = horizonY(x) + 20 + rand() ** 1.5 * 150;
    const rx = 30 + rand() * 70;
    ctx.fillStyle = 'rgba(80, 90, 170, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.1, y + rx * 0.05, rx * 0.8, rx * 0.1, 0, 0, Math.PI);
    ctx.fill();
  }
  // The putting green the elf is standing on
  const gx = 470;
  const gy = 662;
  ctx.beginPath();
  ctx.ellipse(gx, gy, 330, 56, -0.02, 0, Math.PI * 2);
  ctx.fillStyle = '#1c6b42';
  ctx.fill();
  ctx.clip();
  for (let i = -8; i <= 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9a5c' : '#278a50';
    ctx.beginPath();
    ctx.moveTo(gx + i * 44, gy - 70);
    ctx.lineTo(gx + i * 44 + 44, gy - 70);
    ctx.lineTo(gx + i * 60 + 60, gy + 70);
    ctx.lineTo(gx + i * 60, gy + 70);
    ctx.closePath();
    ctx.fill();
  }
  const edge = ctx.createRadialGradient(gx, gy - 20, 60, gx, gy, 340);
  edge.addColorStop(0.6, 'rgba(10, 40, 30, 0)');
  edge.addColorStop(1, 'rgba(10, 40, 30, 0.55)');
  ctx.fillStyle = edge;
  ctx.fillRect(gx - 340, gy - 70, 680, 140);
  ctx.restore();
  // A snowy lip round the green
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(gx, gy, 332, 57, -0.02, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  // An icy rim along the horizon
  ctx.save();
  ctx.beginPath();
  ctx.arc(GROUND.x, GROUND.y, GROUND.r, Math.PI * 1.25, Math.PI * 1.75);
  ctx.strokeStyle = 'rgba(190, 240, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(140, 220, 255, 1)';
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.restore();

  // Trees on the horizon, gifts in the snow
  pine(ctx, 140, horizonY(140) + 18, 86);
  pine(ctx, 205, horizonY(205) + 26, 60);
  pine(ctx, 1000, horizonY(1000) + 14, 70);
  pine(ctx, 1240, horizonY(1240) + 30, 96);
  gift(ctx, 84, 700, 70, 56, '#c81e3a', '#ffd23f');
  gift(ctx, 150, 712, 56, 40, '#2a8bd8', '#fff2f2');
  gift(ctx, 108, 650, 46, 36, '#ffd23f', '#d62839');
}

/** The cup on the far side of the green, with a candy-cane flagstick. */
function paintFlag(ctx: CanvasRenderingContext2D) {
  const x = 1105;
  const y = horizonY(x) + 18;
  ctx.fillStyle = '#2c2050';
  ctx.beginPath();
  ctx.ellipse(x, y, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const h = 96;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#d62839';
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Pennant, waving
  ctx.beginPath();
  ctx.moveTo(x + 2, y - h);
  ctx.quadraticCurveTo(x + 30, y - h - 8, x + 58, y - h + 4);
  ctx.quadraticCurveTo(x + 36, y - h + 14, x + 54, y - h + 30);
  ctx.quadraticCurveTo(x + 28, y - h + 22, x + 2, y - h + 34);
  ctx.closePath();
  inked(ctx, sideLit(ctx, x, x + 58, '#9c1328', '#d62839', '#ff6a6a'), 3);
  fourPointStar(ctx, x + 26, y - h + 14, 8, '#ffd96b');
}

// ---------------------------------------------------------------------------
// The elf, mid follow-through
// ---------------------------------------------------------------------------

/** A tapered limb from a to b to c, as a thick stroked polyline in the given colors. */
function limb(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, fill: string | CanvasGradient, stripe?: string) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
  };
  path();
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = width + 8;
  ctx.stroke();
  path();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  if (stripe) {
    path();
    ctx.strokeStyle = stripe;
    ctx.lineCap = 'butt';
    ctx.setLineDash([width * 0.45, width * 0.45]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
  }
}

function curlyShoe(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-16, -20, 4, -20);
  ctx.quadraticCurveTo(30, -18, 46, -14);
  ctx.bezierCurveTo(60, -12, 66, -26, 58, -34);
  ctx.bezierCurveTo(52, -40, 44, -32, 50, -28);
  ctx.bezierCurveTo(60, -22, 58, -2, 40, 0);
  ctx.closePath();
  inked(ctx, sideLit(ctx, -14, 60, '#4a0d1c', '#a31a30', '#e0505c'), 4);
  // Bell on the curl
  ctx.beginPath();
  ctx.arc(50, -36, 6, 0, Math.PI * 2);
  inked(ctx, '#f2c14e', 2.5);
  ctx.restore();
}

function paintElf(ctx: CanvasRenderingContext2D) {
  const { x: ox, y: oy } = ELF_FEET;
  ctx.save();
  ctx.translate(ox, oy);

  // Shadow on the green
  ctx.fillStyle = 'rgba(10, 30, 20, 0.45)';
  ctx.beginPath();
  ctx.ellipse(10, 4, 100, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // The swoosh of the swing, sweeping up behind the elf and fading out toward where it began
  ctx.save();
  ctx.lineCap = 'butt';
  const from = Math.PI * 0.3;
  const to = Math.PI * 1.22;
  const span = (to - from) / (Math.PI * 2);
  for (const [r, w, a] of [
    [186, 30, 0.16],
    [172, 14, 0.28],
    [162, 4, 0.6],
  ] as const) {
    // Fade in and out along the arc, thickest mid-swing
    const g = ctx.createConicGradient(from, 10, -170);
    for (let i = 0; i <= 10; i++) g.addColorStop((i / 10) * span, `rgba(255, 245, 220, ${a * Math.sin((i / 10) * Math.PI) ** 1.5})`);
    g.addColorStop(Math.min(1, span + 0.001), 'rgba(255, 245, 220, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(10, -170, r, from, to);
    ctx.stroke();
  }
  ctx.restore();

  const stocking = sideLit(ctx, -60, 60, '#8a1222', '#e83a4a', '#ff8a8a');
  // Back leg: knee tucked in toward the front one, up on the toe
  limb(ctx, [
    [-6, -128],
    [12, -78],
    [-22, -40],
  ], 24, stocking, '#fff4f0');
  // Heel up, standing on the toe (the shoe tips forward from the ankle down to the ground)
  curlyShoe(ctx, -35, -29, 0.87, 0.95);
  // Front leg, planted
  limb(ctx, [
    [30, -128],
    [46, -70],
    [50, -20],
  ], 26, stocking, '#fff4f0');
  curlyShoe(ctx, 44, 0, 0, 1.05);

  // The club, wrapped round behind the neck: a candy cane with its hook as the head
  ctx.save();
  ctx.lineCap = 'round';
  const grip: [number, number] = [96, -318];
  const end: [number, number] = [-112, -226];
  const shaft = () => {
    ctx.beginPath();
    ctx.moveTo(...grip);
    ctx.lineTo(...end);
    ctx.arc(end[0] - 4, end[1] + 22, 22, -Math.PI / 2 - 0.2, Math.PI * 0.75, true);
  };
  shaft();
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = 17;
  ctx.stroke();
  shaft();
  ctx.strokeStyle = '#fffaf5';
  ctx.lineWidth = 10;
  ctx.stroke();
  shaft();
  ctx.strokeStyle = '#e02a3c';
  ctx.lineCap = 'butt';
  ctx.setLineDash([7, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Tunic: zigzag hem, flaring as the body turns
  ctx.beginPath();
  ctx.moveTo(-14, -232);
  ctx.quadraticCurveTo(-40, -180, -54, -124);
  const hem: [number, number][] = [
    [-54, -124],
    [-40, -106],
    [-26, -122],
    [-10, -100],
    [6, -120],
    [22, -98],
    [38, -118],
    [56, -100],
    [70, -122],
  ];
  for (const p of hem) ctx.lineTo(...p);
  ctx.quadraticCurveTo(68, -180, 54, -232);
  ctx.closePath();
  inked(ctx, sideLit(ctx, -54, 70, '#0e4a2a', '#23894c', '#5fd08a'), 4.5);
  // Gold trim along the hem
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  hem.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 6) : ctx.moveTo(x, y - 6)));
  ctx.stroke();
  // Belt and buckle
  ctx.beginPath();
  ctx.moveTo(-40, -168);
  ctx.quadraticCurveTo(10, -156, 62, -170);
  ctx.lineTo(64, -152);
  ctx.quadraticCurveTo(10, -138, -44, -150);
  ctx.closePath();
  inked(ctx, '#2a1a14', 3);
  ctx.beginPath();
  ctx.roundRect(14, -166, 22, 18, 3);
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Back arm, crossing the chest up to the hands
  const sleeve = sideLit(ctx, -20, 100, '#0e4a2a', '#23894c', '#5fd08a');
  limb(ctx, [
    [-8, -218],
    [36, -236],
    [86, -304],
  ], 24, sleeve);

  // Head
  const hx = 26;
  const hy = -268;
  const skinLit = (x0: number, x1: number) => sideLit(ctx, x0, x1, '#c97a5c', '#f6b28e', '#ffd8bf');
  // Auburn hair peeking out at the back
  ctx.beginPath();
  ctx.moveTo(hx - 30, hy - 24);
  ctx.quadraticCurveTo(hx - 56, hy - 4, hx - 40, hy + 22);
  ctx.quadraticCurveTo(hx - 34, hy + 6, hx - 22, hy + 2);
  ctx.closePath();
  inked(ctx, '#b4541f', 3);
  // A long pointed ear, swept back
  ctx.beginPath();
  ctx.moveTo(hx - 30, hy - 8);
  ctx.quadraticCurveTo(hx - 62, hy - 22, hx - 86, hy - 44);
  ctx.quadraticCurveTo(hx - 66, hy + 4, hx - 28, hy + 16);
  ctx.closePath();
  inked(ctx, skinLit(hx - 86, hx - 28), 3.5);
  ctx.strokeStyle = 'rgba(190, 90, 80, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - 36, hy + 4);
  ctx.quadraticCurveTo(hx - 58, hy - 8, hx - 72, hy - 30);
  ctx.stroke();
  // Face
  ctx.beginPath();
  ctx.ellipse(hx, hy, 40, 42, 0.15, 0, Math.PI * 2);
  const skin = ctx.createRadialGradient(hx + 18, hy - 10, 4, hx, hy, 46);
  skin.addColorStop(0, '#ffe0c8');
  skin.addColorStop(0.6, '#f6b28e');
  skin.addColorStop(1, '#c97a5c');
  inked(ctx, skin, 4);
  // Rosy cheek, a button nose, a big grin, and an eye following the shot
  glow(ctx, hx + 18, hy + 12, 15, 'rgba(255, 80, 90, 0.5)');
  ctx.beginPath();
  ctx.ellipse(hx + 41, hy + 2, 7.5, 6.5, 0, 0, Math.PI * 2);
  inked(ctx, skinLit(hx + 33, hx + 49), 3);
  glow(ctx, hx + 43, hy + 1, 5, 'rgba(255, 110, 110, 0.7)');
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy + 18);
  ctx.quadraticCurveTo(hx + 22, hy + 38, hx + 38, hy + 16);
  ctx.quadraticCurveTo(hx + 22, hy + 25, hx + 4, hy + 18);
  inked(ctx, '#7a1a22', 3);
  ctx.beginPath();
  ctx.ellipse(hx + 25, hy - 10, 6, 8, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hx + 28, hy - 13, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = INKLINE;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 14, hy - 24);
  ctx.quadraticCurveTo(hx + 25, hy - 31, hx + 36, hy - 24);
  ctx.strokeStyle = '#7a3a1a';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // A floppy hat, its tip streaming back from the swing, with a bell on the end
  const tip = { x: hx - 150, y: hy - 64 };
  ctx.beginPath();
  ctx.moveTo(hx - 42, hy - 16);
  ctx.bezierCurveTo(hx - 62, hy - 52, hx - 100, hy - 62, tip.x, tip.y);
  ctx.bezierCurveTo(hx - 104, hy - 96, hx - 30, hy - 118, hx + 6, hy - 92);
  ctx.quadraticCurveTo(hx + 30, hy - 72, hx + 42, hy - 32);
  ctx.closePath();
  inked(ctx, sideLit(ctx, tip.x, hx + 42, '#6e0c22', '#c81e3a', '#ff6a78'), 4);
  // A fold where it flops over
  ctx.strokeStyle = 'rgba(70, 5, 20, 0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - 70, hy - 78);
  ctx.quadraticCurveTo(hx - 40, hy - 70, hx - 14, hy - 86);
  ctx.stroke();
  // Fur brim
  ctx.beginPath();
  ctx.moveTo(hx - 46, hy - 10);
  ctx.quadraticCurveTo(hx, hy - 36, hx + 46, hy - 22);
  ctx.lineTo(hx + 44, hy - 40);
  ctx.quadraticCurveTo(hx, hy - 56, hx - 48, hy - 28);
  ctx.closePath();
  inked(ctx, sideLit(ctx, hx - 48, hx + 46, '#c8d0ee', '#f4f4ff', '#ffffff'), 3.5);
  ctx.beginPath();
  ctx.arc(tip.x - 4, tip.y + 4, 12, 0, Math.PI * 2);
  inked(ctx, sideLit(ctx, tip.x - 16, tip.x + 8, '#9c6a14', '#f2c14e', '#fff2b0'), 3);
  ctx.beginPath();
  ctx.moveTo(tip.x - 10, tip.y + 8);
  ctx.lineTo(tip.x + 2, tip.y + 8);
  ctx.strokeStyle = INKLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Front arm, up to the hands at the top of the swing
  limb(ctx, [
    [50, -220],
    [98, -252],
    [92, -306],
  ], 24, sleeve);
  // Mittens round the grip
  for (const [x, y] of [
    [88, -304],
    [98, -318],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    inked(ctx, sideLit(ctx, x - 13, x + 13, '#8a1222', '#d62839', '#ff7a7a'), 3.5);
  }
  // Furry collar
  ctx.beginPath();
  ctx.ellipse(18, -228, 38, 11, 0.1, 0, Math.PI * 2);
  inked(ctx, '#f4f4ff', 3.5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The ornament, streaking away
// ---------------------------------------------------------------------------

function paintShot(ctx: CanvasRenderingContext2D) {
  const sx = ELF_FEET.x + 80;
  const sy = ELF_FEET.y - 6;
  const cx = 640;
  const cy = 260;
  const { x: bx, y: by } = BALL_POS;
  const at = (t: number) => ({
    x: (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t * t * bx,
    y: (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t * t * by,
  });
  // The streak: widening and brightening toward the ornament
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const t0 = 0.35 + (i / 60) * 0.65;
    const t1 = 0.35 + ((i + 1) / 60) * 0.65;
    const p0 = at(t0);
    const p1 = at(t1);
    const k = (i + 1) / 60;
    ctx.strokeStyle = `rgba(255, 220, 140, ${0.05 + k * 0.4})`;
    ctx.lineWidth = 3 + k * 18;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  // Sparkles shed along the way
  const rand = rng(12);
  for (let i = 0; i < 16; i++) {
    const t = 0.4 + rand() * 0.55;
    const p = at(t);
    fourPointStar(ctx, p.x + (rand() - 0.5) * 40, p.y + (rand() - 0.5) * 40, 3 + rand() * 6 * t, '#fff3c8');
  }
  ctx.restore();

  // The ornament: a gold bauble with a cap
  glow(ctx, bx, by, 60, 'rgba(255, 220, 120, 0.55)');
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(0.6);
  ctx.beginPath();
  ctx.roundRect(-6, -22, 12, 9, 2);
  inked(ctx, '#c9c9d9', 2.5);
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  const b = ctx.createRadialGradient(5, -6, 1, 0, 0, 16);
  b.addColorStop(0, '#fffbe0');
  b.addColorStop(0.4, '#ffd04a');
  b.addColorStop(1, '#b06d10');
  inked(ctx, b, 3);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Public pieces
// ---------------------------------------------------------------------------

/** Paint the still cover: everything but the rocket, its flame, and the logo. */
export function paintCover(ctx: CanvasRenderingContext2D) {
  paintSky(ctx);
  paintBaublePlanet(ctx);
  paintGround(ctx);
  paintFlag(ctx);
  paintShot(ctx);
  paintElf(ctx);
  // A vignette to frame it like a box cover
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, 'rgba(5, 2, 20, 0)');
  v.addColorStop(1, 'rgba(5, 2, 20, 0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export function titlePainting(): ex.Canvas {
  return new ex.Canvas({ width: W, height: H, cache: true, quality: 2, smoothing: true, draw: paintCover });
}

const ROCKET_W = 260;
const ROCKET_H = 150;

/** A candy-striped rocket, nose pointing right. Its anchor is the middle of the body. */
export function rocket(): ex.Canvas {
  return new ex.Canvas({
    width: ROCKET_W,
    height: ROCKET_H,
    cache: true,
    quality: 2,
    smoothing: true,
    draw: (ctx) => {
      ctx.translate(ROCKET_W / 2, ROCKET_H / 2);
      const len = 190;
      const r = 32;
      const tail = -len / 2;
      const noseStart = len / 2 - 70;
      const lit = () => {
        const g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, '#ffb0b0');
        g.addColorStop(0.35, '#e8283c');
        g.addColorStop(1, '#5c0a17');
        return g;
      };
      // Fins
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(tail + 46, s * r * 0.8);
        ctx.quadraticCurveTo(tail + 10, s * (r + 10), tail - 10, s * (r + 38));
        ctx.lineTo(tail + 8, s * r * 0.7);
        ctx.closePath();
        inked(ctx, s < 0 ? '#ffd04a' : '#b8820f', 3.5);
      }
      // Body
      ctx.beginPath();
      ctx.moveTo(tail, -r * 0.82);
      ctx.lineTo(noseStart, -r);
      ctx.bezierCurveTo(noseStart + 40, -r, len / 2, -10, len / 2 + 6, 0);
      ctx.bezierCurveTo(len / 2, 10, noseStart + 40, r, noseStart, r);
      ctx.lineTo(tail, r * 0.82);
      ctx.closePath();
      ctx.save();
      inked(ctx, lit(), 4.5);
      ctx.clip();
      // White candy stripes, slanting round the body
      ctx.fillStyle = 'rgba(255, 250, 245, 0.92)';
      for (let x = tail - 20; x < noseStart; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, -r);
        ctx.lineTo(x + 14, -r);
        ctx.lineTo(x + 30, r);
        ctx.lineTo(x + 16, r);
        ctx.closePath();
        ctx.fill();
      }
      // Shade the stripes round the body too
      const shade = ctx.createLinearGradient(0, -r, 0, r);
      shade.addColorStop(0, 'rgba(255,255,255,0.25)');
      shade.addColorStop(0.4, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(40,0,20,0.55)');
      ctx.fillStyle = shade;
      ctx.fillRect(tail, -r, len + 10, r * 2);
      // A gold nose cone
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(noseStart + 18, -r, 60, r * 2);
      ctx.fillStyle = shade;
      ctx.fillRect(noseStart + 18, -r, 60, r * 2);
      ctx.restore();
      ctx.strokeStyle = INKLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(noseStart + 18, -r + 1);
      ctx.lineTo(noseStart + 18, r - 1);
      ctx.stroke();
      // Porthole, with a reindeer looking out
      const px = 10;
      ctx.beginPath();
      ctx.arc(px, -2, 19, 0, Math.PI * 2);
      inked(ctx, sideLit(ctx, px - 19, px + 19, '#9c6a14', '#f2c14e', '#fff2b0'), 3.5);
      ctx.beginPath();
      ctx.arc(px, -2, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe9a8';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#7a4a26';
      ctx.beginPath();
      ctx.ellipse(px + 2, 6, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a3418';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - 3, -1);
      ctx.lineTo(px - 8, -10);
      ctx.lineTo(px - 12, -8);
      ctx.moveTo(px - 7, -8);
      ctx.lineTo(px - 6, -14);
      ctx.moveTo(px + 6, -1);
      ctx.lineTo(px + 10, -10);
      ctx.lineTo(px + 14, -9);
      ctx.moveTo(px + 9, -8);
      ctx.lineTo(px + 9, -14);
      ctx.stroke();
      ctx.fillStyle = '#e8283c';
      ctx.beginPath();
      ctx.arc(px + 6, 10, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Glint on the glass
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(px + 5, -9, 4, 2, -0.6, 0, Math.PI * 2);
      ctx.fill();
      // The exhaust nozzle
      ctx.beginPath();
      ctx.moveTo(tail + 2, -r * 0.6);
      ctx.lineTo(tail - 14, -r * 0.75);
      ctx.lineTo(tail - 14, r * 0.75);
      ctx.lineTo(tail + 2, r * 0.6);
      ctx.closePath();
      inked(ctx, sideLit(ctx, 0, 0, '#6a6a80', '#9a9ab0', '#d0d0e0'), 3.5);
    },
  });
}

/** Where the flame attaches, relative to the rocket's center, before rotation. */
export const ROCKET_TAIL = -95 - 14;

/** The rocket's flame, pointing left from its anchor at the right edge. */
export function rocketFlame(): ex.Canvas {
  const w = 130;
  const h = 70;
  return new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    quality: 2,
    smoothing: true,
    draw: (ctx) => {
      ctx.translate(w, h / 2);
      glow(ctx, -20, 0, 50, 'rgba(255, 150, 60, 0.5)', 0.7);
      const layers: [number, number, string][] = [
        [118, 24, '#ff5a2a'],
        [88, 17, '#ffb02e'],
        [54, 10, '#fff6c8'],
      ];
      for (const [len, r, c] of layers) {
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.bezierCurveTo(-len * 0.45, -r, -len * 0.8, -r * 0.4, -len, 0);
        ctx.bezierCurveTo(-len * 0.8, r * 0.4, -len * 0.45, r, 0, r);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      }
    },
  });
}

/** The logo, drawn big with a chunky extruded edge like the lettering on a box cover. */
export function titleLogo(): ex.Canvas {
  const line1 = 'The Twelve Holes';
  const line2 = 'of Christmas';
  const cap1 = 44;
  const cap2 = 64;
  const w1 = lineWidth(line1, cap1, 2.3);
  const w2 = lineWidth(line2, cap2, 2.5);
  const width = Math.ceil(Math.max(w1, w2)) + 60;
  const height = 180;
  return new ex.Canvas({
    width,
    height,
    cache: true,
    quality: 2,
    smoothing: true,
    draw: (ctx) => {
      const draw = (str: string, cap: number, y: number, weight: number, face: string, stripe?: string) => {
        const x = (width - lineWidth(str, cap, weight)) / 2;
        const depth = Math.round(cap * 0.13);
        // Extruded sides, darkest at the back
        for (let i = depth; i >= 1; i--) {
          drawLine(ctx, str, x + i * 0.5, y + i, cap, { color: i === depth ? '#2a0612' : '#7a0f22', weight, outline: i === depth ? '#12051e' : undefined, outlineWeight: 2.4 });
        }
        drawLine(ctx, str, x, y, cap, { color: face, weight, outline: '#12051e', outlineWeight: 1.6, stripe });
      };
      draw(line1, cap1, 14, 2.3, '#ffe9a8');
      draw(line2, cap2, 82, 2.5, '#fff6e6', '#e02a3c');
    },
  });
}
