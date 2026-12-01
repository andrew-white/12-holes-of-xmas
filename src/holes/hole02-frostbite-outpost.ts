import { box } from './shapes';
import type { HoleDef } from './types';

/** Ice planet: almost no friction. A U-shaped run where snowdrifts are your brakes. */
export const hole02: HoleDef = {
  id: 2,
  name: 'Frostbite Outpost',
  tagline: 'Ice planet: your ornament barely slows down. Snowdrifts act as brakes.',
  par: 3,
  theme: {
    surface: '#dff3ff',
    surfaceAccent: '#c4e6fb',
    pattern: 'speckle',
    wallA: '#5aa9e6',
    wallB: '#ffffff',
    glow: 'rgba(140, 210, 255, 0.4)',
  },
  friction: 0.5,
  tee: [230, 530],
  cup: [230, 210],
  ground: [box(140, 130, 1140, 610)],
  walls: [
    { fill: true, points: box(300, 290, 980, 450) },
    // Ice wall closing the left side, so the only way round is the long way.
    { fill: true, points: box(140, 362, 300, 378) },
  ],
  zones: [
    { kind: 'snow', poly: box(1000, 330, 1140, 410) },
    { kind: 'snow', poly: box(390, 130, 470, 290) },
  ],
  bumpers: [
    { pos: [640, 540], radius: 24 },
    { pos: [700, 210], radius: 26 },
  ],
};
