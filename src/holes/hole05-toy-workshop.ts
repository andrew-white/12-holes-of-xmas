import { box } from './shapes';
import type { HoleDef } from './types';

/** Two conveyor belts running opposite ways, then marching toy drums guarding the cup. */
export const hole05: HoleDef = {
  id: 5,
  name: 'Toy Workshop',
  tagline: 'Conveyor belts carry slow ornaments. Mind the marching drums!',
  par: 3,
  theme: {
    surface: '#7a5534',
    surfaceAccent: '#6a482b',
    pattern: 'bricks',
    wallA: '#1f9d55',
    wallB: '#ffffff',
    glow: 'rgba(255, 200, 120, 0.3)',
  },
  tee: [240, 380],
  cup: [1060, 380],
  ground: [box(140, 140, 1140, 620)],
  zones: [
    { kind: 'conveyor', poly: box(440, 140, 580, 620), force: [0, -600] },
    { kind: 'conveyor', poly: box(700, 140, 840, 620), force: [0, 600] },
  ],
  bumpers: [{ pos: [640, 380], radius: 30 }],
  movers: [
    { art: 'drum', shape: { kind: 'circle', radius: 24 }, motion: { kind: 'line', from: [950, 190], to: [950, 570], period: 3.2 } },
    { art: 'drum', shape: { kind: 'circle', radius: 24 }, motion: { kind: 'line', from: [950, 190], to: [950, 570], period: 3.2, phase: 0.5 } },
  ],
};
