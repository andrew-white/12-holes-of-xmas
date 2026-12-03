import { Vector, vec } from 'excalibur';
import type { RideDef, HoleDef, MoverDef, Point, WallDef, WallStyle, ZoneKind } from '../holes/types';
import {
  type Ball,
  applyFriction,
  collideBodies,
  collideCapsule,
  collideCircle,
  collideSegment,
  pointInPolygon,
} from '../physics';

// ---- Tuning ---------------------------------------------------------------
export const BALL_RADIUS = 11;
export const CUP_RADIUS = 17;
export const ROLLING_RESISTANCE = 140; // px/s² constant deceleration
const DRAG = 0.55; // 1/s proportional deceleration

// Floats (loose things the ball knocks about, like marshmallows in cocoa)
const FLOAT_DRAG = 1.5; // 1/s: the liquid slows them
const FLOAT_RESIST = 25; // px/s², so they do come to a stop
const FLOAT_STOP = 4; // px/s
const FLOAT_BOUNCE = { ball: 0.85, float: 0.75, wall: 0.55 }; // springy: an ornament that hits one head-on bounces back
const STOP_SPEED = 5;
const SLOW_SPEED = 30; // below this for SLOW_TIME, call it stopped (prevents endless creeping)
const SLOW_TIME = 0.8;
const LONG_ROLL = 6; // after this many seconds, extra drag ramps in so nothing orbits forever
const MAX_ROLL = 10; // hard stop (e.g. a ball pinned to an orbiting moon)
const CUP_PULL_RANGE = 24; // the cup is a tiny wormhole that tugs nearby ornaments
const CUP_PULL = 900;
// Rolling over the hole works like real golf: while the ball's center is over the hole it is
// falling. Stay over it long enough (slow, or through the middle) and it drops in; skim across
// fast and it clips the far lip, which bends its path and slows it. Slow lips rattle back in.
// No ball is too fast to notice: the faster it goes, the more of LIP_BEND the lip adds.
const CUP_FALL_GRAVITY = 3000; // px/s²
const CUP_FALL_DEPTH = 6.5; // px fallen before it's in (about 0.6 x ball radius)
export const CUP_DROP = 5000; // px/s² pull toward the cup center while over the hole (bends grazes)
export const LIP_CLIMB = 240; // outward speed (px/s) it costs to climb out over the lip
export const LIP_BEND = 0.75; // radians a full-speed ball is knocked toward the hole by an off-center hit
export const LIP_LOSS = 0.45; // share of speed the lip takes from a ball through the middle (grazes lose less)
const LIP_REACH = CUP_RADIUS + BALL_RADIUS - 1; // a ball whose body overlaps the hole clips the lip on its way past
export const LIGHT_RADIUS = 17; // stars that the ball lights by touching them
export const EYE_RADIUS = 20; // a warp's eye
const TELEPORT_RADIUS = 16;
const TELEPORT_EXIT_MIN = 170; // px/s: even a ball that trickles in comes out clear of the exit
const TELEPORT_EXIT_MAX = 650;
/** A sleigh's bed is soft: a ball rolled into it soon settles. */
const RIDE_FRICTION = 9;
/** How hard a sleigh tips the ball out when it pulls in. */
const DEPOSIT_SPEED = 240;
/** The sleigh's padded sides don't bounce the ball much. */
const RIDE_BOUNCE = 0.45; // px/s: and a slammed one comes out at a manageable pace
export const BELT_SPEED = 480; // px/s that conveyor belts run at
const BREAK_MIN_SPEED = 120;
const SMASH_SPEED = 480; // a hit this hard breaks a breakable wall outright
const SMASH_KEEP = 0.62; // share of speed a ball keeps when it breaks through

const WALL_RESTITUTION: Record<WallStyle, number> = { candy: 0.78, ribbon: 1.1, glass: 0.7, gingerbread: 0.6, gift: 0.7, blocks: 0.75, cottage: 0.6, picket: 0.55, mug: 0.6, spoon: 0.72, holly: 0.65, fur: 0.45, knit: 0.6, tinsel: 0.6 };
const ZONE_FRICTION: Record<ZoneKind, number> = { ice: 0.25, snow: 14, tape: 4.5, conveyor: 1 };

export const v = (p: Point) => vec(p[0], p[1]);

// ---- Putt power ----------------------------------------------------------
// Linear from a useful minimum, so even a short (green) drag rolls a real distance.
// Rough roll distances on normal ground: 25% ≈ 300px, 50% ≈ 650px, 100% ≈ 1500px.
const PUTT_MIN_SPEED = 120; // px/s
const PUTT_MAX_SPEED = 1300; // px/s

