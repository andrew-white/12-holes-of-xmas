import type { HoleDef, Point, RideDef } from './types';

/**
 * Two floes of the North Pole's ice, drifted apart with nothing but space between them. Reindeer
 * pull three sleighs back and forth across the gap: roll the ornament in the open back of a sleigh
 * to catch a ride (its sides and front keep it in), and it's tipped out on the far side when the
 * sleigh pulls in.
 */

/** The gap's edges: the docks the sleighs pull in to. */
export const DOCK = { left: 470, right: 810 };
/** Each sleigh's lane across the gap. */
export const LANES = [230, 385, 540];
export const BED = { length: 100, width: 64 };
/** How far a docked sleigh's bed reaches back over the ice, so the ball can roll straight in. */
const OVERLAP = 12;

const rides: RideDef[] = LANES.map((y, i) => ({
  from: [DOCK.left - OVERLAP + BED.length / 2, y] as Point,
  to: [DOCK.right + OVERLAP - BED.length / 2, y] as Point,
  length: BED.length,
  width: BED.width,
  travel: 2.6,
  wait: 1.4,
  phase: i * 2.7,
}));

const LEFT_EDGE: Point[] = [
  [DOCK.left, 600],
  [400, 618],
  [260, 625],
  [140, 600],
  [95, 520],
  [85, 380],
  [100, 240],
  [150, 150],
  [300, 128],
  [420, 140],
  [DOCK.left, 165],
];

const RIGHT_EDGE: Point[] = [
  [DOCK.right, 150],
  [900, 120],
  [1050, 115],
  [1150, 140],
  [1195, 230],
  [1200, 380],
  [1185, 520],
  [1130, 600],
  [980, 620],
  [860, 610],
  [DOCK.right, 590],
];

export const hole10: HoleDef = {
  id: 10,
  name: 'I Saw Three Sleighs',
  par: 3,
  theme: {
    surface: '#e8f1fa',
    surfaceAccent: '#d3e3f3',
    pattern: 'speckle',
    wallA: '#ffffff',
    wallB: '#d62839',
    glow: 'rgba(150, 210, 255, 0.4)',
  },
  decor: 'northpole',
  enclose: false,
  tee: [175, 305], // between two lanes, so no sleigh is a straight shot
  cup: [1100, 250],
  ground: [LEFT_EDGE, RIGHT_EDGE],
  // Striped rails all round each floe, except along the gap
  walls: [{ points: LEFT_EDGE }, { points: RIGHT_EDGE }],
  bumpers: [
    { pos: [1010, 320], radius: 22, art: 'pole' },
    { pos: [1000, 500], radius: 26, art: 'snowman' },
  ],
  rides,
};
