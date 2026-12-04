import * as ex from 'excalibur';
import * as art from '../art/draw';
import { beatPulse, music } from '../audio/music';
import type { SongId } from '../audio/songs';
import { sfx, toggleMute, unlock } from '../audio/sfx';
import { BALL_RADIUS, BELT_SPEED, CUP_RADIUS, LIGHT_RADIUS, CourseWorld, hillHeight, type WorldEvent, noRestRadius, puttSpeed, v } from '../course/world';
import type { HoleDef } from '../holes/types';
import type { Ball } from '../physics';
import { HOLES } from '../holes';
import { addTime, completedCount, formatTime, loadProgress, recordAttempt, recordScore, timerShown, totalTime } from '../progress';
import type { ScorecardActivation } from './ScorecardScene';
import { addStarfield } from '../starfield';
import { GlobeSnow } from '../art/globeSnow';
import { berries, wormhole, WREATH_BOWS } from '../art/holly';
import { marshmallow } from '../art/mug';
import { sleighTeam, northPole } from '../art/northpole';
import { bulbPlatform, lightString, bauble } from '../art/tree';
import { BERRY, CREAM, FROST, GOLD, INK, type Label, PINE, ROSE, fitSize, floatText, makeButton, makeIcon, screenText, text } from '../ui';

// ---- Feel ------------------------------------------------------------------
const MAX_DRAG = 180; // px of pointer pull for a full-power putt

type State = 'ready' | 'aiming' | 'rolling' | 'lost' | 'sunk';

export interface MapActivation {
  completed?: number;
}

function resultName(strokes: number, par: number): string {
  if (strokes === 1) return 'Hole in One!';
  const diff = strokes - par;
  if (diff <= -3) return 'Albatross!';
  if (diff === -2) return 'Eagle!';
  if (diff === -1) return 'Birdie!';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double Bogey';
  return `+${diff}`;
}

export function fade(direction: 'in' | 'out') {
  return new ex.FadeInOut({ duration: 350, direction, color: ex.Color.fromHex('#05060f') });
}

export class HoleScene extends ex.Scene {
  private readonly hole: HoleDef;
  private readonly nextSceneKey: string | null;
  private course!: CourseWorld;
  private ball!: Ball;

  // Actors
  private ballActor!: ex.Actor;
  private elfActor!: ex.Actor;
  private aimActor!: ex.Actor;
  private bumperActors: ex.Actor[] = [];
  private moverActors: ex.Actor[] = [];
  private moverShadows: ex.Actor[] = [];
  private ballShadow!: ex.Actor;
  private wasInSnow = false;
  private cupActor!: ex.Actor;
  private flagActor!: ex.Actor;
  /** A glow and a ripple round the cup that throb with the music. */
  private cupGlow!: ex.Actor;
  private cupRipple!: ex.Actor;
  private lightActors: ex.Actor[] = [];
  private belts: { slats: ex.Actor[]; start: ex.Vector; dir: ex.Vector; length: number; slat: number }[] = [];
  private warpActors: { actor: ex.Actor; spin: number }[] = [];
  private breakableActors = new Map<number, ex.Actor>();
  private bridgeActors: ex.Actor[] = [];
  private rideActors: ex.Actor[] = [];
  private shownCup = ex.vec(0, 0);
  private snow: GlobeSnow | null = null;
  private floats: { actor: ex.Actor; shadow: ex.Actor; radius: number; whee: number }[] = [];
  private aim = { dir: ex.vec(1, 0), power: 0 };

  // HUD
  private strokesText!: Label;
  /** The run's time, top left, if the player has asked to see it. */
  private timerText!: Label;
  private timerEl!: ex.ScreenElement;
  private hintEl: ex.ScreenElement | null = null;
  private overlay: ex.Entity[] = [];
  private uiRects: ex.BoundingBox[] = [];

  // Round state
  private state: State = 'ready';
  private strokes = 0;
  private lastRestPos = ex.vec(0, 0);
  /** The last place it came to rest on fixed ground: the fallback when the spot it left is gone. */
  private lastSolidPos = ex.vec(0, 0);
  private dragStart = ex.vec(0, 0);

  constructor(hole: HoleDef, nextSceneKey: string | null) {
    super();
    this.hole = hole;
    this.nextSceneKey = nextSceneKey;
  }

  override onInitialize(): void {
    this.course = new CourseWorld(this.hole);
    this.build();
    this.bindInput();
  }

  override onActivate(): void {
    this.resetRound();
    this.showIntro();
    this.timerEl.graphics.isVisible = timerShown() && totalTime() !== null;
    this.updateTimer();
  }

  override onDeactivate(): void {
    addTime(this.hole.id, 0, true); // save the time spent here
  }

  // ---- Construction ------------------------------------------------------

