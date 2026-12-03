import { ellipse } from './shapes';
import type { FloatDef, HoleDef, Point, WallDef } from './types';

/**
 * A giant mug of cocoa full of happy marshmallows, bobbing about like bumper cars. A huddle of
 * them is crowded round the cup: break it up, or knock one into another. Whatever the ornament
 * hits slides off across the cocoa, bounces off the mug and the others, and drifts to a stop.
 */
const CX = 640;
const CY = 385;
const RX = 520;
const RY = 230;
const CUP: Point = [760, 300];
const MALLOW = 18; // marshmallow radius

/** The huddle: a ring round the cup, packed too tight for the ornament to slip between. */
const HUDDLE = 47;
const huddle: Point[] = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
  return [CUP[0] + Math.cos(a) * HUDDLE, CUP[1] + Math.sin(a) * HUDDLE];
});

/** Others bobbing about the mug. */
const strays: Point[] = [
  [560, 420],
  [985, 425],
  [300, 430],
  [610, 225],
  [1040, 300],
  [700, 520],
];

/**
 * A spoon left in the mug, its handle resting on the lip. `tip` is the end of the handle (outside
 * the mug), `neck` where the bowl starts. Returns the outline, as a solid block.
 */
function spoon(tip: Point, neck: Point, bowl = { long: 34, wide: 24 }): Point[] {
  const dx = neck[0] - tip[0];
  const dy = neck[1] - tip[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const at = (x: number, y: number): Point => [tip[0] + ux * x - uy * y, tip[1] + uy * x + ux * y];
  const out: Point[] = [at(0, -7), at(len, -4)];
  const c = len + bowl.long - 5;
  for (let i = 0; i <= 20; i++) {
    const a = -(Math.PI - 0.3) + (i / 20) * 2 * (Math.PI - 0.3);
    out.push(at(c + bowl.long * Math.cos(a), bowl.wide * Math.sin(a)));
  }
  out.push(at(len, 4), at(0, 7));
  return out;
}

/**
 * The stirrer hooked over the far lip: a candy cane, crook outside the mug and stick in the cocoa.
 * It stands between the tee and the huddle, so there's no straight shot at it.
 */
const CANE: Point[] = [
  [470, 335],
  [556, 160],
  [561, 145],
  [567, 130],
  [578, 120],
  [592, 119],
  [602, 127],
  [605, 140],
];

const walls: WallDef[] = [
  { points: CANE, style: 'candy' },
  { points: spoon([1130, 150], [930, 250]), fill: true, style: 'spoon' },
];

export const hole07: HoleDef = {
  id: 7,
  name: "We Wish You a 'Mallow Christmas",
  par: 3,
  theme: {
    surface: '#5a2e1a',
    surfaceAccent: '#6b3822',
    pattern: 'speckle',
    wallA: '#f5e6d3',
    wallB: '#c0392b',
    glow: 'rgba(255, 190, 140, 0.25)',
    ringed: true,
  },
  decor: 'mug',
  tee: [350, 290], // tucked in behind the candy cane
  cup: CUP,
  ground: [ellipse(CX, CY, RX, RY)],
  walls,
  floats: [...huddle, ...strays].map((pos): FloatDef => ({ pos, radius: MALLOW, art: 'marshmallow' })),
};
