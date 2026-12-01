import { circle } from './shapes';
import type { HoleDef } from './types';

/** A village inside a snow globe. The snowy hill in the middle shoves everything outward. */
export const hole06: HoleDef = {
  id: 6,
  name: 'Snow Globe',
  tagline: 'The snowy hill in the middle pushes your ornament away. Ride the glass.',
  par: 3,
  theme: {
    surface: '#eef6ff',
    surfaceAccent: '#d4e4f5',
    pattern: 'speckle',
    wallA: '#bfe0ff',
    wallB: '#ffffff',
    glow: 'rgba(200, 230, 255, 0.45)',
  },
  decor: 'snowglobe',
  friction: 2, // deep fresh snow
  tee: [640, 590],
  cup: [640, 180],
  ground: [circle(640, 370, 270, 48)],
  wells: [{ pos: [640, 370], radius: 150, strength: -520, art: 'mound' }],
  bumpers: [
    { pos: [560, 145], radius: 22, art: 'house' },
    { pos: [720, 145], radius: 22, art: 'house' },
    { pos: [450, 440], radius: 22, art: 'house' },
    { pos: [830, 440], radius: 22, art: 'house' },
    // Two cottages flanking the cup, so balls rattling round the globe don't drop in by luck.
    { pos: [585, 200], radius: 22, art: 'house' },
    { pos: [695, 200], radius: 22, art: 'house' },
  ],
};
