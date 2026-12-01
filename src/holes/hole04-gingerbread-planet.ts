import { bar } from './shapes';
import type { HoleDef } from './types';

/** The cup is inside a gingerbread house. Smash through the front wall, or find the back door. */
export const hole04: HoleDef = {
  id: 4,
  name: 'Gingerbread Planet',
  tagline: 'Gingerbread walls crumble after a few solid hits. Or sneak in the back door.',
  par: 3,
  theme: {
    surface: '#8a4f2a',
    surfaceAccent: '#a3623a',
    pattern: 'speckle',
    wallA: '#fff6ea',
    wallB: '#ff9fc0',
    glow: 'rgba(255, 170, 110, 0.35)',
  },
  tee: [260, 520],
  cup: [900, 330],
  ground: [
    [
      [160, 120],
      [1120, 120],
      [1120, 630],
      [160, 630],
    ],
  ],
  walls: [
    { points: [[740, 200], [1020, 200], [1020, 300]] },
    { points: [[1020, 370], [1020, 460], [740, 460]] },
    { fill: true, breakable: 3, points: bar(740, 200, 740, 460, 16) },
  ],
  bumpers: [
    { pos: [470, 300], radius: 28, art: 'gumdrop' },
    { pos: [560, 520], radius: 24, art: 'gumdrop' },
    { pos: [1070, 560], radius: 22, art: 'gumdrop' },
  ],
};
