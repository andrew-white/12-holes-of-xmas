import { box } from './shapes';
import type { HoleDef } from './types';

/** Three islands over open space, linked by aurora light bridges that blink on and off. */
export const hole11: HoleDef = {
  id: 11,
  name: 'Aurora Planet',
  tagline: "Light bridges blink on and off. Time your putt, and don't stop on one!",
  par: 3,
  theme: {
    surface: '#1c2b3a',
    surfaceAccent: '#24384c',
    pattern: 'speckle',
    wallA: '#6bffb0',
    wallB: '#b48cff',
    glow: 'rgba(107, 255, 176, 0.45)',
  },
  enclose: false,
  tee: [200, 390],
  cup: [1080, 380],
  ground: [box(120, 260, 380, 520), box(560, 240, 760, 520), box(940, 220, 1180, 540)],
  walls: [
    { points: [[380, 340], [380, 260], [120, 260], [120, 520], [380, 520], [380, 440]] },
    { points: [[560, 340], [560, 240], [760, 240], [760, 330]] },
    { points: [[760, 430], [760, 520], [560, 520], [560, 440]] },
    { points: [[940, 330], [940, 220], [1180, 220], [1180, 540], [940, 540], [940, 430]] },
  ],
  bridges: [
    { poly: box(375, 340, 565, 440), period: 4, on: 0.6 },
    { poly: box(755, 330, 945, 430), period: 4, on: 0.6, phase: 0.5 },
  ],
};
