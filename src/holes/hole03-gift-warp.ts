import { box } from './shapes';
import type { HoleDef } from './types';

/**
 * First gravity: every putt through the gap has to pass a strong warp, which bends it toward the
 * eye. A ball that reaches the eye is flung out in a direction that keeps turning, so it can't be
 * parked there. The ribbon behind it and the gift in front of the cup rule out a straight line.
 */
export const hole03: HoleDef = {
  id: 3,
  name: 'Gift Warp',
  tagline: 'The warp bends every putt. Reach its eye and who knows where you will land!',
  par: 4,
  theme: {
    surface: '#24683f',
    surfaceAccent: '#2c7448',
    pattern: 'stripes',
    wallA: '#d62839',
    wallB: '#ffd34d',
    glow: 'rgba(80, 220, 140, 0.35)',
  },
  decor: 'wrapping',
  tee: [250, 380],
  cup: [1050, 380],
  ground: [box(160, 130, 1120, 630)],
  walls: [
    { style: 'ribbon', points: [[500, 130], [500, 290]] },
    { style: 'ribbon', points: [[500, 470], [500, 630]] },
    { style: 'ribbon', points: [[800, 272], [800, 488]], restitution: 0.6 },
    { style: 'gift', fill: true, points: box(930, 345, 1000, 415) },
    { style: 'gift', fill: true, points: box(970, 150, 1040, 215) },
    { style: 'gift', fill: true, points: box(960, 540, 1050, 605) },
  ],
  wells: [{ pos: [645, 380], radius: 220, strength: 3000, eject: { speed: 700, spin: 1.2 }, art: 'warp' }],
};
