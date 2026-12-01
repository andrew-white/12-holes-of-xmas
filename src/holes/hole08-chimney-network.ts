import { box } from './shapes';
import type { HoleDef } from './types';

/** Three rooftop islands linked only by chimneys. One pair is a trap that sends you back. */
export const hole08: HoleDef = {
  id: 8,
  name: 'Chimney Network',
  tagline: 'Roll into a chimney to pop out of its matching twin. Watch the colors!',
  par: 4,
  theme: {
    surface: '#3b4a6b',
    surfaceAccent: '#2f3c58',
    pattern: 'bricks',
    wallA: '#ffffff',
    wallB: '#c7d6ea',
    glow: 'rgba(150, 180, 255, 0.35)',
  },
  tee: [200, 590],
  cup: [1110, 590],
  ground: [box(140, 400, 460, 640), box(560, 130, 880, 370), box(940, 400, 1180, 640)],
  teleporters: [
    { a: [400, 460], b: [615, 185] },
    { a: [825, 315], b: [995, 455] },
    { a: [825, 185], b: [200, 455] },
  ],
};
