import * as ex from 'excalibur';
import * as art from '../art/draw';
import { type MapMoon, mapMoon, moonGraphic } from '../art/mapOrnaments';
import { beatPulse, music } from '../audio/music';
import { isMuted, sfx, toggleMute, unlock } from '../audio/sfx';
import type { HoleDef } from '../holes/types';
import { formatDiff } from '../art/scorecard';
import { leaderboardEnabled } from '../leaderboard';
import { clearProgress, formatTime, hasProgress, isUnlocked, loadProgress, setDevUnlockAll, setTimerShown, timerShown, totalTime } from '../progress';
import { addStarfield } from '../starfield';
import { BERRY, CREAM, FROST, GOLD, INK, type Label, fitSize, makeButton, screenText, text } from '../ui';
import { type MapActivation, fade } from './HoleScene';
import type { ScorecardActivation } from './ScorecardScene';

const ORNAMENT_R = 30;
const TAU = Math.PI * 2;
const STAR_POS = ex.vec(640, 66);
/** Planets you can't play yet fade back into the starfield. */
const LOCKED_OPACITY = 0.5;

/**
 * The tree, traced clockwise from the star: three tiers, each tip followed by the notch where the
 * next tier starts. The left side mirrors the right.
 */
const TREE_RIGHT: [number, number][] = [
  [765, 232],
  [712, 226],
  [850, 404],
  [762, 398],
  [945, 582],
];
const TREE_OUTLINE = [
  STAR_POS,
  ...TREE_RIGHT.map(([x, y]) => ex.vec(x, y)),
  ...[...TREE_RIGHT].reverse().map(([x, y]) => ex.vec(1280 - x, y)),
];
const TRUNK = { x: 608, y: 582, w: 64, h: 36 };

/**
 * Ornament positions in play order: the bottom tier left→right (1-5), the middle tier
 * right→left (6-9), the top tier left→right (10-11), then the star (12). Each row sags a little
 * in the middle, like a garland.
 */
function ornamentPositions(): ex.Vector[] {
  const bottom = [445, 543, 640, 737, 835].map((x, i) => ex.vec(x, [505, 522, 528, 522, 505][i]));
  const middle = [768, 682, 598, 512].map((x, i) => ex.vec(x, [338, 351, 351, 338][i]));
  const top = [598, 682].map((x) => ex.vec(x, 180));
  return [...bottom, ...middle, ...top, STAR_POS];
}

/** The level select: a Christmas-tree constellation where every ornament is a planet. */
export class MapScene extends ex.Scene {
  private readonly holes: HoleDef[];
  private readonly positions = ornamentPositions();
  private dynamic: ex.Entity[] = [];
  private hovered: HoleDef | null = null;
  private info!: { title: Label; sub: Label; detail: Label };
  private totalText!: Label;
  private muteText!: Label;
  private confirm: ex.Entity[] = [];
  /** Things that throb with the music: the star and the hole that's up next. */
  private pulsing: { actor: ex.Actor; scale: number; glow?: number; hoverable: boolean }[] = [];
  private hoveredActor: ex.Actor | null = null;
  /** Little moons circling some of the planets. */
  private moons: { actor: ex.Actor; center: ex.Vector; moon: MapMoon }[] = [];
  /** Don't throb until the welcome-back animations have finished. */
  private pulseFrom = 0;

  constructor(holes: HoleDef[]) {
    super();
    this.holes = holes;
  }

