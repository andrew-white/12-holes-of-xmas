import type { HoleDef } from './types';

/** The Naughty List sector: no walls, drifting lumps of coal, and nothing but space past the edge. */
export const hole09: HoleDef = {
  id: 9,
  name: 'Coal Asteroid Belt',
  tagline: 'No walls out here. Fall off the edge and your ornament shatters (+1).',
  par: 3,
  theme: {
    surface: '#4a4458',
    surfaceAccent: '#5d5670',
    pattern: 'speckle',
    wallA: '#ff6b3d',
    wallB: '#2a2633',
    glow: 'rgba(255, 120, 60, 0.55)',
  },
  enclose: false,
  tee: [200, 490],
  cup: [1060, 320],
  ground: [
    [
      [120, 380],
      [360, 380],
      [360, 430],
      [900, 430],
      [900, 200],
      [1160, 200],
      [1160, 600],
      [900, 600],
      [900, 550],
      [360, 550],
      [360, 600],
      [120, 600],
    ],
  ],
  walls: [
    { points: [[120, 380], [120, 600]] },
    { points: [[900, 200], [1160, 200], [1160, 600]] },
  ],
  movers: [
    { art: 'coal', shape: { kind: 'circle', radius: 26 }, motion: { kind: 'line', from: [520, 330], to: [520, 650], period: 3.4 } },
    { art: 'coal', shape: { kind: 'circle', radius: 26 }, motion: { kind: 'line', from: [740, 650], to: [740, 330], period: 2.8 } },
    { art: 'coal', shape: { kind: 'circle', radius: 20 }, motion: { kind: 'orbit', center: [1060, 320], radius: 85, period: 6 } },
  ],
};
