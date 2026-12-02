import { bar } from './shapes';
import type { HoleDef, WallDef } from './types';

/** Gingerbread you have to break: two soft hits, or one hard one that carries the ball through. */
const panel = (x1: number, y1: number, x2: number, y2: number): WallDef => ({
  fill: true,
  breakable: 2,
  points: bar(x1, y1, x2, y2, 14),
});

/**
 * A gingerbread house of halls. Every hall is sealed by breakable panels and so is the closet
 * around the cup, so the only way in is to make your own holes.
 */
export const hole04: HoleDef = {
  id: 4,
  name: 'The Puttcracker Sweet',
  tagline: 'Make your own way in! A hard hit smashes through gingerbread, a soft one just cracks it.',
  par: 3,
  theme: {
    surface: '#8a4f2a',
    surfaceAccent: '#94582f',
    pattern: 'speckle',
    wallA: '#fff6ea',
    wallB: '#ff9fc0',
    glow: 'rgba(255, 170, 110, 0.35)',
  },
  decor: 'gingerbread',
  tee: [230, 480],
  cup: [1045, 225],
  ground: [
    [
      [130, 120],
      [1150, 120],
      [1150, 620],
      [130, 620],
    ],
  ],
  walls: [
    // First hall
    panel(430, 138, 430, 285),
    panel(430, 305, 430, 435),
    panel(430, 455, 430, 602),
    // Second hall
    panel(720, 138, 720, 285),
    panel(720, 305, 720, 435),
    panel(720, 455, 720, 602),
    // The closet around the cup
    panel(935, 138, 935, 330),
    panel(952, 348, 1132, 348),
  ],
  bumpers: [
    { pos: [575, 300], radius: 28, art: 'gumdrop' },
    { pos: [590, 500], radius: 24, art: 'gumdrop' },
    { pos: [870, 480], radius: 26, art: 'gumdrop' },
    { pos: [1080, 540], radius: 22, art: 'gumdrop' },
  ],
};
