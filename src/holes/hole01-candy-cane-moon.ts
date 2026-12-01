import type { HoleDef } from './types';

/** Tutorial: a dogleg with a peppermint sitting right on the straight line to the cup. */
export const hole01: HoleDef = {
  id: 1,
  name: 'Candy Cane Moon',
  tagline: 'Drag back from anywhere, then let go to putt.',
  par: 3,
  theme: {
    surface: '#f4eef2',
    surfaceAccent: '#f6d3dc',
    pattern: 'stripes',
    wallA: '#d62839',
    wallB: '#ffffff',
    glow: 'rgba(255, 120, 150, 0.35)',
  },
  tee: [230, 500],
  cup: [1060, 220],
  ground: [
    [
      [120, 200],
      [760, 200],
      [760, 110],
      [1170, 110],
      [1170, 430],
      [880, 430],
      [880, 610],
      [120, 610],
    ],
  ],
  walls: [
    {
      fill: true,
      points: [
        [590, 200],
        [614, 200],
        [614, 330],
        [590, 330],
      ],
    },
  ],
  bumpers: [
    { pos: [500, 420], radius: 42 },
    { pos: [930, 330], radius: 26 },
  ],
};
