import { arc, circle, ringBox } from './shapes';
import type { HoleDef, Point, WallDef } from './types';

/**
 * A village inside a snow globe. The cup sits on top of the sledding hill in the middle, and the
 * village rings the hill with cottages and picket fences. The fence gates are all out of sight
 * of the tee, in the far half: ride the glass round to one, then putt up the hill just hard enough to stop at the top.
 */
const C: Point = [640, 370];
const RING = 168; // cottages and fences sit on this circle
const COTTAGE = { long: 66, deep: 40 };
const GATE = 36; // half-width of a gate, px
const cottageAngles = [90, 130, 172, 222, 270, 318, 8, 50];
// The gates are all in the far half of the ring, so none can be seen from the tee, and each has
// fence opposite it: a putt that runs over the top is caught on the far side instead of escaping.
const gateAngles = [198, 246, 294, 342];

const DEG = 180 / Math.PI;
const cottageHalf = (COTTAGE.long / 2 / RING) * DEG - 3; // fences tuck a little way into each cottage
const gateHalf = (GATE / RING) * DEG;

function fences(): WallDef[] {
  const out: WallDef[] = [];
  const sorted = [...cottageAngles].sort((a, b) => a - b);
  sorted.forEach((a, i) => {
    const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360;
    // Split the run between two cottages at any gate in it.
    let from = a + cottageHalf;
    const to = next - cottageHalf;
    for (const g of gateAngles.map((g) => (g < a ? g + 360 : g)).filter((g) => g > a && g < next)) {
      out.push({ points: arc(C[0], C[1], RING, from, g - gateHalf), style: 'picket' });
      from = g + gateHalf;
    }
    out.push({ points: arc(C[0], C[1], RING, from, to), style: 'picket' });
  });
  return out;
}

export const hole06: HoleDef = {
  id: 6,
  name: 'Over the Hill and Through the Snow',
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
  friction: 1.4, // fresh snow
  tee: [640, 600],
  cup: C,
  ground: [circle(C[0], C[1], 270, 64)],
  wells: [{ pos: C, radius: 150, strength: -850, hill: true, top: 55, art: 'mound' }],
  walls: [
    ...fences(), // first, so the cottages cover the fence ends
    ...cottageAngles.map(
      (a, i): WallDef => ({
        points: ringBox(C[0], C[1], RING, a, COTTAGE.long, COTTAGE.deep),
        fill: true,
        style: 'cottage',
        label: String(i),
      }),
    ),
  ],
};
