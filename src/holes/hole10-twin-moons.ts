import { box } from './shapes';
import type { HoleDef } from './types';

/** Two snowball moons orbit each other, each dragging a gravity well along with it. */
export const hole10: HoleDef = {
  id: 10,
  name: 'Twin Moons',
  tagline: 'The twin moons pull your ornament toward them. Curve your putts!',
  par: 3,
  theme: {
    surface: '#2c3550',
    surfaceAccent: '#3a4570',
    pattern: 'speckle',
    wallA: '#9ad1ff',
    wallB: '#ffffff',
    glow: 'rgba(150, 200, 255, 0.4)',
  },
  tee: [230, 560],
  cup: [1050, 200],
  ground: [box(140, 130, 1140, 630)],
  movers: [
    {
      art: 'moon',
      shape: { kind: 'circle', radius: 44 },
      motion: { kind: 'orbit', center: [640, 380], radius: 140, period: 18 },
      well: { radius: 210, strength: 500 },
    },
    {
      art: 'moon',
      shape: { kind: 'circle', radius: 44 },
      motion: { kind: 'orbit', center: [640, 380], radius: 140, period: 18, phase: 0.5 },
      well: { radius: 210, strength: 500 },
    },
  ],
};