  private build() {
    const hole = this.hole;
    const world = this.course;

    addStarfield(this, hole.id * 31);

    const courseActor = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0 });
    courseActor.graphics.use(art.course(hole));
    this.add(courseActor);
    const wallsActor = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0.6 });
    wallsActor.graphics.use(art.courseWalls(hole));
    this.add(wallsActor);

    // Wormholes in the middle of each holly wreath, turning slowly
    if (hole.decor === 'holly') {
      for (const [i, t] of (hole.teleporters ?? []).entries()) {
        const tint = WREATH_BOWS[i % WREATH_BOWS.length];
        for (const [j, p] of [t.a, t.b].entries()) {
          const portal = new ex.Actor({ pos: v(p), z: 0.55, rotation: i + j * 2 });
          portal.graphics.use(wormhole(tint));
          portal.angularVelocity = -0.5;
          this.add(portal);
        }
      }
    }

    // Conveyor belts: slats that run along the belt and wrap around
    for (const z of hole.zones ?? []) {
      if (z.kind !== 'conveyor' || !z.force) continue;
      const box = ex.BoundingBox.fromPoints(z.poly.map(v));
      const dir = v(z.force).normalize();
      const vertical = Math.abs(dir.y) > Math.abs(dir.x);
      const length = vertical ? box.height : box.width;
      const count = Math.round(length / 82);
      const slat = length / count;
      const graphic = art.beltSlat(slat, vertical ? box.width : box.height);
      const start = box.center.sub(dir.scale(length / 2));
      const slats = Array.from({ length: count + 1 }, () => {
        const a = new ex.Actor({ z: 0.1, rotation: dir.toAngle() });
        a.graphics.use(graphic);
        this.add(a);
        return a;
      });
      this.belts.push({ slats, start, dir, length, slat });
    }

    // Light bridges
    this.bridgeActors = (hole.bridges ?? []).map((b, i) => {
      const piece = hole.decor !== 'tree' ? art.bridge(b.poly) : b.cup ? bulbPlatform(b.poly, b.cup, i) : lightString(b.poly, i);
      const a = new ex.Actor({ pos: piece.pos, anchor: ex.vec(0, 0), z: 0.2 });
      a.graphics.use(piece.graphic);
      this.add(a);
      return a;
    });

    // Sleighs
    this.rideActors = (hole.rides ?? []).map((r, i) => {
      const team = sleighTeam(r.length, r.width);
      const pose = world.ridePoses[i];
      const a = new ex.Actor({ pos: pose.pos, z: 2, anchor: ex.vec(team.anchorX, 0.5), rotation: Math.atan2(pose.dir.y, pose.dir.x) });
      a.graphics.use(team.graphic);
      this.add(a);
      return a;
    });

    // Gravity wells / mounds
    for (const w of hole.wells ?? []) {
      const a = new ex.Actor({ pos: v(w.pos), z: 0.5 });
      const danger = w.art === 'blackhole' ? noRestRadius(w.radius, w.strength) : 0;
      a.graphics.use(art.well(w.art, w.radius, w.core ?? 0, danger, w.top));
      if (w.art === 'blackhole') a.angularVelocity = 0.7;
      if (w.eject) this.warpActors.push({ actor: a, spin: w.eject.spin });
      this.add(a);
    }

    // Breakable walls
    world.walls.forEach((w, i) => {
      if (!w.def.breakable) return;
      const piece = art.breakableWall(w.def.points, !!(w.def.closed || w.def.fill), !!w.def.fill, hole.theme);
      const a = new ex.Actor({ pos: piece.pos, anchor: ex.vec(0, 0), z: 1.5 });
      a.graphics.add('whole', piece.graphic);
      a.graphics.add('cracked', art.breakableWall(w.def.points, !!(w.def.closed || w.def.fill), !!w.def.fill, hole.theme, true).graphic);
      a.graphics.use('whole');
      this.add(a);
      this.breakableActors.set(i, a);
    });

    // Bumpers
    this.bumperActors = (hole.bumpers ?? []).map((b, i) => {
      const a = new ex.Actor({ pos: v(b.pos), z: 2 });
      const g =
        b.art === 'gumdrop' ? art.gumdrop(b.radius, i)
        : b.art === 'house' ? art.house(b.radius, i)
        : b.art === 'snowman' ? art.snowman(b.radius)
        : b.art === 'top' ? art.spinningTop(b.radius, i)
        : b.art === 'gear' ? art.gear(b.radius)
        : b.art === 'berries' ? berries(b.radius, i)
        : b.art === 'pole' ? northPole(b.radius)
        : b.art === 'bauble' ? bauble(b.radius, i)
        : art.peppermint(b.radius);
      a.graphics.use(g);
      if (b.art === 'top') a.angularVelocity = 2.2;
      if (b.art === 'gear') a.angularVelocity = -0.9;
      this.add(a);
      return a;
    });

    // Moving obstacles
    this.moverActors = (hole.movers ?? []).map((m, i) => {
      const a = new ex.Actor({ pos: world.poses[i].pos, z: 3 });
      const r = m.shape.radius;
      switch (m.art) {
        case 'drum':
          a.graphics.use(art.toyDrum(r));
          break;
        case 'coal':
          a.graphics.use(art.coal(r, i + 1));
          a.angularVelocity = (i % 2 ? 1 : -1) * 0.8;
          break;
        case 'comet':
          a.graphics.use(art.comet(r));
          break;
        case 'moon':
          a.graphics.use(art.moon(r, m.well?.radius ?? 0));
          a.angularVelocity = 0.2;
          break;
        case 'sleigh':
          a.graphics.use(art.sleigh(m.shape.kind === 'capsule' ? m.shape.halfLength : 0, r));
          break;
      }
      this.add(a);
      return a;
    });
    this.moverShadows = (hole.movers ?? []).map((m) => {
      const s = new ex.Actor({ z: 2.5 });
      s.graphics.use(art.shadow(m.shape.radius, m.shape.kind === 'capsule' ? m.shape.halfLength : 0));
      this.add(s);
      return s;
    });

    // Cup + flag
    this.cupGlow = new ex.Actor({ pos: this.lifted(world.cup), z: 1 });
    this.cupGlow.graphics.use(art.softGlow(CUP_RADIUS + 28, 'rgba(125, 70, 240, 0.6)'));
    this.add(this.cupGlow);
    this.cupRipple = new ex.Actor({ pos: this.lifted(world.cup), z: 1 });
    this.cupRipple.graphics.use(new ex.Circle({ radius: CUP_RADIUS + 6, color: ex.Color.Transparent, strokeColor: ex.Color.fromRGB(140, 95, 245), lineWidth: 2.5 }));
    this.add(this.cupRipple);
    const cupActor = new ex.Actor({ pos: this.lifted(world.cup), z: 1 });
    cupActor.graphics.add('open', art.cup(CUP_RADIUS));
    cupActor.graphics.add('shut', art.cupLid(CUP_RADIUS));
    cupActor.angularVelocity = 1.2;
    this.add(cupActor);
    const flagActor = new ex.Actor({ pos: this.lifted(world.cup).add(ex.vec(2, 2)), anchor: ex.vec(9.5 / 44, 1), z: 6 });
    flagActor.graphics.use(art.flag());
    flagActor.graphics.opacity = 0.9;
    this.add(flagActor);
    this.cupActor = cupActor;
    this.flagActor = flagActor;
    this.shownCup = world.cup;
    this.lightActors = world.lights.map((l) => {
      const a = new ex.Actor({ pos: l.pos, z: 1 });
      a.graphics.add('off', art.starLight(LIGHT_RADIUS, false));
      a.graphics.add('on', art.starLight(LIGHT_RADIUS, true));
      this.add(a);
      return a;
    });
    this.showLights();

    // Ball, elf, aim guide
    this.ball = { pos: v(hole.tee), vel: ex.vec(0, 0), radius: BALL_RADIUS };
    this.ballShadow = new ex.Actor({ pos: this.ball.pos, z: 2.4 });
    this.ballShadow.graphics.use(art.shadow(BALL_RADIUS));
    this.add(this.ballShadow);
    this.ballActor = new ex.Actor({ pos: this.ball.pos, z: 5 });
    this.ballActor.graphics.use(art.ornament(BALL_RADIUS));
    this.add(this.ballActor);

    if (hole.decor === 'snowglobe') {
      // The globe is the one round piece of ground.
      const pts = hole.ground[0].map(v);
      const center = pts.reduce((a, p) => a.add(p), ex.vec(0, 0)).scale(1 / pts.length);
      this.snow = new GlobeSnow(center, pts[0].distance(center));
      this.add(this.snow.shadowActor);
      this.add(this.snow.flakeActor);
    }
    // Loose floats (marshmallows), with a shadow each
    this.floats = (hole.floats ?? []).map((f, i) => {
      const looks = marshmallow(f.radius, i);
      const actor = new ex.Actor({ pos: v(f.pos), z: 3 });
      actor.graphics.add('idle', looks.idle);
      actor.graphics.add('whee', looks.whee);
      actor.graphics.use('idle');
      const shadow = new ex.Actor({ pos: v(f.pos), z: 2.5 });
      shadow.graphics.use(art.shadow(f.radius * 0.9));
      shadow.graphics.opacity = 0.5;
      this.add(actor);
      this.add(shadow);
      return { actor, shadow, radius: f.radius, whee: 0 };
    });

    this.elfActor = new ex.Actor({ pos: this.ball.pos, z: 4.5 });
    this.elfActor.graphics.use(art.elf());
    this.add(this.elfActor);

    this.aimActor = new ex.Actor({ pos: this.ball.pos, z: 4 });
    this.aimActor.graphics.use(art.aimGuide(this.aim));
    this.add(this.aimActor);

    // HUD: the hole's name on a ribbon, and baubles for buttons
    const bannerGraphic = art.banner(440, 46);
    const hud = new ex.ScreenElement({ x: art.VIEW_W / 2 - 220, y: 8, z: 100 });
    hud.graphics.use(bannerGraphic);
    this.add(hud);
    const titleSize = fitSize(hole.name, 24, 320, 1.7);
    this.add(screenText(text(hole.name, titleSize, CREAM, { weight: 1.7 }), art.VIEW_W / 2, 29 - titleSize * 0.62));
    this.strokesText = text('', 18, GOLD, { weight: 1.5 });
    this.add(screenText(this.strokesText, art.VIEW_W / 2, 64));
    this.timerText = text('', 22, GOLD, { align: 'left', weight: 1.7 });
    this.timerEl = screenText(this.timerText, 28, 22);
    this.add(this.timerEl);

    const retryX = art.VIEW_W - 142;
    const mapX = art.VIEW_W - 76;
    this.add(makeIcon((hover) => art.bauble('retry', 'green', 23, 14, hover), retryX, 0, () => this.resetRound()));
    this.add(makeIcon((hover) => art.bauble('map', 'red', 23, 8, hover), mapX, 0, () => this.goToMap()));
    this.uiRects.push(new ex.BoundingBox(retryX, 0, mapX + 58, 84));

    if (hole.instructions) {
      this.hintEl = screenText(text(hole.instructions, 18, FROST), art.VIEW_W / 2, art.VIEW_H - 46);
      this.add(this.hintEl);
    }
  }

  private bindInput() {
    const pointer = this.input.pointers.primary;

    pointer.on('down', (e) => {
      unlock();
      const evt = e as ex.PointerEvent;
      if (this.state !== 'ready') return;
      if (this.uiRects.some((r) => r.contains(evt.screenPos))) return;
      this.state = 'aiming';
      this.dragStart = evt.worldPos.clone();
      this.aim.power = 0;
    });

    pointer.on('move', (e) => {
      if (this.state !== 'aiming') return;
      const pull = this.dragStart.sub((e as ex.PointerEvent).worldPos);
      const len = pull.magnitude;
      this.aim.power = Math.min(1, len / MAX_DRAG);
      if (len > 0.001) this.aim.dir = pull.scale(1 / len);
    });

    pointer.on('up', () => {
      if (this.state !== 'aiming') return;
      if (this.aim.power < 0.05) {
        // Treat as a cancelled aim rather than a whiffed stroke.
        this.cancelAim();
        return;
      }
      this.putt();
    });

    this.input.keyboard.on('press', (e) => {
      unlock();
      if (e.key === ex.Keys.R) this.resetRound();
      if (e.key === ex.Keys.M) toggleMute();
      if (e.key === ex.Keys.Escape) {
        if (this.state === 'aiming') this.cancelAim();
        else this.goToMap();
      }
      if (e.key === ex.Keys.Enter && this.state === 'sunk') this.finish();
      if (import.meta.env.DEV && e.key === ex.Keys.N && this.nextSceneKey) {
        void this.engine.goToScene(this.nextSceneKey);
      }
      // Dev only: P puts the ornament wherever the pointer is, for practising one shot.
      if (import.meta.env.DEV && e.key === ex.Keys.P) this.placeBall(pointer.lastWorldPos);
    });
  }

  // ---- Round flow --------------------------------------------------------

  private resetRound() {
    for (const e of this.overlay) e.kill();
    this.overlay = [];
    this.course.reset();
    this.showLights();
    this.breakableActors.forEach((a) => {
      a.graphics.use('whole');
      a.graphics.isVisible = true;
    });
    this.strokes = 0;
    this.snow?.shake(0.75); // the globe has just been picked up
    this.ball.pos = v(this.hole.tee);
    this.ball.vel = ex.vec(0, 0);
    this.lastRestPos = this.ball.pos.clone();
    this.lastSolidPos = this.ball.pos.clone();
    this.aim.dir = this.course.cup.sub(this.ball.pos).normalize();
    this.showBall();
    this.ballActor.rotation = 0;
    this.aim.power = 0;
    this.hintEl?.actions.clearActions();
    if (this.hintEl) this.hintEl.graphics.opacity = 1;
    this.state = 'ready';
    this.updateHud();
    music.play(`hole${this.hole.id}` as SongId); // keeps playing if it already is
  }

  private showBall() {
    this.ballActor.actions.clearActions();
    this.ballActor.scale = ex.vec(1, 1);
    this.ballActor.graphics.opacity = 1;
    this.ballActor.pos = this.lifted(this.ball.pos);
  }

  private cancelAim() {
    this.state = 'ready';
    this.aim.power = 0;
  }

  private putt() {
    const power = this.aim.power;
    this.lastRestPos = this.ball.pos.clone(); // it may have been carried since it stopped
    this.ball.vel = this.aim.dir.scale(puttSpeed(power));
    this.aim.power = 0;
    this.strokes++;
    if (this.strokes === 1) recordAttempt(this.hole.id);
    this.course.startRoll();
    this.state = 'rolling';
    this.updateHud();
    sfx.putt(power);
    this.snow?.shake(0.3 + 0.7 * power);
    // A hole with lights to collect keeps its hint up until the first one is lit.
    if (this.strokes === 1 && this.course.lights.length === 0) this.hintEl?.actions.fade(0, 600);
  }

  /** Dev tool: move the ornament to `p` and get ready to putt from there. Strokes don't change. */
  private placeBall(p: ex.Vector) {
    if (this.state === 'sunk') return;
    if (!this.course.onGround(p) || this.course.insideWall(p)) {
      floatText(this, "Can't stand there", p, ROSE);
      return;
    }
    this.ball.pos = p.clone();
    this.ball.vel = ex.vec(0, 0);
    this.lastRestPos = p.clone();
    this.aim.power = 0;
    this.state = 'ready';
    this.showBall();
  }

  private showLights() {
    this.course.lights.forEach((l, i) => this.lightActors[i].graphics.use(l.lit ? 'on' : 'off'));
    this.cupActor.graphics.use(this.course.cupOpen ? 'open' : 'shut');
    this.flagActor.graphics.isVisible = this.course.cupOpen;
  }

  private updateHud() {
    this.strokesText.text = `Hole ${this.hole.id}   ·   Par ${this.hole.par}   ·   Strokes ${this.strokes}`;
  }

  private updateTimer() {
    if (!this.timerEl.graphics.isVisible) return;
    const str = formatTime(totalTime() ?? 0);
    if (str !== this.timerText.text) this.timerText.text = str;
  }

  private goToMap(completed?: number) {
    void this.engine.goToScene<MapActivation>('map', {
      sceneActivationData: { completed },
      sourceOut: fade('out'),
      destinationIn: fade('in'),
    });
  }

  /** After sinking: back to the map, or, once the last hole completes the course, the scorecard. */
  private finish() {
    if (this.nextSceneKey === null && completedCount() >= HOLES.length) {
      void this.engine.goToScene<ScorecardActivation>('scorecard', {
        sceneActivationData: { finale: true },
        sourceOut: fade('out'),
        destinationIn: fade('in'),
      });
    } else this.goToMap(this.hole.id);
  }

  private showIntro() {
    const cx = art.VIEW_W / 2;
    const ribbon = new ex.ScreenElement({ x: cx - 400, y: 226, z: 150 });
    ribbon.graphics.use(art.banner(800, 104));
    const tag = new ex.ScreenElement({ x: cx - 70, y: 318, z: 149 });
    tag.graphics.use(art.giftTag(140, 96, 16));
    const size = fitSize(this.hole.name, 52, 600, 1.9);
    const items = [
      tag,
      ribbon,
      screenText(text(`Hole ${this.hole.id}`, 19, GOLD, { weight: 1.6 }), cx, 226, 151),
      screenText(text(this.hole.name, size, CREAM, { weight: 1.9, stripe: '#f2b7bd' }), cx, 290 - size * 0.66, 151),
      screenText(text(`Par ${this.hole.par}`, 24, INK, { outline: false, weight: 1.8 }), cx, 373, 151),
    ];
    for (const it of items) {
      it.graphics.opacity = 0;
      it.actions.fade(1, 250).delay(1300).fade(0, 450).die();
      this.add(it);
    }
  }

  // ---- Simulation --------------------------------------------------------

  override onPreUpdate(_engine: ex.Engine, elapsedMs: number): void {
    const dt = Math.min(elapsedMs / 1000, 1 / 30);
    // The clock runs until the ball drops. (A frame that took ages, like the first after the tab
    // was hidden, counts for a tenth of a second at most.)
    if (this.state !== 'sunk') {
      addTime(this.hole.id, Math.min(elapsedMs, 100));
      this.updateTimer();
    }
    const world = this.course;
    world.advance(dt);
    this.snow?.update(dt, world.time);
    this.floats.forEach((f, i) => {
      const body = world.floats[i];
      const speed = body.vel.magnitude;
      // Bobbing on the cocoa, leaning into the slide, squealing with joy while it's going fast.
      const bob = Math.sin(world.time * 2.1 + i * 1.7);
      f.actor.pos = body.pos.add(ex.vec(0, bob * 1.2));
      f.actor.rotation = 0.07 * Math.sin(world.time * 1.6 + i) + Math.max(-0.35, Math.min(0.35, body.vel.x * 0.0008));
      const wasWhee = f.whee > 0;
      f.whee = speed > 90 ? 0.5 : Math.max(0, f.whee - dt);
      if (f.whee > 0 !== wasWhee) f.actor.graphics.use(f.whee > 0 ? 'whee' : 'idle');
      f.shadow.pos = body.pos.add(art.shadowOffset(f.radius).scale(0.6));
    });

    // Moving parts
    (this.hole.movers ?? []).forEach((m, i) => {
      const a = this.moverActors[i];
      a.pos = world.poses[i].pos;
      if (m.shape.kind === 'capsule') a.rotation = world.poses[i].angle;
      this.moverShadows[i].pos = a.pos.add(art.shadowOffset(m.shape.radius));
      this.moverShadows[i].rotation = m.shape.kind === 'capsule' ? a.rotation : 0;
    });
    for (const b of this.belts) {
      b.slats.forEach((a, i) => {
        // One spare slat, so one is always rolling on as another rolls off.
        const at = (i - 1) * b.slat + ((world.time * BELT_SPEED) % b.slat);
        const from = Math.max(0, at);
        const to = Math.min(at + b.slat, b.length);
        a.pos = b.start.add(b.dir.scale((from + to) / 2));
        const shown = (to - from) / b.slat;
        a.scale = Math.abs(b.dir.y) > Math.abs(b.dir.x) ? ex.vec(1, shown) : ex.vec(shown, 1);
      });
    }
    for (const w of this.warpActors) w.actor.rotation = world.time * w.spin;
    this.bridgeActors.forEach((a, i) => {
      const on = world.bridgeActive(i);
      const left = world.bridgeTimeLeft(i);
      const flicker = on && left < 0.8 ? 0.45 + 0.45 * Math.abs(Math.sin(world.time * 22)) : 1;
      a.graphics.opacity = on ? flicker : this.hole.decor === 'tree' ? 0.22 : 0.1;
    });

    this.rideActors.forEach((a, i) => {
      // The team swings round to face the way it'll go next.
      const pose = world.ridePoses[i];
      a.pos = pose.pos;
      const target = Math.atan2(pose.dir.y, pose.dir.x);
      const turn = Math.atan2(Math.sin(target - a.rotation), Math.cos(target - a.rotation));
      a.rotation += Math.max(-6 * dt, Math.min(6 * dt, turn));
    });
    if (world.cup !== this.shownCup) {
      // The cup has hopped to the next light.
      this.shownCup = world.cup;
      this.cupActor.pos = this.lifted(world.cup);
      this.flagActor.pos = this.lifted(world.cup).add(ex.vec(2, 2));
      this.burst(world.cup, ['#fff4c2', '#ffd96b', '#ffffff'], 10, 30, 140);
      if (this.state !== 'sunk') sfx.hop();
    }

    // The cup throbs with the music while it's open: a glow, and a ripple spreading out on each beat.
    const live = world.cupOpen && this.state !== 'sunk';
    this.cupGlow.graphics.isVisible = live;
    this.cupRipple.graphics.isVisible = live;
    if (live) {
      const { frac, pulse } = beatPulse(`hole${this.hole.id}` as SongId);
      this.cupGlow.pos = this.cupActor.pos;
      this.cupRipple.pos = this.cupActor.pos;
      this.cupGlow.scale = ex.vec(0.9 + 0.3 * pulse, 0.9 + 0.3 * pulse);
      this.cupGlow.graphics.opacity = 0.45 + 0.55 * pulse;
      const spread = 1 + 0.8 * Math.sqrt(frac);
      this.cupRipple.scale = ex.vec(spread, spread);
      this.cupRipple.graphics.opacity = 0.7 * (1 - frac);
    }

    if (this.state === 'rolling') {
      this.handle(world.step(this.ball, dt), dt);
    } else if (this.state === 'ready' || this.state === 'aiming') {
      this.handle(world.stepResting(this.ball), dt);
    }

    // Ball
    if (this.state !== 'sunk' && this.state !== 'lost') this.ballActor.pos = this.lifted(this.ball.pos);

    // The shadow lies on the ground right under the ornament, which is raised with it on a hill.
    this.ballShadow.pos = this.ballActor.pos.add(art.shadowOffset(BALL_RADIUS));
    this.ballShadow.scale = this.ballActor.scale;
    this.ballShadow.graphics.opacity = this.ballActor.graphics.opacity;

    // Aim guide
    this.aimActor.pos = this.lifted(this.ball.pos);
    this.aimActor.graphics.isVisible = this.state === 'aiming';

    // Elf stands behind the ball, facing the shot, and steps away while it rolls.
    const elfVisible = this.state === 'ready' || this.state === 'aiming';
    const op = this.elfActor.graphics.opacity;
    this.elfActor.graphics.opacity = elfVisible ? Math.min(1, op + dt * 4) : Math.max(0, op - dt * 4);
    if (elfVisible) {
      const back = 30 + (this.state === 'aiming' ? this.aim.power * 14 : 0);
      this.elfActor.pos = this.lifted(this.ball.pos).sub(this.aim.dir.scale(back));
      this.elfActor.rotation = this.aim.dir.toAngle();
    }
  }

  /** Where to draw something standing on the ground at `p`: hills raise it up the screen. */
  private lifted(p: ex.Vector): ex.Vector {
    return p.sub(ex.vec(0, art.HILL_LIFT * this.heightAt(p)));
  }

  /** How high the ground is here, 0 (flat) to 1 (a hilltop). */
  private heightAt(p: ex.Vector): number {
    let h = 0;
    for (const w of this.hole.wells ?? []) {
      if (w.hill && w.strength < 0) h = Math.max(h, hillHeight(w.radius, p.distance(v(w.pos)), w.top));
    }
    return h;
  }

  private handle(events: WorldEvent[], dt: number) {
    for (const e of events) {
      switch (e.type) {
        case 'wall':
          if (e.style === 'ribbon') sfx.ribbon();
          else sfx.wall(e.speed);
          if (e.speed > 550) this.camera.shake(3, 3, 120);
          if (e.speed > 60) this.snow?.shake(e.speed / 800, this.ball.pos);
          break;
        case 'lip':
          sfx.lip(e.speed);
          if (e.speed > 350) {
            // Hop off the lip
            this.ballActor.actions.clearActions();
            this.ballActor.scale = ex.vec(1.35, 1.35);
            this.ballActor.actions.scaleTo({ scale: ex.vec(1, 1), duration: 220 });
          }
          break;
        case 'bumper': {
          sfx.bumper();
          const a = this.bumperActors[e.index];
          a.actions.clearActions();
          a.scale = ex.vec(1.15, 1.15);
          a.actions.scaleTo({ scale: ex.vec(1, 1), duration: 160 });
          break;
        }
        case 'mover':
        case 'float':
          if (this.state !== 'rolling' && e.speed < 80) {
            // A gentle nudge on a resting ornament just pushes it along.
            this.ball.vel = ex.vec(0, 0);
            this.lastRestPos = this.ball.pos.clone();
            break;
          }
          if (e.type === 'float') sfx.squish(e.speed);
          else sfx.wall(e.speed + 200);
          if (this.state !== 'rolling') {
            this.course.startRoll();
            this.aim.power = 0;
            this.state = 'rolling';
          }
          break;
        case 'crack': {
          sfx.crack();
          const a = this.breakableActors.get(e.wall);
          if (a) a.graphics.use('cracked');
          this.burst(this.ball.pos, ['#b8733d', '#fff6ea'], 8, 40, 140);
          break;
        }
        case 'break': {
          sfx.break();
          const a = this.breakableActors.get(e.wall);
          if (a) {
            const pts = this.course.walls[e.wall].points;
            const center = pts.reduce((s, p) => s.add(p), ex.vec(0, 0)).scale(1 / pts.length);
            this.burst(center, ['#b8733d', '#8a4f2a', '#fff6ea'], 44, 80, 380);
            a.graphics.isVisible = false;
          }
          this.camera.shake(4, 4, 160);
          break;
        }
        case 'teleport':
          sfx.teleport();
          this.burst(e.from, ['#ffffff', '#cccccc'], 10, 30, 120);
          this.burst(e.to, ['#ffffff', '#ffd96b'], 14, 40, 160);
          break;
        case 'light': {
          sfx.twinkle(this.course.lights.length - 1 - e.left);
          this.showLights();
          this.burst(this.course.lights[e.index].pos, ['#fff4c2', '#ffd96b', '#ffffff'], 16, 50, 200);
          if (e.left === this.course.lights.length - 1) this.hintEl?.actions.fade(0, 600);
          if (e.left === 0) {
            sfx.unlock();
            this.burst(this.course.cup, ['#ffd96b', '#ffffff', '#ff6b7f', '#6bffb0'], 30, 60, 280);
            floatText(this, 'The cup is open!', this.course.cup, GOLD);
          }
          break;
        }
        case 'eject':
          sfx.teleport();
          this.burst(e.from, ['#c9a5ff', '#ffffff', '#ffd96b'], 18, 60, 220);
          this.camera.shake(3, 3, 120);
          break;
        case 'deposit':
          sfx.jingle();
          if (this.state !== 'rolling') {
            this.course.startRoll();
            this.aim.power = 0;
            this.state = 'rolling';
          }
          break;
        case 'lost':
          this.loseBall(e.reason);
          return;
        case 'glitch':
          this.ball.pos = this.lastRestPos.clone();
          this.ball.vel = ex.vec(0, 0);
          this.state = 'ready';
          return;
        case 'sink':
          this.sink();
          return;
        case 'stopped':
          this.lastRestPos = this.ball.pos.clone();
          if (this.course.onSolidGround(this.ball.pos)) this.lastSolidPos = this.ball.pos.clone();
          this.state = 'ready';
          break;
      }
    }

    const inSnow = this.course.inSnow(this.ball.pos);
    if (this.state === 'rolling' && inSnow) {
      const speed = this.ball.vel.magnitude;
      if (!this.wasInSnow && speed > 80) {
        sfx.snow();
        this.burst(this.ball.pos, ['#ffffff', '#dcebff'], 10, 30, 60 + speed * 0.2);
      } else if (Math.random() < speed / 500) {
        this.burst(this.ball.pos, ['#ffffff'], 1, 20, 90);
      }
    }
    this.wasInSnow = inSnow;

    if (this.state === 'rolling') {
      // Tumble the ornament as it rolls.
      const dir = Math.sign(this.ball.vel.x || 1);
      this.ballActor.rotation += (dir * this.ball.vel.magnitude * dt) / (BALL_RADIUS * 3);
    }
  }

  private loseBall(reason: 'space' | 'blackhole') {
    this.state = 'lost';
    this.aim.power = 0;
    sfx.shatter();
    this.burst(this.ball.pos, ['#d62839', '#ff8a95', '#ffffff', '#e8c35a'], 22, 60, 240);
    this.ballActor.graphics.opacity = 0;
    this.strokes += 1;
    this.updateHud();
    floatText(this, reason === 'blackhole' ? 'Swallowed by the black hole! +1' : 'Lost in space! +1', this.ball.pos, ROSE);

    this.ballActor.actions.clearActions();
    this.ballActor.actions.delay(900).callMethod(() => {
      // Respawn where it last rested, unless that ground is gone (e.g. a bridge switched off).
      const spot = this.course.onGround(this.lastRestPos) ? this.lastRestPos : this.lastSolidPos;
      this.ball.pos = spot.clone();
      this.ball.vel = ex.vec(0, 0);
      this.lastRestPos = spot.clone();
      this.showBall();
      this.ballActor.scale = ex.vec(0.2, 0.2);
      this.ballActor.actions.scaleTo({ scale: ex.vec(1, 1), duration: 200 });
      this.state = 'ready';
    });
  }

  private burst(at: ex.Vector, colors: string[], count: number, minSpeed: number, maxSpeed: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const p = new ex.Actor({ pos: at, vel: ex.vec(Math.cos(angle) * speed, Math.sin(angle) * speed), z: 7 });
      p.acc = p.vel.scale(-1.4);
      p.angularVelocity = (Math.random() - 0.5) * 10;
      p.graphics.use(
        new ex.Polygon({
          points: [ex.vec(0, -5), ex.vec(1.5, -1.5), ex.vec(5, 0), ex.vec(1.5, 1.5), ex.vec(0, 5), ex.vec(-1.5, 1.5), ex.vec(-5, 0), ex.vec(-1.5, -1.5)],
          color: ex.Color.fromHex(colors[i % colors.length]),
        }),
      );
      p.actions.delay(250 + Math.random() * 300).fade(0, 500).die();
      this.add(p);
    }
  }

  // ---- Finish ------------------------------------------------------------

  private sink() {
    this.state = 'sunk';
    this.ball.vel = ex.vec(0, 0);
    this.ball.pos = this.course.cup.clone();
    sfx.sink();
    music.stinger('clear');
    this.ballActor.actions.clearActions();
    this.ballActor.actions
      .moveTo({ pos: this.lifted(this.course.cup), duration: 120 })
      .scaleTo({ scale: ex.vec(0.1, 0.1), duration: 260 })
      .callMethod(() => (this.ballActor.graphics.opacity = 0));
    this.burst(this.lifted(this.course.cup), ['#ffd96b', '#ffffff', '#ff6b7f', '#6bffb0'], 36, 80, 340);
    const prevBest = loadProgress().best[this.hole.id];
    recordScore(this.hole.id, this.strokes);
    addTime(this.hole.id, 0, true);
    const newBest = prevBest !== undefined && this.strokes < prevBest;
    this.ballActor.actions.delay(500).callMethod(() => this.showResult(newBest));
  }

  private showResult(newBest: boolean) {
    const cx = art.VIEW_W / 2;
    const cy = art.VIEW_H / 2;
    const w = 500;
    const h = 350;
    const items: ex.Entity[] = [];

    const bg = new ex.ScreenElement({ x: cx - w / 2, y: cy - h / 2, z: 200 });
    bg.graphics.use(art.scroll(w, h));
    items.push(bg);

    const ink = { outline: false };
    const under = this.strokes < this.hole.par || this.strokes === 1;
    const headline = resultName(this.strokes, this.hole.par);
    items.push(screenText(text(`Hole ${this.hole.id} complete`, 18, PINE, ink), cx, cy - 112, 201));
    items.push(
      screenText(text(headline, fitSize(headline, 50, 400, 2.1), under ? '#d62839' : BERRY, { outline: under, weight: 2.1, stripe: under ? '#f4a9ae' : undefined }), cx, cy - 88, 201),
    );
    const line = `${this.strokes} stroke${this.strokes === 1 ? '' : 's'}   ·   Par ${this.hole.par}`;
    items.push(screenText(text(line, 22, INK, ink), cx, cy - 12, 201));
    if (newBest) items.push(screenText(text('New best!', 22, PINE, { ...ink, weight: 1.9 }), cx, cy + 20, 201));
    items.push(makeButton('Retry', cx - 185, cy + 72, 170, 50, false, () => this.resetRound()));
    items.push(makeButton('Continue', cx + 15, cy + 72, 170, 50, true, () => this.finish()));

    for (const it of items) {
      if (it instanceof ex.Actor) {
        it.graphics.opacity = 0;
        it.actions.fade(1, 250);
      }
      this.add(it);
    }
    this.overlay = items;
  }
}
