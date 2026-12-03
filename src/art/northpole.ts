import * as ex from 'excalibur';
import { BED, DOCK, LANES } from '../holes/hole10-i-saw-three-sleighs';

/**
 * Hole 10, I Saw Three Sleighs: two floes of North Pole ice, reindeer pulling sleighs across the
 * gap between them, the striped North Pole itself, and an aurora overhead.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const FUR = { body: '#8a5a36', dark: '#5e3b22', belly: '#c79a6b', antler: '#e8d3a8' };

/** One reindeer from above, facing +x, centered on (x, y). `stride` swings its legs. */
function reindeer(ctx: Ctx, x: number, y: number, stride: number) {
  ctx.save();
  ctx.translate(x, y);
  // Legs, mid-gallop
  ctx.strokeStyle = FUR.dark;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [lx, side] of [[8, 1], [8, -1], [-9, 1], [-9, -1]] as const) {
    const swing = (lx > 0 ? 1 : -1) * stride * 5;
    ctx.beginPath();
    ctx.moveTo(lx, side * 4);
    ctx.lineTo(lx + swing, side * 10);
    ctx.stroke();
  }
  // Body
  ctx.fillStyle = FUR.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 7.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = FUR.belly;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 9, 3.5, 0, 0, TAU);
  ctx.fill();
  // Tail
  ctx.fillStyle = '#f4ece0';
  ctx.beginPath();
  ctx.arc(-15, 0, 2.6, 0, TAU);
  ctx.fill();
  // Neck and head
  ctx.fillStyle = FUR.body;
  ctx.beginPath();
  ctx.ellipse(15, 0, 5, 3.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = FUR.dark;
  ctx.beginPath();
  ctx.ellipse(20, 0, 4.5, 3.4, 0, 0, TAU);
  ctx.fill();
  // Antlers, branching out to each side
  ctx.strokeStyle = FUR.antler;
  ctx.lineWidth = 1.8;
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(18, side * 2);
    ctx.quadraticCurveTo(16, side * 9, 11, side * 12);
    ctx.moveTo(16.5, side * 6.5);
    ctx.lineTo(20, side * 10);
    ctx.moveTo(14, side * 9.5);
    ctx.lineTo(15, side * 13.5);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A sleigh from above, with a pair of reindeer out front, pointing along +x. The bed (where the
 * ornament rides) is `length` by `width`; `anchorX` puts the bed's middle on the actor's position.
 */
export function sleighTeam(length: number, width: number): { graphic: ex.Canvas; anchorX: number } {
  const back = 4;
  const team = 92;
  const w = back + length + team;
  const h = Math.ceil(Math.max(width + 14, 60));
  const bx = back + length / 2; // the bed's middle
  const cy = h / 2;
  const graphic = new ex.Canvas({
    width: w,
    height: h,
    cache: true,
    draw: (ctx) => {
      const x0 = bx - length / 2;
      const x1 = bx + length / 2;
      const hw = width / 2;
      // Reins out to the team, with a few bells on them
      const deer: [number, number][] = [
        [x1 + 38, cy - 12],
        [x1 + 38, cy + 12],
        [x1 + 72, cy - 12],
        [x1 + 72, cy + 12],
      ];
      ctx.strokeStyle = '#7a1d24';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x1 - 4, cy + side * (hw - 10));
        ctx.lineTo(x1 + 72, cy + side * 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd34d';
      for (const [dx, dy] of [[x1 + 14, -0.62], [x1 + 30, -0.4], [x1 + 14, 0.62], [x1 + 30, 0.4]] as const) {
        ctx.beginPath();
        ctx.arc(dx, cy + dy * (hw - 4), 2.4, 0, TAU);
        ctx.fill();
      }
      deer.forEach(([dx, dy], i) => reindeer(ctx, dx, dy, i % 2 ? 1 : -1));

      // Runners: gold, curling up at the front
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const y = cy + side * (hw + 3);
        ctx.beginPath();
        ctx.moveTo(x0 - 2, y);
        ctx.lineTo(x1 + 4, y);
        ctx.quadraticCurveTo(x1 + 16, y, x1 + 12, y - side * 9);
        ctx.stroke();
      }
      // Body: red, with high padded sides and a curved front. The back is open, to roll in.
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(x0, cy - hw);
        ctx.lineTo(x1 - 8, cy - hw);
        ctx.quadraticCurveTo(x1 + 8, cy - hw, x1 + 8, cy);
        ctx.quadraticCurveTo(x1 + 8, cy + hw, x1 - 8, cy + hw);
        ctx.lineTo(x0, cy + hw);
      };
      body();
      ctx.closePath();
      ctx.fillStyle = '#b3242f';
      ctx.fill();
      // Sides and front: a raised, padded rim with gold piping
      body();
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#8c1a24';
      ctx.stroke();
      ctx.save();
      ctx.translate(-0.5, -1);
      body();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#d23a45';
      ctx.stroke();
      ctx.restore();
      body();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffd34d';
      ctx.stroke();
      // The bed: a green tartan blanket, so the red ornament shows up in it. It runs out the open back.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0 - 2, cy - hw + 6);
      ctx.lineTo(x1 - 10, cy - hw + 6);
      ctx.quadraticCurveTo(x1 + 2, cy - hw + 6, x1 + 2, cy);
      ctx.quadraticCurveTo(x1 + 2, cy + hw - 6, x1 - 10, cy + hw - 6);
      ctx.lineTo(x0 - 2, cy + hw - 6);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#1f6b3c';
      ctx.fillRect(x0, cy - hw, length, width);
      ctx.strokeStyle = 'rgba(214, 40, 57, 0.45)';
      ctx.lineWidth = 3;
      for (let k = -4; k <= 12; k++) {
        ctx.beginPath();
        ctx.moveTo(x0 + k * 12, cy - hw);
        ctx.lineTo(x0 + k * 12, cy + hw);
        ctx.moveTo(x0, cy - hw + k * 12);
        ctx.lineTo(x1, cy - hw + k * 12);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.3)';
      ctx.lineWidth = 1;
      for (let k = -4; k <= 12; k++) {
        ctx.beginPath();
        ctx.moveTo(x0 + k * 12 + 6, cy - hw);
        ctx.lineTo(x0 + k * 12 + 6, cy + hw);
        ctx.moveTo(x0, cy - hw + k * 12 + 6);
        ctx.lineTo(x1, cy - hw + k * 12 + 6);
        ctx.stroke();
      }
      // Shade toward the front, where the sides rise
      const shade = ctx.createLinearGradient(x0, 0, x1, 0);
      shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
      ctx.fillStyle = shade;
      ctx.fillRect(x0 - 2, cy - hw, length + 4, width);
      ctx.restore();
    },
  });
  return { graphic, anchorX: bx / w };
}

