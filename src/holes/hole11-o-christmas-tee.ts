import { box } from './shapes';
import type { BridgeDef, Bumper, HoleDef, Point, WallDef } from './types';

/**
 * Near the top of the Christmas tree: three branches, linked by strings of lights that blink on
 * and off. The cup rides in the big bulbs hanging off the branches, and only one is lit at a
 * time: it hops to the next every few seconds, and a bulb that goes dark takes anything on it.
 */

type Side = 'top' | 'right' | 'bottom' | 'left';
interface Gap {
  side: Side;
  from: number;
  to: number;
}

/**
 * Tinsel round a branch, with gaps where a light string or a bulb joins it.
 * Returns the garland as open polylines, walking round the branch clockwise from its top left.
 */
function garland(x1: number, y1: number, x2: number, y2: number, gaps: Gap[]): WallDef[] {
  const sides: { side: Side; a: Point; b: Point }[] = [
    { side: 'top', a: [x1, y1], b: [x2, y1] },
    { side: 'right', a: [x2, y1], b: [x2, y2] },
    { side: 'bottom', a: [x2, y2], b: [x1, y2] },
    { side: 'left', a: [x1, y2], b: [x1, y1] },
  ];
  const runs: Point[][] = [[]];
  const run = () => runs[runs.length - 1];
  for (const { side, a, b } of sides) {
    const horizontal = side === 'top' || side === 'bottom';
    const at = (t: number): Point => (horizontal ? [t, a[1]] : [a[0], t]);
    const start = horizontal ? a[0] : a[1];
    const end = horizontal ? b[0] : b[1];
    const dir = Math.sign(end - start);
    if (run().length === 0) run().push(a);
    const here = gaps.filter((g) => g.side === side).sort((g, h) => dir * (g.from - h.from));
    for (const g of here) {
      const [g0, g1] = dir > 0 ? [g.from, g.to] : [g.to, g.from];
      run().push(at(g0));
      runs.push([at(g1)]);
    }
    run().push(b);
  }
  // The walk ends where it began: join the last run onto the first.
  const last = runs.pop()!;
  runs[0] = [...last.slice(0, -1), ...runs[0]];
  return runs.map((points) => ({ points, style: 'tinsel' }));
}

/**
 * A big bulb hanging off a branch: a round glass body on a short neck. `attach` is where the neck
 * meets the branch's edge; the neck runs a little way into the branch so there's no seam.
 */
function bulb(center: Point, attach: Point, radius = 46, neck = 26): Point[] {
  const ux = attach[0] - center[0];
  const uy = attach[1] - center[1];
  const len = Math.hypot(ux, uy);
  const u: Point = [ux / len, uy / len];
  const p: Point = [-u[1], u[0]];
  const base = (side: number): Point => [attach[0] + u[0] * 8 + p[0] * neck * side, attach[1] + u[1] * 8 + p[1] * neck * side];
  const au = Math.atan2(u[1], u[0]);
  const t = Math.asin(neck / radius);
  const arc: Point[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = au + t + ((2 * Math.PI - 2 * t) * i) / 30;
    arc.push([center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius]);
  }
  return [base(1), ...arc, base(-1)];
}

const SOCKET = 28; // half the gap a bulb's neck needs in the tinsel
const LANE = { from: 335, to: 435 }; // where the light strings run

/** The bulbs, in the order they light up. Each is lit for a quarter of the cycle. */
const BULBS: { center: Point; attach: Point }[] = [
  { center: [650, 195], attach: [650, 260] }, // over the middle branch
  { center: [1050, 565], attach: [1050, 500] }, // under the far branch
  { center: [650, 575], attach: [650, 510] }, // under the middle branch
  { center: [1050, 205], attach: [1050, 270] }, // over the far branch
];
const CYCLE = 18;

const bridges: BridgeDef[] = [
  { poly: box(395, LANE.from, 545, LANE.to), period: 4, on: 0.6 },
  { poly: box(755, LANE.from, 925, LANE.to), period: 4, on: 0.6, phase: 0.5 },
  ...BULBS.map((b, i) => ({ poly: bulb(b.center, b.attach), period: CYCLE, on: 1 / BULBS.length, phase: (1 - i / BULBS.length) % 1, cup: b.center })),
];

const walls: WallDef[] = [
  ...garland(110, 300, 400, 500, [{ side: 'right', ...LANE }]),
  ...garland(540, 260, 760, 510, [
    { side: 'left', ...LANE },
    { side: 'right', ...LANE },
    { side: 'top', from: 650 - SOCKET, to: 650 + SOCKET },
    { side: 'bottom', from: 650 - SOCKET, to: 650 + SOCKET },
  ]),
  ...garland(920, 270, 1180, 500, [
    { side: 'left', ...LANE },
    { side: 'top', from: 1050 - SOCKET, to: 1050 + SOCKET },
    { side: 'bottom', from: 1050 - SOCKET, to: 1050 + SOCKET },
  ]),
];

const bumpers: Bumper[] = [
  { pos: [650, 385], radius: 22, art: 'bauble' },
  { pos: [1115, 385], radius: 20, art: 'bauble' },
];

export const hole11: HoleDef = {
  id: 11,
  name: "O' Christmas Tee",
  par: 3,
  theme: {
    surface: '#1e5c38',
    surfaceAccent: '#23683f',
    pattern: 'speckle',
    wallA: '#ffd34d',
    wallB: '#d62839',
    glow: 'rgba(255, 220, 130, 0.35)',
  },
  decor: 'tree',
  enclose: false,
  tee: [180, 385],
  cup: BULBS[0].center,
  ground: [box(110, 300, 400, 500), box(540, 260, 760, 510), box(920, 270, 1180, 500)],
  walls,
  bumpers,
  bridges,
};
