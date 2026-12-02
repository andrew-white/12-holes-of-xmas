import * as ex from 'excalibur';
import * as art from '../art/draw';
import { getAudio, onAudioReady } from '../audio/context';
import { music } from '../audio/music';
import { isMuted, sfx, toggleMute, unlock } from '../audio/sfx';
import type { HoleDef } from '../holes/types';
import { clearProgress, completedCount, isUnlocked, loadProgress, setDevUnlockAll } from '../progress';
import { addStarfield } from '../starfield';
import { DIM_TEXT, GOLD, fitSize, makeButton, screenText, text } from '../ui';
import { type MapActivation, fade } from './HoleScene';

const ORNAMENT_R = 26;
const STAR_POS = ex.vec(640, 92);
const TREE_BASE = { left: ex.vec(250, 600), right: ex.vec(1030, 600) };

/**
 * Ornament positions in play order: the bottom row left→right (1-5),
 * the middle row right→left (6-9), the top row left→right (10-12).
 * The garland winds up the tree toward the star.
 */
function ornamentPositions(): ex.Vector[] {
  const bottom = [380, 510, 640, 770, 900].map((x) => ex.vec(x, 525));
  const middle = [820, 700, 580, 460].map((x) => ex.vec(x, 385));
  const top = [565, 640, 715].map((x) => ex.vec(x, 250));
  return [...bottom, ...middle, ...top];
}

/** The level select: a Christmas-tree constellation where every ornament is a planet. */
export class MapScene extends ex.Scene {
  private readonly holes: HoleDef[];
  private readonly positions = ornamentPositions();
  private dynamic: ex.Entity[] = [];
  private hovered: HoleDef | null = null;
  private info!: { title: ex.Text; sub: ex.Text; detail: ex.Text };
  private totalText!: ex.Text;
  private muteText!: ex.Text;
  private confirm: ex.Entity[] = [];

  constructor(holes: HoleDef[]) {
    super();
    this.holes = holes;
  }

  override onInitialize(): void {
    addStarfield(this, 2025);

    // Title
    this.add(screenText(text('The Twelve Holes', 44, ex.Color.White, ex.TextAlign.Left, true), 40, 34, 50));
    this.add(screenText(text('of Christmas', 44, GOLD, ex.TextAlign.Left, true), 40, 84, 50));
    this.add(screenText(text('Space mini golf among the ornament planets', 16, DIM_TEXT), 42, 142, 50));

    this.totalText = text('', 18, ex.Color.White);
    this.add(screenText(this.totalText, 42, 620, 50));
    this.muteText = text('', 14, DIM_TEXT);
    this.add(screenText(this.muteText, 42, 650, 50));

    // Info panel (right side)
    const panel = new ex.ScreenElement({ x: 955, y: 150, z: 40 });
    panel.graphics.use(art.panel(300, 150));
    this.add(panel);
    this.info = {
      title: text('', 15, GOLD, ex.TextAlign.Left, true),
      sub: text('', 24, ex.Color.White, ex.TextAlign.Left, true),
      detail: text('', 16, DIM_TEXT),
    };
    this.add(screenText(this.info.title, 975, 168, 41));
    this.add(screenText(this.info.sub, 975, 192, 41));
    this.add(screenText(this.info.detail, 975, 236, 41));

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
    onAudioReady(() => this.refreshTexts()); // browsers stay silent until the first click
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

  private refreshTexts() {
    const best = loadProgress().best;
    const done = this.holes.filter((h) => best[h.id] !== undefined);
    const strokes = done.reduce((s, h) => s + best[h.id], 0);
    const par = done.reduce((s, h) => s + h.par, 0);
    const diff = strokes - par;
    this.totalText.text =
      done.length === 0
        ? 'Click a glowing ornament to tee off'
        : `${done.length}/${this.holes.length} holes  ·  ${strokes} stroke${strokes === 1 ? '' : 's'} (${diff === 0 ? 'even' : diff > 0 ? `+${diff}` : diff})`;
    const sound = getAudio() || isMuted() ? '' : 'Click anywhere for music   ·   ';
    this.muteText.text = `${sound}M: sound ${isMuted() ? 'off' : 'on'}   ·   Enter: play next hole`;
  }

  private showInfo(hole: HoleDef | null) {
    this.hovered = hole;
    const h = hole ?? this.nextHole();
    const best = loadProgress().best[h.id];
    const locked = !isUnlocked(h.id);
    this.info.title.text = `HOLE ${h.id}${hole ? '' : '  ·  UP NEXT'}`;
    const name = locked ? '? ? ?' : h.name;
    this.info.sub.font = text('', fitSize(name, 24, 260), ex.Color.White, ex.TextAlign.Left, true).font;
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

    const done = completedCount();
    const allDone = this.holes.every((h) => best[h.id] !== undefined);

    // Constellation lines + garland. Count completed holes in play order for the lit garland.
    let litUntil = 0;
    while (litUntil < this.holes.length && best[this.holes[litUntil].id] !== undefined) litUntil++;
    const lines = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0 });
    lines.graphics.use(art.constellation(this.positions, litUntil, STAR_POS, TREE_BASE));
    add(lines);

