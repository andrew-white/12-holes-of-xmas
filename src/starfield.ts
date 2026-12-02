import * as ex from 'excalibur';
import * as art from './art/draw';

/** Star layers, far to near. Nearer layers drift faster, like slowly flying through space. */
const LAYERS = [
  { count: 150, size: 0.9, alpha: 0.55, speed: 4 },
  { count: 80, size: 1.3, alpha: 0.8, speed: 9 },
  { count: 26, size: 2, alpha: 1, speed: 18 },
];
const SPARKLES = 16;

// The star textures are shared by every scene.
let layers: ex.Canvas[] | null = null;
let sparkle: ex.Canvas | null = null;

/** Add the space backdrop: still nebulae, drifting star layers, and a few twinkling stars. */
export function addStarfield(scene: ex.Scene, seed: number) {
  layers ??= LAYERS.map((l, i) => art.starLayer(i + 1, l.count, l.size, l.alpha));
  sparkle ??= art.sparkle();

  const bg = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: -20 });
  bg.graphics.use(art.nebulae(seed));
  scene.add(bg);

  LAYERS.forEach((layer, i) => {
    // Two copies side by side, so one is always sliding in as the other slides out.
    const pair = [0, 1].map((n) => {
      const a = new ex.Actor({ pos: ex.vec(n * art.VIEW_W, 0), anchor: ex.vec(0, 0), z: -19 + i });
      a.graphics.use(layers![i]);
      scene.add(a);
      return a;
    });
    let offset = art.mulberry32(seed + i)() * art.VIEW_W;
    pair[0].on('preupdate', (e) => {
      offset = (offset + (layer.speed * e.elapsed) / 1000) % art.VIEW_W;
      pair[0].pos.x = -offset;
      pair[1].pos.x = art.VIEW_W - offset;
    });
  });

  const rand = art.mulberry32(seed + 99);
  for (let i = 0; i < SPARKLES; i++) {
    const a = new ex.Actor({ pos: ex.vec(rand() * art.VIEW_W, rand() * art.VIEW_H), z: -15 });
    a.graphics.use(sparkle);
    const size = 0.5 + rand() * 0.6;
    a.scale = ex.vec(size, size);
    const rate = 0.8 + rand() * 1.4;
    let t = rand() * 10;
    a.on('preupdate', (e) => {
      t += e.elapsed / 1000;
      a.graphics.opacity = 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(t * rate)) ** 2;
      a.pos.x -= (12 * e.elapsed) / 1000;
      if (a.pos.x < -12) a.pos.x = art.VIEW_W + 12;
    });
    scene.add(a);
  }
}