/** Ball launch speed for a drag power in [0, 1]. */
export function puttSpeed(power: number): number {
  return PUTT_MIN_SPEED + (PUTT_MAX_SPEED - PUTT_MIN_SPEED) * Math.max(0, Math.min(1, power));
}

export interface Pose {
  pos: Vector;
  angle: number;
}

export type WorldEvent =
  | { type: 'wall'; speed: number; style: WallStyle }
  | { type: 'bumper'; index: number; speed: number }
  | { type: 'lip'; speed: number }
  | { type: 'mover'; index: number; speed: number }
  | { type: 'float'; index: number; speed: number }
  | { type: 'crack'; wall: number }
  | { type: 'break'; wall: number }
  | { type: 'teleport'; from: Vector; to: Vector }
  | { type: 'eject'; from: Vector }
  | { type: 'deposit'; index: number }
  | { type: 'light'; index: number; left: number }
  | { type: 'lost'; reason: 'space' | 'blackhole' }
  | { type: 'glitch' }
  | { type: 'sink' }
  | { type: 'stopped' };

interface RuntimeWall {
  def: WallDef;
  style: WallStyle;
  points: Vector[];
  closed: boolean;
  restitution: number;
  hp: number;
  broken: boolean;
}

interface RuntimeWell {
  pos: Vector;
  radius: number;
  strength: number;
  core: number;
  hill: boolean;
  top: number;
  eject?: { speed: number; spin: number };
}

/**
 * Inside this distance a well pulls harder than friction can hold, so a ball
 * can't come to rest there (0 if it never overpowers friction).
 */
const WELL_EYE = 24; // inside this a well's pull eases off, so balls can settle in the middle
const HILL_DISH = 0.35; // how hard a hill's dish pulls in, as a share of its slope's push

/**
 * Push of a hill (in units of its strength) at `dist` from its middle; positive is outward.
 * The slope is half a sine wave from the dish's rim to the foot; the dish pulls gently inward.
 */
function hillSlope(radius: number, dist: number, top: number): number {
  if (dist >= radius) return 0;
  if (dist < top) return -HILL_DISH * Math.sin((Math.PI * dist) / top);
  return Math.sin((Math.PI * (dist - top)) / (radius - top));
}

/**
 * Height of a hill at `dist` from its middle, from 0 (the flat) to 1 (the dish's rim): the
 * integral of hillSlope, so the drawn hill matches the one the ball feels. The dish dips below 1.
 */
export function hillHeight(radius: number, dist: number, top = 0): number {
  if (dist >= radius) return 0;
  const span = radius - top;
  const slope = (span / Math.PI) * (1 + Math.cos((Math.PI * (Math.max(dist, top) - top)) / span));
  const dish = dist < top ? ((HILL_DISH * top) / Math.PI) * (1 + Math.cos((Math.PI * dist) / top)) : 0;
  return (slope - dish) / ((2 * span) / Math.PI);
}

export function noRestRadius(radius: number, strength: number): number {
  return strength > ROLLING_RESISTANCE ? radius * (1 - ROLLING_RESISTANCE / strength) : 0;
}

/** Where a sleigh is in its round trip: its middle, the way it's heading (docked: the way it'll leave), and whether it's docked. */
export function ridePose(def: RideDef, t: number): RidePose {
  const cycle = 2 * (def.travel + def.wait);
  const u = ((((t + (def.phase ?? 0)) % cycle) + cycle) % cycle);
  const from = v(def.from);
  const to = v(def.to);
  const out = to.sub(from).normalize();
  const ease = (x: number) => x * x * (3 - 2 * x);
  if (u < def.wait) return { pos: from, dir: out, docked: true };
  if (u < def.wait + def.travel) return { pos: from.add(to.sub(from).scale(ease((u - def.wait) / def.travel))), dir: out, docked: false };
  if (u < 2 * def.wait + def.travel) return { pos: to, dir: out.negate(), docked: true };
  return { pos: to.add(from.sub(to).scale(ease((u - 2 * def.wait - def.travel) / def.travel))), dir: out.negate(), docked: false };
}

/** The corners of a sleigh's bed at a pose. */
export function rideBed(def: RideDef, pose: RidePose): Vector[] {
  const along = vec(def.to[0] - def.from[0], def.to[1] - def.from[1]).normalize();
  const across = vec(-along.y, along.x);
  const a = along.scale(def.length / 2);
  const c = across.scale(def.width / 2);
  return [pose.pos.sub(a).sub(c), pose.pos.add(a).sub(c), pose.pos.add(a).add(c), pose.pos.sub(a).add(c)];
}

