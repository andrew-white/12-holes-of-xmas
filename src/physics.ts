import { Vector, vec } from 'excalibur';

/**
 * Golf-ball physics, done by hand rather than with Excalibur's collision
 * solver. Putting lives or dies on exact, predictable bounces, so we use
 * swept sub-stepping against line segments, circles and capsules with
 * explicit restitution. Excalibur still handles rendering, input, scenes
 * and actions.
 */

export interface Ball {
  pos: Vector;
  vel: Vector;
  radius: number;
}

export function closestPointOnSegment(p: Vector, a: Vector, b: Vector): Vector {
  const ab = b.sub(a);
  const lenSq = ab.dot(ab);
  if (lenSq === 0) return a;
  const t = Math.max(0, Math.min(1, p.sub(a).dot(ab) / lenSq));
  return a.add(ab.scale(t));
}

/**
 * Push the ball out of a surface point and bounce it.
 * `surfaceVel` is how fast the surface itself is moving (for moving obstacles).
 * Returns the impact speed along the normal (0 if no impact).
 */
export function resolveContact(
  ball: Ball,
  contact: Vector,
  minDist: number,
  restitution: number,
  surfaceVel: Vector = Vector.Zero,
): number {
  const d = ball.pos.sub(contact);
  const dist = d.magnitude;
  if (dist >= minDist || dist < 1e-6) return 0;
  const n = d.scale(1 / dist);
  ball.pos = contact.add(n.scale(minDist));
  const rel = ball.vel.sub(surfaceVel);
  const vn = rel.dot(n);
  if (vn >= 0) return 0;
  ball.vel = ball.vel.sub(n.scale((1 + restitution) * vn));
  return -vn;
}

export function collideSegment(ball: Ball, a: Vector, b: Vector, restitution: number, thickness = 0): number {
  const c = closestPointOnSegment(ball.pos, a, b);
  return resolveContact(ball, c, ball.radius + thickness, restitution);
}

export function collideCircle(ball: Ball, center: Vector, radius: number, restitution: number, surfaceVel?: Vector): number {
  return resolveContact(ball, center, ball.radius + radius, restitution, surfaceVel);
}

/** Capsule = segment a-b inflated by `radius`. */
export function collideCapsule(
  ball: Ball,
  a: Vector,
  b: Vector,
  radius: number,
  restitution: number,
  surfaceVelAt?: (p: Vector) => Vector,
): number {
  const c = closestPointOnSegment(ball.pos, a, b);
  return resolveContact(ball, c, ball.radius + radius, restitution, surfaceVelAt ? surfaceVelAt(c) : undefined);
}

/** Even-odd point-in-polygon test. */
export function pointInPolygon(p: Vector, poly: Vector[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** Slow a velocity by rolling resistance (constant) plus drag (proportional). */
export function applyFriction(vel: Vector, dt: number, rolling: number, drag: number): Vector {
  const speed = vel.magnitude;
  if (speed === 0) return vel;
  const next = Math.max(0, speed - (rolling + drag * speed) * dt);
  return next === 0 ? vec(0, 0) : vel.scale(next / speed);
}

/**
 * Two loose round bodies bumping: push them apart and bounce them, sharing the push by mass.
 * Returns the impact speed along the line between them (0 if they weren't closing).
 */
export function collideBodies(a: Ball, b: Ball, massA: number, massB: number, restitution: number): number {
  const d = a.pos.sub(b.pos);
  const dist = d.magnitude;
  const min = a.radius + b.radius;
  if (dist >= min || dist < 1e-6) return 0;
  const n = d.scale(1 / dist);
  const share = 1 / massA + 1 / massB;
  const overlap = min - dist;
  a.pos = a.pos.add(n.scale((overlap * (1 / massA)) / share));
  b.pos = b.pos.sub(n.scale((overlap * (1 / massB)) / share));
  const vn = a.vel.sub(b.vel).dot(n);
  if (vn >= 0) return 0;
  const j = (-(1 + restitution) * vn) / share;
  a.vel = a.vel.add(n.scale(j / massA));
  b.vel = b.vel.sub(n.scale(j / massB));
  return -vn;
}
