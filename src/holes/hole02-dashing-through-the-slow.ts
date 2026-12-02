import { drift, driftBand } from './shapes';
import type { HoleDef } from './types';

/**
 * Ice planet: a luge run around a bay of open space. The ice barely slows the ball, so the
 * banked corners will carry a good putt all the way round, and only deep snow can stop it.
 * The last snowdrift fills the whole lane in front of the cup: too soft sticks in it,
 * too hard skips over the hole.
 */
export const hole02: HoleDef = {
  id: 2,
  name: 'Dashing Through the Slow',
  tagline: 'Ice hardly slows you down. Deep snow really does!',
  par: 3,
  theme: {
    surface: '#b5e0f7',
    surfaceAccent: '#9fd2ef',
    pattern: 'speckle',
    wallA: '#3f8fd6',
    wallB: '#ffffff',
    glow: 'rgba(140, 210, 255, 0.4)',
  },
  friction: 0.3,
  decor: 'luge',
  tee: [220, 540],
  cup: [250, 215],
  ground: [
    [
      [215, 120], // slanted back wall: an overhit putt ricochets off line instead of straight back
      [1030, 120],
      [1150, 240],
      [1150, 490],
      [1030, 610],
      [130, 610],
      [130, 450],
      [880, 450],
      [880, 285],
      [130, 285],
    ],
  ],
  zones: [
    // Lower lane: a drift to go around, or plow through
    { kind: 'snow', poly: drift(640, 596, 130, 72, 2) },
    // Inside of the bend: cutting the corner costs speed
    { kind: 'snow', poly: drift(905, 368, 62, 92, 4) },
    // The brake: fills the lane in front of the cup
    { kind: 'snow', poly: driftBand(370, 500, 120, 285, 1) },
  ],
  bumpers: [
    { pos: [470, 478], radius: 22, art: 'snowman' },
    { pos: [730, 180], radius: 26, art: 'snowman' },
  ],
};