/**
 * A sleigh's sides and front, which keep a ball in its bed: only its back is open, and a docked
 * sleigh always has its back to the ice. Each wall is [from, to].
 */
export function rideWalls(def: RideDef, pose: RidePose): [Vector, Vector][] {
  const [a, b, c, d] = rideBed(def, pose); // a-b and d-c run along it; b-c is the end toward `to`
  const towardTo = pose.dir.dot(vec(def.to[0] - def.from[0], def.to[1] - def.from[1])) > 0;
  return [[a, b], [d, c], towardTo ? [b, c] : [a, d]];
}

export interface RidePose {
  pos: Vector;
  dir: Vector;
  docked: boolean;
}

export function moverPose(def: MoverDef, t: number): Pose {
  const m = def.motion;
  const phase = m.phase ?? 0;
  const turn = Math.PI * 2 * (t / m.period + phase);
  switch (m.kind) {
    case 'orbit':
      return {
        pos: vec(m.center[0] + Math.cos(turn) * m.radius, m.center[1] + Math.sin(turn) * m.radius),
        angle: turn + Math.PI / 2,
      };
    case 'line': {
      const s = (1 - Math.cos(turn)) / 2;
      return {
        pos: vec(m.from[0] + (m.to[0] - m.from[0]) * s, m.from[1] + (m.to[1] - m.from[1]) * s),
        angle: Math.atan2(m.to[1] - m.from[1], m.to[0] - m.from[0]),
      };
    }
    case 'spin':
      return { pos: v(m.center), angle: turn };
  }
}

export function capsuleEnds(pose: Pose, halfLength: number): [Vector, Vector] {
  const d = vec(Math.cos(pose.angle) * halfLength, Math.sin(pose.angle) * halfLength);
  return [pose.pos.sub(d), pose.pos.add(d)];
}

/**
 * The simulated course: geometry, moving parts, forces and rules.
 * Knows nothing about rendering; the scene turns WorldEvents into visuals and sound.
 */
export class CourseWorld {
  readonly hole: HoleDef;
  time = 0;
  readonly ground: Vector[][];
  readonly walls: RuntimeWall[] = [];
  readonly bumpers: { pos: Vector; radius: number; restitution: number }[];
  readonly zones: { kind: ZoneKind; poly: Vector[]; friction: number; force: Vector }[];
  readonly staticWells: RuntimeWell[];
  readonly bridges: { poly: Vector[]; period: number; on: number; phase: number; cup: Vector | null }[];
  readonly teleporters: { a: Vector; b: Vector; aOut: Vector | null; bOut: Vector | null }[];
  /** Where the cup is now (it can move between lit platforms). */
  cup: Vector;
  readonly rides: RideDef[];
  ridePoses: RidePose[] = [];
  private prevRidePoses: RidePose[] = [];
  /** Sleighs that pulled in this frame. */
  private arrivals = new Set<number>();
  /** The sleigh that just tipped the ball out: its soft bed doesn't hold the ball back on the way out. */
  private tippedFrom: number | null = null;
  readonly lights: { pos: Vector; lit: boolean }[];
  poses: Pose[] = [];
  private prevPoses: Pose[] = [];
  /** Loose floating bodies, where they are now (they stay put between putts). */
  floats: (Ball & { mass: number })[] = [];
  private frameDt = 1 / 60;
  private teleportLock: Vector | null = null;
  private slowTime = 0;
  private rollTime = 0;
  private overCupTime = 0;
  /** The ball already clipped the lip on this pass over the hole. */
  private lipClipped = false;
  /** The warp that just flung the ball out; it stops pulling until the ball is clear of it. */
  private ejectedFrom: RuntimeWell | null = null;

