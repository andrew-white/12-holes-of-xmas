import type { HoleDef, Point } from './types';

const CENTER: Point = [640, 392];
const OUTER = 292;
const INNER = 156;

/** A point at `radius` from the center, on the line to the star's nth tip (0 is the top; halves are the notches). */
const onStar = (n: number, radius: number): Point => {
  const a = -Math.PI / 2 + (n * Math.PI * 2) / 5;
  return [CENTER[0] + Math.cos(a) * radius, CENTER[1] + Math.sin(a) * radius];
};

/**
 * The finale: the star at the top of the tree. Roll over the light in each of its five points to
 * open the cup in the middle, while two comets circle.
 */
export const hole12: HoleDef = {
  id: 12,
  name: 'Twinkle Twinkle Little Par',
  instructions: 'Roll over all five lights to open the cup.',
  par: 7,
  theme: {
    surface: '#e9b840',
    surfaceAccent: '#f2c95c',
    pattern: 'speckle',
    wallA: '#fff4c2',
    wallB: '#e0303f',
    glow: 'rgba(255, 225, 130, 0.6)',
  },
  decor: 'treetop',
  tee: onStar(2.5, 105),
  cup: CENTER,
  ground: [Array.from({ length: 10 }, (_, i) => onStar(i / 2, i % 2 ? INNER : OUTER))],
  lights: [0, 1, 2, 3, 4].map((n) => onStar(n, 212)),
  movers: [0, 0.5].map((phase) => ({
    art: 'comet' as const,
    shape: { kind: 'capsule' as const, halfLength: 7, radius: 13 },
    motion: { kind: 'orbit' as const, center: CENTER, radius: 72, period: 5.5, phase },
  })),
};