  override onInitialize(): void {
    addStarfield(this, 2025);

    // Title
    const tx = 218;
    this.add(screenText(text('The Twelve Holes', 34, CREAM, { weight: 2, stripe: '#e8707a' }), tx, 24, 50));
    this.add(screenText(text('of Christmas', 34, CREAM, { weight: 2, stripe: '#e8707a' }), tx, 68, 50));
    this.add(screenText(text('Space mini golf among the ornaments', 14, FROST), tx, 118, 50));

    this.totalText = text('', 20, GOLD);
    this.add(screenText(this.totalText, art.VIEW_W / 2, 640, 50));
    this.muteText = text('', 14, FROST);
    this.add(screenText(this.muteText, art.VIEW_W / 2, 676, 50));

    // A gift tag with the hovered hole's details
    const tagX = 1090;
    const tag = new ex.ScreenElement({ x: tagX - 145, y: 0, z: 40 });
    tag.graphics.use(art.giftTag(290, 190, 110));
    this.add(tag);
    const ink = { outline: false };
    this.info = {
      title: text('', 17, BERRY, { ...ink, weight: 1.7 }),
      sub: text('', 28, INK, { ...ink, weight: 1.9 }),
      detail: text('', 18, INK, ink),
    };
    this.add(screenText(this.info.title, tagX, 148, 41));
    this.add(screenText(this.info.sub, tagX, 174, 41));
    this.add(screenText(this.info.detail, tagX, 220, 41));

    this.input.keyboard.on('press', (e) => {
      unlock();
      if (e.key === ex.Keys.Escape) this.closeReset();
      if (this.confirm.length) return;
      if (e.key === ex.Keys.Enter || e.key === ex.Keys.Space) this.play(this.nextHole());
      if (e.key === ex.Keys.M) {
        toggleMute();
        this.refreshTexts();
      }
      if (import.meta.env.DEV && e.key === ex.Keys.U) {
        setDevUnlockAll(true);
        this.rebuild();
      }
    });
    this.input.pointers.primary.on('down', () => unlock());
  }

  override onActivate(ctx: ex.SceneActivationContext<MapActivation>): void {
    music.play('map');
    this.rebuild(ctx.data?.completed);
  }

  /** First unlocked hole without a score, or hole 1 if everything is done. */
  private nextHole(): HoleDef {
    const best = loadProgress().best;
    return this.holes.find((h) => isUnlocked(h.id) && best[h.id] === undefined) ?? this.holes[0];
  }

  private play(hole: HoleDef) {
    if (this.confirm.length || !isUnlocked(hole.id)) return;
    sfx.click();
    void this.engine.goToScene(`hole${hole.id}`, { sourceOut: fade('out'), destinationIn: fade('in') });
  }

  private openScorecard(board = false) {
    if (this.confirm.length) return;
    sfx.click();
    void this.engine.goToScene<ScorecardActivation>('scorecard', { sceneActivationData: { board }, sourceOut: fade('out'), destinationIn: fade('in') });
  }

  private refreshTexts() {
    const best = loadProgress().best;
    const done = this.holes.filter((h) => best[h.id] !== undefined);
    const strokes = done.reduce((s, h) => s + best[h.id], 0);
    const par = done.reduce((s, h) => s + h.par, 0);
    const diff = strokes - par;
    const time = totalTime();
    const clock = timerShown() && time !== null && time > 0 ? `  ·  ${formatTime(time)}` : '';
    this.totalText.text =
      done.length === 0
        ? clock
          ? `0/${this.holes.length} holes${clock}`
          : 'Click a glowing ornament to tee off'
        : `${done.length}/${this.holes.length} holes  ·  ${strokes} stroke${strokes === 1 ? '' : 's'} (${diff === 0 ? 'even' : diff > 0 ? `+${diff}` : diff})${clock}`;
    this.muteText.text = `M: sound ${isMuted() ? 'off' : 'on'}   ·   Enter: play next hole`;
  }

  private showInfo(hole: HoleDef | null) {
    this.hovered = hole;
    const h = hole ?? this.nextHole();
    const best = loadProgress().best[h.id];
    const locked = !isUnlocked(h.id);
    this.info.title.text = `HOLE ${h.id}${hole ? '' : '  ·  UP NEXT'}`;
    const name = locked ? '? ? ?' : h.name;
    this.info.sub.size = fitSize(name, 28, 244, 1.9);
    this.info.sub.text = name;
    this.info.detail.text = locked
      ? 'Finish the previous hole\nto unlock this planet.'
      : `Par ${h.par}\n${best !== undefined ? `Best: ${best}` : 'Not played yet'}`;
  }