  constructor(hole: HoleDef) {
    this.hole = hole;
    this.cup = v(hole.cup);
    this.lights = (hole.lights ?? []).map((p) => ({ pos: v(p), lit: false }));
    this.ground = hole.ground.map((poly) => poly.map(v));

    if (hole.enclose !== false) {
      for (const poly of this.ground) {
        this.walls.push(this.makeWall({ points: [], closed: true }, poly));
      }
    }
    for (const w of hole.walls ?? []) this.walls.push(this.makeWall(w, w.points.map(v)));

    this.bumpers = (hole.bumpers ?? []).map((b) => ({ pos: v(b.pos), radius: b.radius, restitution: b.restitution ?? 1.15 }));
    this.zones = (hole.zones ?? []).map((z) => ({
      kind: z.kind,
      poly: z.poly.map(v),
      friction: z.friction ?? ZONE_FRICTION[z.kind],
      force: z.force ? v(z.force) : Vector.Zero,
    }));
    this.staticWells = (hole.wells ?? []).map((w) => ({ pos: v(w.pos), radius: w.radius, strength: w.strength, core: w.core ?? 0, hill: !!w.hill, top: w.top ?? 0, eject: w.eject }));
    this.bridges = (hole.bridges ?? []).map((b) => ({ poly: b.poly.map(v), period: b.period, on: b.on, phase: b.phase ?? 0, cup: b.cup ? v(b.cup) : null }));
    this.rides = hole.rides ?? [];
    const facing = (deg?: number) => (deg === undefined ? null : vec(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)));
    this.teleporters = (hole.teleporters ?? []).map((t) => ({ a: v(t.a), b: v(t.b), aOut: facing(t.aOut), bOut: facing(t.bOut) }));

