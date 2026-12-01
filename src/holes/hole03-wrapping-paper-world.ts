import { box } from './shapes';
import type { HoleDef } from './types';

/** Bouncy ribbon walls, sticky tape, and a first taste of gravity. */
export const hole03: HoleDef = {
  id: 3,
  name: 'Wrapping Paper World',
  tagline: 'Gold ribbon walls are extra bouncy. Tape is sticky. And what is that purple glow?',
  par: 3,
  theme: {
    surface: '#2f7d4a',
    surfaceAccent: '#e8c35a',
    pattern: 'dots',
    wallA: '#d62839',
    wallB: '#ffd34d',
    glow: 'rgba(80, 220, 140, 0.35)',
  },
  tee: [260, 380],
  cup: [1040, 380],
  ground: [box(160, 130, 1120, 630)],
  walls: [
    { style: 'ribbon', points: [[560, 130], [560, 300]] },
    { style: 'ribbon', points: [[560, 460], [560, 630]] },
    { style: 'ribbon', points: [[800, 230], [800, 530]] },
  ],
  zones: [
    { kind: 'tape', poly: box(700, 130, 900, 230) },
    { kind: 'tape', poly: box(700, 530, 900, 630) },
  ],
  wells: [{ pos: [680, 380], radius: 110, strength: 320, art: 'teaser' }],
};