    // Star
    const starActor = new ex.Actor({ pos: STAR_POS, z: 2 });
    starActor.graphics.use(art.treeStar(allDone));
    if (allDone) starActor.angularVelocity = 0.25;
    add(starActor);

    const next = this.nextHole();
    this.holes.forEach((hole, i) => {
      const pos = this.positions[i];
      const unlocked = isUnlocked(hole.id);
      const state: art.OrnamentState = best[hole.id] !== undefined ? 'done' : unlocked ? 'open' : 'locked';
      const g = art.planetOrnament(hole.theme, ORNAMENT_R, state, hole.id);
      const cy = g.height / 2 + 6;
      const a = new ex.Actor({ pos, radius: ORNAMENT_R + 8, z: 3, anchor: ex.vec(0.5, cy / g.height) });
      a.graphics.use(g);
      a.on('pointerenter', () => {
        this.showInfo(hole);
        if (unlocked) a.scale = ex.vec(1.12, 1.12);
      });
      a.on('pointerleave', () => {
        a.scale = ex.vec(1, 1);
        if (this.hovered === hole) this.showInfo(null);
      });
      a.on('pointerup', () => this.play(hole));
      add(a);

      // Hole number / best score under the ornament
      const label = best[hole.id] !== undefined ? `${best[hole.id]}` : `${hole.id}`;
      const lt = text(label, 13, best[hole.id] !== undefined ? GOLD : DIM_TEXT, ex.TextAlign.Center, true);
      const labelActor = new ex.Actor({ pos: pos.add(ex.vec(0, ORNAMENT_R + 8)), z: 3 });
      labelActor.graphics.use(lt);
      add(labelActor);

      // Pulsing halo on the hole that's up next
      if (hole === next && unlocked && !allDone) {
        const halo = new ex.Actor({ pos, z: 2 });
        halo.graphics.use(new ex.Circle({ radius: ORNAMENT_R + 9, color: ex.Color.Transparent, strokeColor: GOLD, lineWidth: 2 }));
        halo.actions.repeatForever((ctx) =>
          ctx.scaleTo({ scale: ex.vec(1.25, 1.25), duration: 700 }).scaleTo({ scale: ex.vec(1, 1), duration: 700 }),
        );
        add(halo);
      }

      if (justCompleted === hole.id) {
        a.scale = ex.vec(1.5, 1.5);
        a.actions.scaleTo({ scale: ex.vec(1, 1), duration: 500 });
      }
    });

    if (justCompleted !== undefined) {
      if (allDone && justCompleted === this.holes[this.holes.length - 1].id) {
        sfx.unlock();
        starActor.scale = ex.vec(0.2, 0.2);
        starActor.actions.scaleTo({ scale: ex.vec(1.3, 1.3), duration: 600 }).scaleTo({ scale: ex.vec(1, 1), duration: 300 });
        const msg = screenText(text('The tree is lit! Merry Christmas!', 30, GOLD, ex.TextAlign.Center, true), 640, 660, 60);
        add(msg);
      } else if (done > 0) {
        sfx.unlock();
      }
    }

    if (done > 0) add(makeButton('Start over', 1105, 655, 150, 38, false, () => this.openReset(), 60));

    this.refreshTexts();
    this.showInfo(null);
  }

  // ---- Start over --------------------------------------------------------

  private openReset() {
    if (this.confirm.length) return;
    const cx = art.VIEW_W / 2;
    const cy = art.VIEW_H / 2;
    const dim = new ex.ScreenElement({ x: 0, y: 0, z: 300 });
    dim.graphics.use(new ex.Rectangle({ width: art.VIEW_W, height: art.VIEW_H, color: ex.Color.fromRGB(5, 6, 15, 0.7) }));
    dim.graphics.anchor = ex.vec(0, 0);
    const box = new ex.ScreenElement({ x: cx - 240, y: cy - 105, z: 301 });
    box.graphics.use(art.panel(480, 210, 0.95));
    this.confirm = [
      dim,
      box,
      screenText(text('Start over?', 32, ex.Color.White, ex.TextAlign.Center, true), cx, cy - 80, 302),
      screenText(text('This clears every score and locks the planets again.', 17, DIM_TEXT, ex.TextAlign.Center), cx, cy - 30, 302),
      makeButton('Cancel', cx - 190, cy + 30, 170, 48, false, () => this.closeReset(), 303),
      makeButton('Clear progress', cx + 20, cy + 30, 170, 48, true, () => {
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
