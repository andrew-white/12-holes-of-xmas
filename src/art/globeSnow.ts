import * as ex from 'excalibur';

/**
 * Snow inside a snow globe. Every knock (a putt, a hit on a wall) throws flakes up off the ground
 * and swirls them round the glass; then they drift slowly back down and settle.
 *
 * The view is top-down, so a flake's height shows as the gap between it and its shadow (light
 * comes from the upper left, like everywhere else in the game).
 */

const COUNT = 260;
const GRAVITY = 26; // px/s² pulling flakes down
const FALL_SPEED = 13; // px/s terminal fall: snow drifts down, it doesn't drop
const AIR_DRAG = 1.1; // 1/s on sideways motion
const MAX_HEIGHT = 80;
const LAND_FADE = 1.6; // seconds a landed flake takes to melt into the snow
const SHADOW = ex.vec(0.45, 0.6); // shadow offset per px of height

interface Flake {
  pos: ex.Vector;
  vel: ex.Vector;
  z: number;
  vz: number;
  size: number;
  /** 1 while airborne, falling to 0 once it lands. 0 = settled and unseen. */
  life: number;
  wobble: number;
}

const DOT = 32;

/** A soft round dot, as an Excalibur raster (so its alpha blends properly in WebGL). */
function softDot(rgb: string): ex.Canvas {
  return new ex.Canvas({
    width: DOT,
    height: DOT,
    cache: true,
    draw: (ctx) => {
      const g = ctx.createRadialGradient(DOT / 2, DOT / 2, 0, DOT / 2, DOT / 2, DOT / 2);
      g.addColorStop(0, `rgba(${rgb}, 1)`);
      g.addColorStop(0.45, `rgba(${rgb}, 0.95)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, DOT, DOT);
    },
  });
}

/** Draws every flake (or every flake's shadow) in one graphic. */
class FlakeLayer extends ex.Graphic {
  constructor(
    private readonly snow: GlobeSnow,
    private readonly dot: ex.Canvas,
    private readonly shadows: boolean,
  ) {
    super({ width: snow.radius * 2, height: snow.radius * 2 });
  }

  protected _drawImage(ctx: ex.ExcaliburGraphicsContext, ox: number, oy: number): void {
    const { center, radius } = this.snow;
    for (const f of this.snow.flakes) {
      if (f.life <= 0) continue;
      const r = this.shadows ? f.size * 1.1 : f.size * (1 + f.z / 70);
      const x = f.pos.x + (this.shadows ? f.z * SHADOW.x : 0);
      const y = f.pos.y + (this.shadows ? f.z * SHADOW.y : 0);
      // Shadows fade as the flake rises: high flakes cast faint, blurry ones.
      const alpha = this.shadows ? f.life * 0.32 * Math.max(0.35, 1 - f.z / MAX_HEIGHT) : f.life;
      ctx.save();
      ctx.opacity = alpha;
      ctx.translate(ox + x - center.x + radius, oy + y - center.y + radius);
      ctx.scale((r * 2) / DOT, (r * 2) / DOT);
      this.dot.draw(ctx, -DOT / 2, -DOT / 2);
      ctx.restore();
    }
  }

  clone(): FlakeLayer {
    return new FlakeLayer(this.snow, this.dot, this.shadows);
  }
}

export class GlobeSnow {
  readonly flakes: Flake[] = [];
  /** Shadows lie on the ground; flakes float over everything else in the globe. */
  readonly shadowActor: ex.Actor;
  readonly flakeActor: ex.Actor;
  private readonly rand = Math.random;

  constructor(
    readonly center: ex.Vector,
    readonly radius: number,
  ) {
    for (let i = 0; i < COUNT; i++) {
      this.flakes.push({ pos: this.randomSpot(), vel: ex.vec(0, 0), z: 0, vz: 0, size: 2.2 + this.rand() * 2.6, life: 0, wobble: this.rand() * 10 });
    }
    this.shadowActor = new ex.Actor({ pos: center, z: 2.3 });
    this.shadowActor.graphics.use(new FlakeLayer(this, softDot('40, 60, 110'), true));
    this.flakeActor = new ex.Actor({ pos: center, z: 5.5 });
    this.flakeActor.graphics.use(new FlakeLayer(this, softDot('255, 255, 255'), false));
  }

  private randomSpot(): ex.Vector {
    const a = this.rand() * Math.PI * 2;
    const r = Math.sqrt(this.rand()) * (this.radius - 8);
    return this.center.add(ex.vec(Math.cos(a) * r, Math.sin(a) * r));
  }

  /**
   * Shake the globe. `strength` is 0..1. With `at`, the knock comes from that spot: flakes near it
   * fly hardest, away from it. Without, the whole globe sloshes round.
   */
  shake(strength: number, at?: ex.Vector) {
    const k = Math.max(0, Math.min(1, strength));
    const spin = this.rand() < 0.5 ? -1 : 1;
    for (const f of this.flakes) {
      const near = at ? Math.max(0, 1 - f.pos.distance(at) / (this.radius * 1.3)) : 1;
      const kick = k * near * (0.55 + this.rand() * 0.45);
      if (kick < 0.06) continue;
      if (f.life <= 0) {
        // A settled flake: lift it off the snow somewhere.
        f.pos = this.randomSpot();
        f.z = 0;
        f.vel = ex.vec(0, 0);
      }
      f.life = 1;
      f.vz = Math.max(f.vz, 40 + 120 * kick);
      // Round the glass, plus a puff away from the knock.
      const out = f.pos.sub(this.center);
      const swirl = out.normal().scale(spin * (40 + 130 * kick) * Math.min(1, out.magnitude / 120));
      const away = at ? f.pos.sub(at).normalize().scale(90 * kick) : ex.vec(0, 0);
      const jitter = ex.vec(this.rand() - 0.5, this.rand() - 0.5).scale(70 * kick);
      f.vel = f.vel.add(swirl).add(away).add(jitter);
    }
  }

  update(dt: number, time: number) {
    const drag = Math.exp(-AIR_DRAG * dt);
    const limit = this.radius - 6;
    for (const f of this.flakes) {
      if (f.life <= 0) continue;
      if (f.z > 0 || f.vz > 0) {
        f.vz = Math.max(-FALL_SPEED, f.vz - GRAVITY * dt);
        f.z = Math.min(MAX_HEIGHT, f.z + f.vz * dt);
        // A lazy flutter while it falls.
        const flutter = ex.vec(Math.sin(time * 1.7 + f.wobble), Math.cos(time * 1.3 + f.wobble * 1.7)).scale(6 * dt);
        f.vel = f.vel.scale(drag);
        f.pos = f.pos.add(f.vel.scale(dt)).add(flutter);
        if (f.z <= 0) {
          f.z = 0;
          f.vz = 0;
          f.vel = ex.vec(0, 0);
        }
      } else {
        f.life -= dt / LAND_FADE;
      }
      // Keep it inside the glass.
      const out = f.pos.sub(this.center);
      const d = out.magnitude;
      if (d > limit) {
        const n = out.scale(1 / d);
        f.pos = this.center.add(n.scale(limit));
        const vn = f.vel.dot(n);
        if (vn > 0) f.vel = f.vel.sub(n.scale(vn * 1.6));
      }
    }
  }

  /** How many flakes are in the air (for tests). */
  get airborne(): number {
    return this.flakes.filter((f) => f.life > 0 && f.z > 0).length;
  }
}