    this.reset();
  }

  private makeWall(def: WallDef, points: Vector[]): RuntimeWall {
    const style = def.style ?? (def.breakable ? 'gingerbread' : 'candy');
    return {
      def,
      style,
      points,
      closed: !!(def.closed || def.fill),
      restitution: def.restitution ?? WALL_RESTITUTION[style],
      hp: def.breakable ?? Infinity,
      broken: false,
    };
  }

  /** Call when a putt starts. */
  startRoll() {
    this.slowTime = 0;
    this.rollTime = 0;
    this.overCupTime = 0;
    this.lipClipped = false;
    this.ejectedFrom = null;
  }

  reset() {
    this.time = 0;
    this.rollTime = 0;
    this.overCupTime = 0;
    this.lipClipped = false;
    this.ejectedFrom = null;
    this.teleportLock = null;
    this.slowTime = 0;
    for (const l of this.lights) l.lit = false;
    for (const w of this.walls) {
      w.broken = false;
      w.hp = w.def.breakable ?? Infinity;
    }
    this.poses = (this.hole.movers ?? []).map((m) => moverPose(m, 0));
    this.prevPoses = this.poses;
    this.floats = (this.hole.floats ?? []).map((f) => ({ pos: v(f.pos), vel: vec(0, 0), radius: f.radius, mass: f.mass ?? 1.5 }));
    this.ridePoses = this.rides.map((r) => ridePose(r, 0));
    this.prevRidePoses = this.ridePoses;
    this.arrivals.clear();
    this.tippedFrom = null;
    this.moveCup();
  }

  /** Advance the clock and move the moving parts. Call once per frame. */
  advance(dt: number) {
    this.time += dt;
    this.frameDt = Math.max(dt, 1e-4);
    this.prevPoses = this.poses;
    this.poses = (this.hole.movers ?? []).map((m) => moverPose(m, this.time));
    this.prevRidePoses = this.ridePoses;
    this.ridePoses = this.rides.map((r) => ridePose(r, this.time));
    this.arrivals.clear();
    this.ridePoses.forEach((p, i) => {
      if (p.docked && !this.prevRidePoses[i].docked) this.arrivals.add(i);
    });
    this.moveFloats(dt);
    this.moveCup();
  }

  /** On a hole whose cup moves between platforms, it's in whichever one is lit. */
  private moveCup() {
    this.bridges.forEach((b, i) => {
      if (b.cup && this.bridgeActive(i)) this.cup = b.cup;
    });
  }

  /** The sleigh beds where they are now. */
  rideBeds(): Vector[][] {
    return this.rides.map((r, i) => rideBed(r, this.ridePoses[i]));
  }

  /**
   * A ball in a sleigh's bed goes along with it; when the sleigh pulls in, the ball is tipped out
   * ahead of it. Returns the sleigh that tipped it out, if one did.
   */
  private ride(ball: Ball): number | null {
    if (this.tippedFrom !== null && !pointInPolygon(ball.pos, rideBed(this.rides[this.tippedFrom], this.ridePoses[this.tippedFrom]))) {
      this.tippedFrom = null;
    }
    for (let i = 0; i < this.rides.length; i++) {
      if (i === this.tippedFrom) continue;
      const was = rideBed(this.rides[i], this.prevRidePoses[i]);
      if (!pointInPolygon(ball.pos, was)) continue;
      ball.pos = ball.pos.add(this.ridePoses[i].pos.sub(this.prevRidePoses[i].pos));
      if (this.arrivals.has(i)) {
        ball.vel = this.prevRidePoses[i].dir.scale(DEPOSIT_SPEED);
        this.tippedFrom = i;
        return i;
      }
      return null;
    }
    return null;
  }

  /** Floats slide, bounce off walls and each other, and slow to a stop. */
  private moveFloats(dt: number) {
    const fastest = this.floats.reduce((m, f) => Math.max(m, f.vel.magnitude), 0);
    if (fastest === 0) return;
    const steps = Math.min(20, Math.max(1, Math.ceil((fastest * dt) / 6)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const f of this.floats) f.pos = f.pos.add(f.vel.scale(h));
      for (const f of this.floats) {
        for (const w of this.walls) {
          if (w.broken) continue;
          const n = w.points.length;
          for (let k = 0; k < (w.closed ? n : n - 1); k++) collideSegment(f, w.points[k], w.points[(k + 1) % n], FLOAT_BOUNCE.wall);
        }
        for (const b of this.bumpers) collideCircle(f, b.pos, b.radius, b.restitution);
      }
      for (let i = 0; i < this.floats.length; i++) {
        for (let j = i + 1; j < this.floats.length; j++) {
          const a = this.floats[i];
          const b = this.floats[j];
          collideBodies(a, b, a.mass, b.mass, FLOAT_BOUNCE.float);
        }
      }
    }
    for (const f of this.floats) {
      f.vel = applyFriction(f.vel, dt, FLOAT_RESIST, FLOAT_DRAG);
      if (f.vel.magnitude < FLOAT_STOP) f.vel = vec(0, 0);
    }
  }

  /** The ball against every float. Records the hardest hit on each in `hits`. */
  private collideFloats(ball: Ball, hits: Map<number, number>) {
    this.floats.forEach((f, i) => {
      const hit = collideBodies(ball, f, 1, f.mass, FLOAT_BOUNCE.ball);
      if (hit > 0) hits.set(i, Math.max(hits.get(i) ?? 0, hit));
    });
  }

  // ---- Queries -----------------------------------------------------------

  bridgePhase(i: number): number {
    const b = this.bridges[i];
    return (((this.time / b.period + b.phase) % 1) + 1) % 1;
  }

  bridgeActive(i: number): boolean {
    return this.bridgePhase(i) < this.bridges[i].on;
  }

  /** Seconds until an active bridge switches off (Infinity if inactive). */
  bridgeTimeLeft(i: number): number {
    const p = this.bridgePhase(i);
    const b = this.bridges[i];
    return p < b.on ? (b.on - p) * b.period : Infinity;
  }

  onGround(p: Vector): boolean {
    if (this.ground.some((poly) => pointInPolygon(p, poly))) return true;
    if (this.bridges.some((b, i) => this.bridgeActive(i) && pointInPolygon(p, b.poly))) return true;
    return this.rides.some((r, i) => pointInPolygon(p, rideBed(r, this.ridePoses[i])));
  }

  /** On the fixed ground (not a bridge or a sleigh that might not be there later)? */
  onSolidGround(p: Vector): boolean {
    return this.ground.some((poly) => pointInPolygon(p, poly));
  }

  wells(): RuntimeWell[] {
    const out = [...this.staticWells];
    (this.hole.movers ?? []).forEach((m, i) => {
      if (m.well) out.push({ pos: this.poses[i].pos, radius: m.well.radius, strength: m.well.strength, core: 0, hill: false, top: 0 });
    });
    return out;
  }

  /** The cup is shut until every star is lit. */
  get cupOpen(): boolean {
    if (this.bridges.some((b) => b.cup) && !this.bridges.some((b, i) => b.cup && this.bridgeActive(i))) return false;
    return this.lights.every((l) => l.lit);
  }

  /** Is this point inside a solid block (a filled wall that's still standing)? */
  insideWall(p: Vector): boolean {
    return this.walls.some((w) => !w.broken && w.def.fill && pointInPolygon(p, w.points));
  }

  /** Is this point in a snowdrift? */
  inSnow(p: Vector): boolean {
    return this.zones.some((z) => z.kind === 'snow' && pointInPolygon(p, z.poly));
  }

  /** Total acceleration and friction multiplier at a point, for a ball moving at `vel`. */
  forceAt(p: Vector, vel = Vector.Zero): { acc: Vector; friction: number } {
    let acc = Vector.Zero;
    let friction = this.hole.friction ?? 1;
    if (this.rides.some((r, i) => i !== this.tippedFrom && pointInPolygon(p, rideBed(r, this.ridePoses[i])))) friction *= RIDE_FRICTION;
    for (const z of this.zones) {
      if (pointInPolygon(p, z.poly)) {
        friction *= z.friction;
        // A belt drags the ball up to its own speed, and no faster.
        const keepingUp = z.kind === 'conveyor' && vel.dot(z.force) >= BELT_SPEED * z.force.magnitude;
        if (!keepingUp) acc = acc.add(z.force);
      }
    }
    for (const w of this.wells()) {
      const d = w.pos.sub(p);
      const dist = d.magnitude;
      if (dist < w.radius && dist > 1e-3) {
        // Wells fall off linearly to the edge (softened at the very center so balls can settle); hills are rounded.
        if (w === this.ejectedFrom) continue; // it's being flung clear
        const mag = w.hill
          ? w.strength * hillSlope(w.radius, dist, w.top)
          : w.strength * (1 - dist / w.radius) * Math.min(1, dist / WELL_EYE);
        acc = acc.add(d.scale(mag / dist));
      }
    }
    const toCup = this.cup.sub(p);
    const cupDist = toCup.magnitude;
    if (this.cupOpen && cupDist < CUP_RADIUS + CUP_PULL_RANGE && cupDist > 1e-3) {
      acc = acc.add(toCup.scale((CUP_PULL * (1 - cupDist / (CUP_RADIUS + CUP_PULL_RANGE))) / cupDist));
    }
    return { acc, friction };
  }

  private moverSurfaceVel(i: number, p: Vector): Vector {
    const now = this.poses[i];
    const prev = this.prevPoses[i];
    const local = p.sub(now.pos).rotate(-now.angle);
    const prevWorld = local.rotate(prev.angle).add(prev.pos);
    return p.sub(prevWorld).scale(1 / this.frameDt);
  }

  private collideMovers(ball: Ball, events: WorldEvent[]) {
    (this.hole.movers ?? []).forEach((m, i) => {
      const pose = this.poses[i];
      const e = m.restitution ?? 0.9;
      let hit = 0;
      if (m.shape.kind === 'circle') {
        hit = collideCircle(ball, pose.pos, m.shape.radius, e, this.moverSurfaceVel(i, ball.pos));
      } else {
        const [a, b] = capsuleEnds(pose, m.shape.halfLength);
        hit = collideCapsule(ball, a, b, m.shape.radius, e, (p) => this.moverSurfaceVel(i, p));
      }
      if (hit > 0) events.push({ type: 'mover', index: i, speed: hit });
    });
  }

  // ---- Simulation --------------------------------------------------------

  /**
   * While the ball sits still: moving parts can still shove it, and a bridge
   * can vanish from under it.
   */
  stepResting(ball: Ball): WorldEvent[] {
    const events: WorldEvent[] = [];
    const tipped = this.ride(ball);
    if (tipped !== null) events.push({ type: 'deposit', index: tipped });
    this.collideMovers(ball, events);
    const floatHits = new Map<number, number>();
    this.collideFloats(ball, floatHits);
    floatHits.forEach((speed, index) => events.push({ type: 'float', index, speed }));
    if (!this.onGround(ball.pos)) events.push({ type: 'lost', reason: 'space' });
    return events;
  }

  /**
   * Over-the-hole physics for one substep.
   * Returns 'in' when the ball has dropped, otherwise how hard it hit the lip (0 if it didn't).
   */
  private cupRim(ball: Ball, wasOverCup: boolean, wasClosing: boolean, h: number): number | 'in' {
    if (!this.cupOpen) return 0;
    const out = ball.pos.sub(this.cup);
    const d = out.magnitude;
    if (this.lipClipped) {
      // Hopping off the lip: it's clear of the hole until it lands beyond it.
      this.overCupTime = 0;
      if (d > LIP_REACH) this.lipClipped = false;
      return 0;
    }
    if (d < CUP_RADIUS) {
      // Over the hole: it's falling, and it gets tipped toward the middle.
      this.overCupTime += h;
      if (0.5 * CUP_FALL_GRAVITY * this.overCupTime ** 2 > CUP_FALL_DEPTH) return 'in';
      if (d > 1e-3) ball.vel = ball.vel.sub(out.scale((CUP_DROP * h) / d));
      return 0;
    }
    this.overCupTime = 0;
    if (!wasOverCup) return this.clipLip(ball, out, d, wasClosing);
    // Crossing back over the rim: it has to climb the lip.
    const n = out.scale(1 / d);
    const vn = ball.vel.dot(n);
    const vt = ball.vel.sub(n.scale(vn));
    if (vn > LIP_CLIMB) {
      ball.vel = vt.scale(0.95).add(n.scale(Math.sqrt(vn * vn - LIP_CLIMB * LIP_CLIMB)));
      this.lipClipped = true;
      // Which side of the hole it passed on: -1..1 across the cup, 0 through the middle.
      const speed = ball.vel.magnitude;
      const side = (ball.vel.x * -out.y - ball.vel.y * -out.x) / (speed * CUP_RADIUS);
      const depth = Math.sqrt(Math.max(0, 1 - side * side)); // how squarely it crossed
      const fast = Math.min(1, Math.max(0, (speed - 350) / 350));
      const offCenter = Math.max(-1, Math.min(1, side * 2.2));
      ball.vel = ball.vel
        .rotate(LIP_BEND * fast * offCenter * (0.4 + 0.6 * depth))
        .scale(1 - LIP_LOSS * (0.4 + 0.6 * depth));
    } else {
      // Not enough to get out: it knocks off the far lip and rattles back in.
      ball.pos = this.cup.add(n.scale(CUP_RADIUS - 0.5));
      ball.vel = vt.scale(0.85).sub(n.scale(Math.max(0, vn) * 0.4));
    }
    return Math.max(vn, 1);
  }

  /**
   * A fast ball passing beside the hole, close enough that its body hangs over the edge, catches
   * the lip at its closest point: the deeper the overlap, the more it bends toward the hole.
   */
  private clipLip(ball: Ball, out: Vector, d: number, wasClosing: boolean): number {
    if (d >= LIP_REACH || !wasClosing || out.dot(ball.vel) < 0) return 0;
    const speed = ball.vel.magnitude;
    if (speed < 350) return 0;
    const fast = Math.min(1, (speed - 250) / 250);
    this.lipClipped = true;
    const overlap = (LIP_REACH - d) / (LIP_REACH - CUP_RADIUS);
    const side = Math.sign(ball.vel.x * -out.y - ball.vel.y * -out.x);
    ball.vel = ball.vel.rotate(side * fast * (0.12 + 0.55 * overlap)).scale(1 - fast * (0.08 + 0.3 * overlap));
    return speed * (0.4 + 0.6 * overlap);
  }

  step(ball: Ball, dt: number): WorldEvent[] {
    const events: WorldEvent[] = [];
    const tipped = this.ride(ball);
    if (tipped !== null) {
      events.push({ type: 'deposit', index: tipped });
      this.rollTime = 0;
      this.slowTime = 0;
    }
    const { acc, friction } = this.forceAt(ball.pos, ball.vel);
    ball.vel = ball.vel.add(acc.scale(dt));

    const speed = ball.vel.magnitude;
    // Sub-step so a fast ball can never skip through a thin wall.
    const steps = Math.min(40, Math.max(1, Math.ceil((speed * dt) / (BALL_RADIUS * 0.4))));
    const h = dt / steps;
    let wallHit = 0;
    let wallStyle: WallStyle = 'candy';
    const bumperHits = new Map<number, number>();
    const floatHits = new Map<number, number>();
    const cracked = new Set<number>(); // walls already damaged this step

    let lipHit = 0;

    for (let s = 0; s < steps; s++) {
      const wasOverCup = ball.pos.distance(this.cup) < CUP_RADIUS;
      const wasClosing = ball.pos.sub(this.cup).dot(ball.vel) < 0;
      ball.pos = ball.pos.add(ball.vel.scale(h));
      const rim = this.cupRim(ball, wasOverCup, wasClosing, h);
      if (rim === 'in') {
        events.push({ type: 'sink' });
        return events;
      }
      lipHit = Math.max(lipHit, rim);

      this.lights.forEach((l, index) => {
        if (l.lit || ball.pos.distance(l.pos) > LIGHT_RADIUS + BALL_RADIUS) return;
        l.lit = true;
        events.push({ type: 'light', index, left: this.lights.filter((o) => !o.lit).length });
      });

      this.walls.forEach((w, wi) => {
        if (w.broken) return;
        const n = w.points.length;
        const segCount = w.closed ? n : n - 1;
        const velBefore = ball.vel;
        let hardest = 0;
        for (let k = 0; k < segCount; k++) {
          const hit = collideSegment(ball, w.points[k], w.points[(k + 1) % n], w.restitution);
          if (hit > 0) {
            hardest = Math.max(hardest, hit);
            if (hit > wallHit) {
              wallHit = hit;
              wallStyle = w.style;
            }
          }
        }
        if (!w.def.breakable || hardest < BREAK_MIN_SPEED || cracked.has(wi)) return;
        cracked.add(wi);
        w.hp -= hardest >= SMASH_SPEED ? w.hp : 1;
        if (w.hp <= 0) {
          // Through it goes, slower but still on line.
          w.broken = true;
          ball.vel = velBefore.scale(SMASH_KEEP);
          events.push({ type: 'break', wall: wi });
        } else {
          events.push({ type: 'crack', wall: wi });
        }
      });

      this.bumpers.forEach((b, bi) => {
        const hit = collideCircle(ball, b.pos, b.radius, b.restitution);
        if (hit > 0) bumperHits.set(bi, Math.max(bumperHits.get(bi) ?? 0, hit));
      });

      this.rides.forEach((r, ri) => {
        for (const [a, b] of rideWalls(r, this.ridePoses[ri])) {
          const hit = collideSegment(ball, a, b, RIDE_BOUNCE);
          if (hit > wallHit) {
            wallHit = hit;
            wallStyle = 'fur';
          }
        }
      });
      this.collideMovers(ball, events);
      this.collideFloats(ball, floatHits);
    }

    if (wallHit > 0) events.push({ type: 'wall', speed: wallHit, style: wallStyle });
    if (lipHit > 0) events.push({ type: 'lip', speed: lipHit });
    bumperHits.forEach((speed, index) => events.push({ type: 'bumper', index, speed }));
    floatHits.forEach((speed, index) => events.push({ type: 'float', index, speed }));
    // Warps
    if (this.ejectedFrom && ball.pos.distance(this.ejectedFrom.pos) > this.ejectedFrom.radius) this.ejectedFrom = null;
    for (const w of this.staticWells) {
      if (!w.eject || w === this.ejectedFrom || ball.pos.distance(w.pos) > EYE_RADIUS) continue;
      const angle = this.time * w.eject.spin;
      ball.pos = w.pos.clone();
      ball.vel = vec(Math.cos(angle), Math.sin(angle)).scale(w.eject.speed);
      this.ejectedFrom = w;
      events.push({ type: 'eject', from: w.pos });
    }

    // Chimneys
    if (this.teleportLock && ball.pos.distance(this.teleportLock) > TELEPORT_RADIUS + BALL_RADIUS + 4) {
      this.teleportLock = null;
    }
    for (const t of this.teleporters) {
      for (const [from, to, out] of [
        [t.a, t.b, t.bOut],
        [t.b, t.a, t.aOut],
      ] as const) {
        if (this.teleportLock !== from && ball.pos.distance(from) < TELEPORT_RADIUS) {
          ball.pos = to.clone();
          if (out) ball.vel = out.scale(Math.min(TELEPORT_EXIT_MAX, Math.max(TELEPORT_EXIT_MIN, ball.vel.magnitude)));
          this.teleportLock = to;
          events.push({ type: 'teleport', from, to });
          break;
        }
      }
    }

    // A ball that comes to (nearly) a stop over the hole is in, too.
    if (this.cupOpen && ball.pos.distance(this.cup) < CUP_RADIUS && ball.vel.magnitude < 120) {
      events.push({ type: 'sink' });
      return events;
    }

    // Hazards
    if (this.staticWells.some((w) => w.core > 0 && ball.pos.distance(w.pos) < w.core)) {
      events.push({ type: 'lost', reason: 'blackhole' });
      return events;
    }
    if (!this.onGround(ball.pos)) {
      events.push({ type: 'lost', reason: 'space' });
      return events;
    }
    if (this.insideWall(ball.pos)) {
      events.push({ type: 'glitch' });
      return events;
    }

    // Friction and stopping
    const resist = ROLLING_RESISTANCE * friction;
    this.rollTime += dt;
    const extraDrag = Math.max(0, this.rollTime - LONG_ROLL) * 0.6;
    ball.vel = applyFriction(ball.vel, dt, resist, DRAG * Math.min(1, friction) + extraDrag);
    const after = ball.vel.magnitude;
    this.slowTime = after < SLOW_SPEED ? this.slowTime + dt : 0;
    if ((after < STOP_SPEED && acc.magnitude < resist) || this.slowTime > SLOW_TIME || this.rollTime > MAX_ROLL) {
      ball.vel = vec(0, 0);
      this.slowTime = 0;
      events.push({ type: 'stopped' });
    }
    return events;
  }
}
