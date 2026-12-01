import { circle } from './shapes';
import type { HoleDef } from './types';

/** Finale: a black hole in the middle, Santa's sleigh on patrol, and one chimney shortcut. */
export const hole12: HoleDef = {
  id: 12,
  name: 'The Black Hole',
  tagline: "Don't get pulled into the black hole! Santa's sleigh is on patrol.",
  par: 4,
  theme: {
    surface: '#140f24',
    surfaceAccent: '#231a3d',
    pattern: 'bands',
    wallA: '#ffd34d',
    wallB: '#d62839',
    glow: 'rgba(255, 200, 90, 0.4)',
    ringed: true,
  },
  tee: [640, 610],
  cup: [790, 200],
  ground: [circle(640, 380, 290, 8, Math.PI / 8)],
  wells: [{ pos: [640, 380], radius: 210, strength: 550, core: 24, art: 'blackhole' }],
  movers: [
    {
      art: 'sleigh',
      shape: { kind: 'capsule', halfLength: 26, radius: 14 },
      motion: { kind: 'orbit', center: [640, 380], radius: 150, period: 7 },
    },
  ],
  bumpers: [
    { pos: [470, 250], radius: 24 },
    { pos: [810, 520], radius: 24 },
  ],
  teleporters: [{ a: [490, 560], b: [640, 160] }],
};
