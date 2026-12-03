import type { HoleDef, Point } from './types';

/**
 * A giant knitted Christmas stocking adrift in space, and someone's been naughty: lumps of coal
 * tumble across it. Tee off from the fur cuff, run the long open leg (no walls: off the edge is
 * lost in space), and turn up into the foot, where the cup sits in the toe.
 */

/** Where the stocking's parts are, for the art as well as the outline. */
export const STOCKING = {
  /** The fur cuff runs from the opening to here. */
  cuffEnd: 360,
  /** The leg's edges, a little narrower than the cuff. */
  legTop: 405,
  legBottom: 575,
  /** Fair Isle bands across the leg: [from x, to x]. */
  bands: [
    [420, 470],
    [790, 840],
  ] as [number, number][],
  /** The foot turns up at the end of the leg; the toe is a half-ellipse on top of it. */
  footLeft: 905,
  footRight: 1165,
  toe: { cx: 1035, cy: 265, rx: 130, ry: 75 },
  /** The heel bulges out below and to the right. */
  heel: { cx: 1040, cy: 480, rx: 125, ry: 120 },
  /** Green knit patches: the toe above this line, the heel below its curve. */
  toePatch: 300,
};

const { toe, heel } = STOCKING;
const arc = (e: { cx: number; cy: number; rx: number; ry: number }, from: number, to: number, steps: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [Math.round(e.cx + Math.cos(a) * e.rx), Math.round(e.cy + Math.sin(a) * e.ry)];
  });

const TOE_ARC = arc(toe, 180, 360, 18);
const HEEL_ARC = arc(heel, 0, 125, 12);

const outline: Point[] = [
  [120, 380],
  [STOCKING.cuffEnd, 380],
  [STOCKING.cuffEnd, STOCKING.legTop],
  [875, STOCKING.legTop],
  [897, 399],
  [STOCKING.footLeft, 380],
  ...TOE_ARC,
  ...HEEL_ARC,
  [930, STOCKING.legBottom],
  [STOCKING.cuffEnd, STOCKING.legBottom],
  [STOCKING.cuffEnd, 600],
  [120, 600],
];

export const hole09: HoleDef = {
  id: 9,
  name: 'Coal in One',
  par: 3,
  theme: {
    surface: '#ece0c6',
    surfaceAccent: '#d9c9a8',
    pattern: 'speckle',
    wallA: '#f7f3ea',
    wallB: '#2f7a46',
    glow: 'rgba(255, 170, 90, 0.5)',
  },
  decor: 'stocking',
  enclose: false,
  tee: [200, 490],
  cup: [1060, 320],
  ground: [outline],
  walls: [
    // The stocking's open top, trimmed with fur
    { points: [[120, 380], [120, 600]], style: 'fur' },
    // A ribbed edge round the toe and down the far side. The heel is left open: walled, it would
    // curl a slammed shot straight up into the cup.
    { points: [...TOE_ARC, [STOCKING.footRight, heel.cy]], style: 'knit' },
  ],
  movers: [
    // Three lumps tumbling back and forth across the leg, out of step with each other
    { art: 'coal', shape: { kind: 'circle', radius: 26 }, motion: { kind: 'line', from: [500, 330], to: [500, 650], period: 2.6 } },
    { art: 'coal', shape: { kind: 'circle', radius: 26 }, motion: { kind: 'line', from: [640, 650], to: [640, 330], period: 2.2, phase: 0.4 } },
    { art: 'coal', shape: { kind: 'circle', radius: 26 }, motion: { kind: 'line', from: [780, 330], to: [780, 650], period: 2.4, phase: 0.75 } },
    { art: 'coal', shape: { kind: 'circle', radius: 20 }, motion: { kind: 'orbit', center: [1060, 320], radius: 85, period: 6 } },
  ],
};
