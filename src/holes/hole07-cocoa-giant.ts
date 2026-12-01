import { box } from './shapes';
import type { HoleDef } from './types';

/** Gas giant: three wind bands blowing alternate ways. Zig-zag up through the gaps. */
export const hole07: HoleDef = {
  id: 7,
  name: 'Cocoa Giant',
  tagline: 'Hot-cocoa winds blow along each band. Let them carry you.',
  par: 4,
  theme: {
    surface: '#6b3e26',
    surfaceAccent: '#8a5236',
    pattern: 'speckle',
    wallA: '#f5e6d3',
    wallB: '#c68b59',
    glow: 'rgba(255, 160, 90, 0.35)',
    ringed: true,
  },
  tee: [220, 530],
  cup: [1060, 210],
  ground: [box(120, 150, 1160, 610)],
  walls: [{ points: [[120, 380], [720, 380]] }, { points: [[540, 265], [1160, 265]] }],
  zones: [
    { kind: 'wind', poly: box(120, 150, 1160, 265), force: [120, 0] },
    { kind: 'wind', poly: box(120, 265, 1160, 380), force: [-120, 0] },
    { kind: 'wind', poly: box(120, 380, 1160, 610), force: [120, 0] },
  ],
};
