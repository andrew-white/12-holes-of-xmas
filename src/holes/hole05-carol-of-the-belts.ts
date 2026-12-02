import { box } from './shapes';
import type { HoleDef } from './types';

const TOP = 130;
const BOTTOM = 620;

/**
 * Santa's workshop: two fast conveyor belts, running opposite ways, whose ends hang out over space.
 * Walls of toy blocks leave one opening low and the next one high, so a single blast can't clear
 * both belts: stop on the floor between them and pick your moment.
 */
export const hole05: HoleDef = {
  id: 5,
  name: 'Carol of the Belts',
  tagline: "The belts run right off the edge of the workshop. Don't dawdle!",
  par: 4,
  theme: {
    surface: '#8a6239',
    surfaceAccent: '#7a542e',
    pattern: 'planks',
    wallA: '#1f9d55',
    wallB: '#ffffff',
    glow: 'rgba(255, 200, 120, 0.3)',
  },
  decor: 'workshop',
  enclose: false,
  tee: [215, 400],
  cup: [1055, 500],
  ground: [box(130, TOP, 1150, BOTTOM)],
  walls: [
    // Dull blocks, so a ball that hits one doesn't bounce straight back onto a belt
    { style: 'blocks', label: 'WORKSHOP', restitution: 0.35, fill: true, points: box(490, 138, 530, 430) },
    { style: 'blocks', label: 'REINDEER', restitution: 0.35, fill: true, points: box(900, 320, 940, 612) },
    // Walled everywhere except the ends of the belts
    { points: [[320, TOP], [130, TOP], [130, BOTTOM], [320, BOTTOM]] },
    { points: [[415, TOP], [725, TOP]] },
    { points: [[415, BOTTOM], [725, BOTTOM]] },
    { points: [[820, TOP], [1150, TOP], [1150, BOTTOM], [820, BOTTOM]] },
  ],
  zones: [
    { kind: 'conveyor', poly: box(320, TOP, 415, BOTTOM), force: [0, -1200] },
    { kind: 'conveyor', poly: box(725, TOP, 820, BOTTOM), force: [0, 1200] },
  ],
  bumpers: [
    { pos: [610, 260], radius: 28, art: 'top' },
    { pos: [625, 430], radius: 22, art: 'top' },
    { pos: [1030, 225], radius: 30, art: 'gear' },
  ],
  movers: [
    { art: 'drum', shape: { kind: 'circle', radius: 24 }, motion: { kind: 'line', from: [985, 370], to: [1105, 370], period: 2.8 } },
  ],
};