  private rebuild(justCompleted?: number) {
    for (const e of this.dynamic) e.kill();
    this.dynamic = [];
    const best = loadProgress().best;
    const add = (e: ex.Entity) => {
      this.add(e);
      this.dynamic.push(e);
    };

    const allDone = this.holes.every((h) => best[h.id] !== undefined);

    // Constellation lines + garland. Count completed holes in play order for the lit garland.
    let litUntil = 0;
    while (litUntil < this.holes.length && best[this.holes[litUntil].id] !== undefined) litUntil++;
    const lines = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0 });
    lines.graphics.use(art.constellation(this.positions, litUntil, TREE_OUTLINE, TRUNK));
    add(lines);
    this.pulsing = [];
    this.moons = [];
    this.hoveredActor = null;
    this.pulseFrom = performance.now() + (justCompleted !== undefined ? 1000 : 0);

    const next = this.nextHole();
    this.holes.forEach((hole, i) => {
      const pos = this.positions[i];
      const unlocked = isUnlocked(hole.id);
      const state: art.OrnamentState = best[hole.id] !== undefined ? 'done' : unlocked ? 'open' : 'locked';
      const isStar = i === this.holes.length - 1;
      // Every planet is lit by the star at the top of the tree.
      const light = Math.atan2(STAR_POS.y - pos.y, STAR_POS.x - pos.x);
      const g = isStar ? art.treeStar(state) : art.planetOrnament(hole.theme, ORNAMENT_R, state, hole.id, light);
      const cy = isStar ? g.height / 2 : g.height / 2 + 6;
      const a = new ex.Actor({ pos, radius: ORNAMENT_R + 8, z: 3, anchor: ex.vec(0.5, cy / g.height) });
      if (isStar && allDone) a.angularVelocity = 0.25;
      a.graphics.use(g);
      if (state === 'locked') a.graphics.opacity = LOCKED_OPACITY;
      a.on('pointerenter', () => {
        this.showInfo(hole);
        if (unlocked) {
          a.scale = ex.vec(1.12, 1.12);
          this.hoveredActor = a;
        }
      });
      a.on('pointerleave', () => {
        a.scale = ex.vec(1, 1);
        if (this.hoveredActor === a) this.hoveredActor = null;
        if (this.hovered === hole) this.showInfo(null);
      });
      a.on('pointerup', () => this.play(hole));
      add(a);

      // Once a hole's played, its best score against par sits under the ornament. (Hole numbers
      // aren't shown: the tag says which hole you're pointing at, and a stroke count beside them
      // read as another hole number.)
      if (best[hole.id] !== undefined) {
        const diff = best[hole.id] - hole.par;
        const score = new ex.Actor({ pos: pos.add(ex.vec(0, isStar ? 50 : ORNAMENT_R + 8)), z: 3 });
        score.graphics.use(text(diff === 0 ? 'Par' : formatDiff(diff), 15, GOLD, { weight: 1.9 }));
        add(score);
      }

      const moon = mapMoon(hole.id);
      if (moon) {
        const m = new ex.Actor({ pos, z: 4 });
        m.graphics.use(moonGraphic(moon));
        if (state === 'locked') m.graphics.opacity = LOCKED_OPACITY * 0.6;
        add(m);
        this.moons.push({ actor: m, center: pos, moon });
      }

      // The star glows, and throbs with the music
      if (isStar) {
        const glow = new ex.Actor({ pos, z: 2 });
        const strength = { done: 0.75, open: 0.45, locked: 0.22 }[state];
        glow.graphics.use(art.softGlow(70, `rgba(255, 225, 130, ${strength})`));
        add(glow);
        this.pulsing.push({ actor: glow, scale: 0.25, glow: 0.5, hoverable: false });
        this.pulsing.push({ actor: a, scale: 0.08, hoverable: unlocked });
      }

      // A halo on the hole that's up next, throbbing with the music
      if (hole === next && unlocked && !allDone && !isStar) {
        const glow = new ex.Actor({ pos, z: 2 });
        glow.graphics.use(art.softGlow(ORNAMENT_R + 26, 'rgba(255, 215, 110, 0.55)'));
        add(glow);
        this.pulsing.push({ actor: glow, scale: 0.18, glow: 0.55, hoverable: false });
        const halo = new ex.Actor({ pos, z: 2 });
        halo.graphics.use(new ex.Circle({ radius: ORNAMENT_R + 9, color: ex.Color.Transparent, strokeColor: ex.Color.fromHex(GOLD), lineWidth: 2.5 }));
        add(halo);
        this.pulsing.push({ actor: halo, scale: 0.2, glow: 0.5, hoverable: false });
      }

      if (justCompleted === hole.id) {
        a.scale = isStar ? ex.vec(0.2, 0.2) : ex.vec(1.5, 1.5);
        a.actions.scaleTo({ scale: ex.vec(1, 1), duration: isStar ? 900 : 500 });
      }
    });

    if (justCompleted !== undefined) {
      if (allDone && justCompleted === this.holes[this.holes.length - 1].id) {
        sfx.unlock();
        const msg = screenText(text('The tree is lit! Merry Christmas!', 34, CREAM, { weight: 2, stripe: '#e8707a' }), 640, 590, 60);
        add(msg);
      } else {
        sfx.unlock();
      }
    }

    // The clock always runs; this only shows it, on every hole and in the total above.
    const shown = timerShown();
    add(makeButton(shown ? 'Hide timer' : 'Show timer', 1095, 660, 160, 40, false, () => this.toggleTimer(), 60));
    if (hasProgress()) add(makeButton('Start over', 925, 660, 160, 40, false, () => this.openReset(), 60));
    // The board is open to everyone, whether or not they've finished; your card once you have
    let left = 25;
    if (allDone) {
      add(makeButton('Scorecard', left, 660, 160, 40, true, () => this.openScorecard(), 60));
      left += 170;
    }
    if (leaderboardEnabled) add(makeButton('Leaderboard', left, 660, 160, 40, !allDone, () => this.openScorecard(true), 60));

    this.refreshTexts();
    this.showInfo(null);
  }

  override onPreUpdate(): void {
    // Moons circle slowly, passing behind their planet across the top of the orbit
    const t = performance.now() / 1000;
    for (const { actor, center, moon } of this.moons) {
      const a = TAU * (t / moon.period + moon.phase);
      const off = ex.vec(Math.cos(a) * moon.rx, Math.sin(a) * moon.ry).rotate(moon.tilt);
      actor.pos = center.add(off);
      actor.z = Math.sin(a) < 0 ? 2 : 4;
    }

    if (performance.now() < this.pulseFrom) return;
    const p = beatPulse('map').pulse;
    for (const { actor, scale, glow, hoverable } of this.pulsing) {
      const base = hoverable && this.hoveredActor === actor ? 1.12 : 1;
      actor.scale = ex.vec(base * (1 + scale * p), base * (1 + scale * p));
      if (glow !== undefined) actor.graphics.opacity = 1 - glow + glow * p;
    }
  }

  private toggleTimer() {
    if (this.confirm.length) return;
    sfx.click();
    setTimerShown(!timerShown());
    this.rebuild();
  }

  // ---- Start over --------------------------------------------------------

  private openReset() {
    if (this.confirm.length) return;
    const cx = art.VIEW_W / 2;
    const cy = art.VIEW_H / 2;
    const dim = new ex.ScreenElement({ x: 0, y: 0, z: 300 });
    dim.graphics.use(new ex.Rectangle({ width: art.VIEW_W, height: art.VIEW_H, color: ex.Color.fromRGB(5, 6, 15, 0.7) }));
    dim.graphics.anchor = ex.vec(0, 0);
    const box = new ex.ScreenElement({ x: cx - 260, y: cy - 140, z: 301 });
    box.graphics.use(art.scroll(520, 280));
    this.confirm = [
      dim,
      box,
      screenText(text('Start over?', 40, BERRY, { outline: false, weight: 2 }), cx, cy - 92, 302),
      screenText(text('This clears every score, retry and\ntime, and locks the planets again.', 18, INK, { outline: false }), cx, cy - 32, 302),
      makeButton('Cancel', cx - 195, cy + 46, 185, 50, false, () => this.closeReset(), 303),
      makeButton('Clear progress', cx + 10, cy + 46, 185, 50, true, () => {
        clearProgress();
        this.closeReset();
        this.rebuild();
      }, 303),
    ];
    for (const e of this.confirm) this.add(e);
  }

  private closeReset() {
    for (const e of this.confirm) e.kill();
    this.confirm = [];
  }
}
