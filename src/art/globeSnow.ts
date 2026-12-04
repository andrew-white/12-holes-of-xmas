import * as ex from 'excalibur';

/**
 * Snow inside a snow globe. Every knock (a putt, a hit on a wall) throws flakes up off the ground
 * and sets the water swirling, which carries them round the globe; then they drift back down and
 * settle, ready to be thrown up fresh by the next putt.
 *
 * The view is top-down, so a flake's height shows as the gap between it and its shadow (light
 * comes from the upper left, like everywhere else in the game).
 */

const COUNT = 260;
const GRAVITY = 26; // px/s² pulling flakes down
const FALL_SPEED = 24; // px/s terminal fall: snow drifts down, it doesn't drop
const AIR_DRAG = 0.7; // 1/s on sideways motion
const MAX_HEIGHT = 80;
const LAND_FADE = 1; // seconds a landed flake takes to melt into the snow
const SHADOW = ex.vec(0.45, 0.6); // shadow offset per px of height
/**
 * The water in the globe swirls round as a whole, and the flakes are carried along in it, so they
 * circle the middle rather than being flung out to the glass. A shake sets it spinning (rad/s, for
 * a full shake), and the spin dies away.
 */
const SPIN_KICK = 1.1;
const SPIN_DECAY = 0.45; // 1/s
/**
 * Flakes lag behind the water a little and would drift out to the glass; this much of the water's
 * inward pull (as a fraction of what a perfect circle needs) holds them in the swirl.
 */
const SWIRL_PULL = 0.4;
/** Near the glass the water sloshes back off it (px/s² at the glass). */
const RETURN_FLOW = 30;
const RETURN_FROM = 0.8; // fraction of the radius where that starts
/** How far a putt carries each flake toward a random new spot (1 = all the way, for a full shake). */
const CHURN = 0.9;
const GLASS_GRIP = 0.6; // how much sliding speed a flake keeps when it brushes the glass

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
  /** How fast the water's swirling, in rad/s (the sign is the direction). */
  private spin = 0;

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
    // Set the water swirling: a big shake can swing it either way, a knock just nudges it.
    const dir = this.rand() < 0.5 ? -1 : 1;
    this.spin += dir * SPIN_KICK * k * (at ? 0.35 : 1);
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
      // A puff away from the knock, and a little scatter.
      const away = at ? f.pos.sub(at).normalize().scale(90 * kick) : ex.vec(0, 0);
      const jitter = ex.vec(this.rand() - 0.5, this.rand() - 0.5).scale(70 * kick);
      // A whole-globe shake churns the water: each flake is carried off toward somewhere new, so
      // the snow spreads through the globe again instead of staying where the last shake left it.
      const churn = at ? ex.vec(0, 0) : this.randomSpot().sub(f.pos).scale(AIR_DRAG * CHURN * kick);
      f.vel = f.vel.add(away).add(jitter).add(churn);
    }
  }

  update(dt: number, time: number) {
    const drag = Math.exp(-AIR_DRAG * dt);
    const limit = this.radius - 6;
    this.spin *= Math.exp(-SPIN_DECAY * dt);
    for (const f of this.flakes) {
      if (f.life <= 0) continue;
      if (f.z > 0 || f.vz > 0) {
        f.vz = Math.max(-FALL_SPEED, f.vz - GRAVITY * dt);
        f.z = f.z + f.vz * dt;
        if (f.z >= MAX_HEIGHT) {
          // Thrown to the top of the globe: start drifting down from there, rather than hanging
          // at the top until the throw wears off.
          f.z = MAX_HEIGHT;
          f.vz = Math.min(f.vz, 0);
        }
        // A lazy flutter while it falls.
        const flutter = ex.vec(Math.sin(time * 1.7 + f.wobble), Math.cos(time * 1.3 + f.wobble * 1.7)).scale(6 * dt);
        // Carried along by the swirling water, and washed back off the glass
        const out = f.pos.sub(this.center);
        const water = ex.vec(-out.y, out.x).scale(this.spin);
        f.vel = water.add(f.vel.sub(water).scale(drag));
        // The water's own pull toward the middle, which keeps a swirl going round instead of out
        f.vel = f.vel.sub(out.scale(SWIRL_PULL * this.spin * this.spin * dt));
        const d = out.magnitude;
        const reach = (d / limit - RETURN_FROM) / (1 - RETURN_FROM);
        if (reach > 0) f.vel = f.vel.sub(out.scale((RETURN_FLOW * reach * reach * dt) / d));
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
        if (vn > 0) {
          // Bounce off softly, and lose some of the slide along the glass
          const slide = f.vel.sub(n.scale(vn));
          f.vel = slide.scale(GLASS_GRIP).sub(n.scale(vn * 0.6));
        }
      }
    }
  }

  /** How many flakes are in the air (for tests). */
  get airborne(): number {
    return this.flakes.filter((f) => f.life > 0 && f.z > 0).length;
  }
}
