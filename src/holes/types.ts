/**
 * A hole is pure data. One generic HoleScene reads it and builds the course,
 * so new planets are mostly new HoleDef objects.
 *
 * All coordinates are world pixels on a 1280x720 play field. Keep the
 * top-left corner (x < 330, y < 100) clear; the HUD lives there.
 */
export type Point = [number, number];

export type SurfacePattern = 'stripes' | 'dots' | 'speckle' | 'bricks' | 'bands' | 'grid' | 'planks';

export interface PlanetTheme {
  /** Main fairway fill. */
  surface: string;
  /** Secondary color for the surface pattern. */
  surfaceAccent: string;
  pattern: SurfacePattern;
  /** Wall colors, drawn as alternating dashes (candy-cane style). */
  wallA: string;
  wallB: string;
  /** Glow around the course so it reads against space. */
  glow: string;
  /** Planet ornament on the map gets a ring (Saturn style). */
  ringed?: boolean;
}

export type WallStyle = 'candy' | 'ribbon' | 'glass' | 'gingerbread' | 'gift' | 'blocks' | 'cottage' | 'picket' | 'mug' | 'spoon' | 'holly' | 'fur' | 'knit' | 'tinsel';

export interface WallDef {
  points: Point[];
  /** Join last point back to first. Default false (open polyline). */
  closed?: boolean;
  /** Draw as a solid filled block (implies closed). */
  fill?: boolean;
  style?: WallStyle;
  /** What a wall of toy blocks spells; for a cottage, a seed for its colors. */
  label?: string;
  /** Bounciness. Default 0.78; ribbon walls default to 1.1. */
  restitution?: number;
  /** If set, the wall breaks after this many solid hits. A hard enough hit smashes straight through. */
  breakable?: number;
}

export interface Bumper {
  pos: Point;
  radius: number;
  /** >1 adds energy. Default 1.15. */
  restitution?: number;
  art?: 'peppermint' | 'gumdrop' | 'house' | 'snowman' | 'top' | 'gear' | 'berries' | 'pole' | 'bauble';
}

export type ZoneKind = 'ice' | 'snow' | 'tape' | 'conveyor';

/** A patch of surface that changes friction and/or pushes the ball. */
export interface ZoneDef {
  poly: Point[];
  kind: ZoneKind;
  /** Friction multiplier. Defaults: ice 0.25, snow 14, tape 4.5, others 1. */
  friction?: number;
  /** Push in px/s². A conveyor stops pushing once the ball keeps up with the belt. Otherwise keep it below ~140 if the ball should be able to rest here. */
  force?: Point;
}

export interface WellDef {
  pos: Point;
  /** Range of influence. */
  radius: number;
  /** Pull in px/s² (negative pushes away, i.e. a hill). */
  strength: number;
  /** A rounded hill (with a negative strength): gentle at the foot, steepest halfway up, easing over the shoulder. `strength` is the steepest push. */
  hill?: boolean;
  /** For a hill: the radius of a shallow dish on top, where a ball that only just makes it up comes to rest. */
  top?: number;
  /** A ball that reaches the eye is flung out at `speed`, in a direction turning at `spin` rad/s. */
  eject?: { speed: number; spin: number };
  /** Inside this radius the ornament is lost (black hole event horizon). */
  core?: number;
  art: 'warp' | 'mound' | 'blackhole';
}

export type MoverMotion =
  | { kind: 'orbit'; center: Point; radius: number; period: number; phase?: number }
  | { kind: 'line'; from: Point; to: Point; period: number; phase?: number }
  | { kind: 'spin'; center: Point; period: number; phase?: number };

export interface MoverDef {
  shape: { kind: 'circle'; radius: number } | { kind: 'capsule'; halfLength: number; radius: number };
  motion: MoverMotion;
  art: 'drum' | 'coal' | 'moon' | 'sleigh' | 'comet';
  restitution?: number;
  /** A gravity well that travels with the mover. */
  well?: { radius: number; strength: number };
}

/**
 * Something floating loose on the course that the ball can knock about, like a billiard ball. It
 * slides until the drag of whatever it floats in stops it, and bounces off walls and other floats.
 */
export interface FloatDef {
  pos: Point;
  radius: number;
  /** Relative to the ornament's 1. Default 1.5. */
  mass?: number;
  art: 'marshmallow';
}

/** Two linked chimneys. Roll into one, pop out of the other with the same velocity. */
export interface TeleporterDef {
  a: Point;
  b: Point;
  /**
   * Which way each end faces, in degrees (0 = right, 90 = down). A ball always comes out of the
   * far end's front, at the speed it went in (within limits). Without a facing it keeps going the way it was.
   */
  aOut?: number;
  bOut?: number;
}

/** Ground that blinks on and off on a timer. */
export interface BridgeDef {
  poly: Point[];
  period: number;
  /** Fraction of each period the bridge is solid. */
  on: number;
  phase?: number;
  /** The cup sits here while this platform is lit, and moves on when it goes dark. */
  cup?: Point;
}

/**
 * A sleigh that shuttles back and forth between two docks, carrying a ball that rests in its bed.
 * When it pulls in, it tips the ball out ahead of it.
 */
export interface RideDef {
  /** Where the middle of its bed waits at each end. */
  from: Point;
  to: Point;
  /** The bed's size: along its run, and across. */
  length: number;
  width: number;
  /** Seconds to cross, and to wait at each end. */
  travel: number;
  wait: number;
  /** Seconds into its round trip at the start. */
  phase?: number;
}

export type Decor = 'snowglobe' | 'workshop' | 'moontop' | 'luge' | 'wrapping' | 'gingerbread' | 'treetop' | 'mug' | 'holly' | 'stocking' | 'northpole' | 'tree';

export interface HoleDef {
  id: number;
  name: string;
  /**
   * How to play, shown until the first putt (or, on a hole with lights, until the first is lit).
   * Only where a rule can't be worked out by looking: puzzling out each hole is part of the fun.
   */
  instructions?: string;
  par: number;
  theme: PlanetTheme;
  tee: Point;
  cup: Point;
  /** Polygons the ball can roll on. Leaving all ground = lost in space. */
  ground: Point[][];
  /** Wrap every ground polygon in a wall. Default true. */
  enclose?: boolean;
  walls?: WallDef[];
  bumpers?: Bumper[];
  zones?: ZoneDef[];
  wells?: WellDef[];
  movers?: MoverDef[];
  floats?: FloatDef[];
  teleporters?: TeleporterDef[];
  bridges?: BridgeDef[];
  rides?: RideDef[];
  /** Whole-hole friction multiplier. Default 1. */
  friction?: number;
  /** Set dressing on and around the course. Doesn't affect play. */
  decor?: Decor;
  /** Stars to light by rolling over them. The cup stays shut until all are lit. */
  lights?: Point[];
}