/** The North Pole from above: a red-and-white striped post with a gold ball on top. */
export function northPole(radius: number): ex.Canvas {
  const size = Math.ceil(radius * 2 + 8);
  const c = size / 2;
  return new ex.Canvas({
    width: size,
    height: size,
    cache: true,
    draw: (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.fill();
      // Stripes spiralling up the post
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.clip();
      ctx.strokeStyle = '#d62839';
      ctx.lineWidth = radius * 0.32;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.05) {
          const a = (k / 4) * TAU + t * 2.4;
          const r = radius * (0.3 + t * 0.8);
          ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(120, 20, 30, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c, c, radius - 1, 0, TAU);
      ctx.stroke();
      // Gold ball on top
      const g = ctx.createRadialGradient(c - radius * 0.2, c - radius * 0.25, 1, c, c, radius * 0.5);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#ffd34d');
      g.addColorStop(1, '#b8860b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.48, 0, TAU);
      ctx.fill();
    },
  });
}

// ---------------------------------------------------------------------------
// Around and on the ice

/** An aurora over the pole, flight paths across the gap, and a few drifting chunks of ice. */
export function northpoleSurroundings(ctx: Ctx) {
  // Aurora: soft curtains of green and violet, high above
  ctx.save();
  for (const [y0, color, amp] of [
    [60, 'rgba(110, 255, 190, 0.10)', 30],
    [95, 'rgba(160, 120, 255, 0.08)', 24],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= 1280; x += 20) ctx.lineTo(x, y0 + Math.sin(x / 170) * amp + Math.sin(x / 61) * 6);
    for (let x = 1280; x >= 0; x -= 20) ctx.lineTo(x, y0 + 70 + Math.sin(x / 150 + 1) * amp);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();

  // Flight paths: faint dashes where each sleigh runs
  ctx.save();
  ctx.setLineDash([6, 10]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  for (const y of LANES) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(DOCK.left, y + side * (BED.width / 2 + 4));
      ctx.lineTo(DOCK.right, y + side * (BED.width / 2 + 4));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Chunks of ice adrift
  ctx.save();
  for (const [x, y, r, turn] of [
    [640, 95, 16, 0.3],
    [610, 660, 22, 1.1],
    [1240, 660, 14, 2],
    [40, 90, 18, 0.7],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = 'rgba(160, 190, 220, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(-r * 0.2, -r * 0.8);
    ctx.lineTo(r * 0.9, -r * 0.4);
    ctx.lineTo(r * 0.7, r * 0.6);
    ctx.lineTo(-r * 0.5, r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 245, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(-r * 0.2, -r * 0.8);
    ctx.lineTo(r * 0.9, -r * 0.4);
    ctx.lineTo(r * 0.1, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** On the ice: soft drifts, and a landing pad at each sleigh dock with runway lights. */
export function northpoleFloor(ctx: Ctx) {
  ctx.save();
  // Gentle blue drifts
  for (const [x, y, rx, ry] of [
    [250, 250, 140, 60],
    [200, 520, 120, 50],
    [1000, 200, 150, 60],
    [1080, 480, 130, 70],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(160, 195, 235, 0.22)');
    g.addColorStop(1, 'rgba(160, 195, 235, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  // Landing pads: a striped threshold along the dock edge, and lights leading in
  for (const y of LANES) {
    for (const [edge, inward] of [
      [DOCK.left, -1],
      [DOCK.right, 1],
    ] as const) {
      const half = BED.width / 2 + 6;
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = k % 2 ? '#ffffff' : '#d62839';
        const y0 = y - half + (k * 2 * half) / 6;
        ctx.fillRect(inward < 0 ? edge - 10 : edge, y0, 10, (2 * half) / 6);
      }
      for (let k = 1; k <= 3; k++) {
        const x = edge + inward * (14 + k * 18);
        for (const side of [-1, 1]) {
          const g = ctx.createRadialGradient(x, y + side * half, 0, x, y + side * half, 7);
          g.addColorStop(0, 'rgba(255, 230, 140, 0.95)');
          g.addColorStop(1, 'rgba(255, 210, 90, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y + side * half, 7, 0, TAU);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}
