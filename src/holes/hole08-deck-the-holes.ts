import { type Leaf, hollyLeaf, onLeaf } from './shapes';
import type { Bumper, HoleDef, Point, TeleporterDef } from './types';

/**
 * Three giant holly leaves adrift in space, linked by wormholes decked with holly wreaths. Roll
 * into a wreath and you come out of its partner, out of the front (where the bow is) at the speed
 * you went in. Two wreaths on the middle leaf look alike: one goes on to the cup, one goes home.
 */
const TEE_LEAF: Leaf = { center: [300, 505], length: 470, width: 250, angle: -18 };
const MID_LEAF: Leaf = { center: [650, 240], length: 540, width: 250, angle: 8 };
const CUP_LEAF: Leaf = { center: [1000, 525], length: 470, width: 250, angle: 196 };

const at = onLeaf;

const teleporters: TeleporterDef[] = [
  // Up from the tee leaf, coming out heading across the middle leaf. It sits a little below the
  // tee's line, so the berries graze a slammed shot instead of it running through to the cup leaf.
  { a: at(TEE_LEAF, 0.6, 0.3), aOut: 150, b: at(MID_LEAF, -0.6, 0.1), bOut: 30 },
  // On to the cup leaf, coming out along it
  { a: at(MID_LEAF, 0.62, 0.45), aOut: 200, b: at(CUP_LEAF, -0.62, 0), bOut: 120 },
  // Home again: back to the tee leaf (and, from there, a second way up)
  { a: at(MID_LEAF, 0.6, -0.45), aOut: 160, b: at(TEE_LEAF, -0.1, -0.5), bOut: 70 },
];

const bumpers: Bumper[] = [
  { pos: at(TEE_LEAF, 0.15, 0.25), radius: 16, art: 'berries' },
  { pos: at(MID_LEAF, 0.15, -0.35), radius: 16, art: 'berries' },
  { pos: at(MID_LEAF, 0.3, 0.4), radius: 16, art: 'berries' },
  { pos: at(CUP_LEAF, 0.2, -0.2), radius: 16, art: 'berries' },
  { pos: at(CUP_LEAF, 0.3, 0.5), radius: 16, art: 'berries' },
];

const CUP: Point = at(CUP_LEAF, 0.6, 0.25);

export const hole08: HoleDef = {
  id: 8,
  name: 'Deck the Holes',
  par: 4,
  theme: {
    surface: '#1d6b3c',
    surfaceAccent: '#2a7d49',
    pattern: 'speckle',
    wallA: '#2f8a4f',
    wallB: '#c0392b',
    glow: 'rgba(120, 230, 150, 0.2)',
  },
  decor: 'holly',
  tee: at(TEE_LEAF, -0.6, 0),
  cup: CUP,
  ground: [hollyLeaf(TEE_LEAF), hollyLeaf(MID_LEAF), hollyLeaf(CUP_LEAF)],
  bumpers,
  teleporters,
};
