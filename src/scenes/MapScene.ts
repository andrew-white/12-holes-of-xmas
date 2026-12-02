import * as ex from 'excalibur';
import * as art from '../art/draw';
import { getAudio, onAudioReady } from '../audio/context';
import { music } from '../audio/music';
import { isMuted, sfx, toggleMute, unlock } from '../audio/sfx';
import type { HoleDef } from '../holes/types';
import { clearProgress, completedCount, isUnlocked, loadProgress, setDevUnlockAll } from '../progress';
import { addStarfield } from '../starfield';
import { BERRY, FROST, GOLD, INK, type Label, fitSize, makeButton, screenText, text } from '../ui';
import { type MapActivation, fade } from './HoleScene';

const ORNAMENT_R = 26;
const STAR_POS = ex.vec(640, 92);
const TREE_BASE = { left: ex.vec(250, 600), right: ex.vec(1030, 600) };

/**
 * Ornament positions in play order: the bottom row left→right (1-5),
 * the middle row right→left (6-9), the top row left→right (10-11), then the star (12).
 */
function ornamentPositions(): ex.Vector[] {
  const bottom = [380, 510, 640, 770, 900].map((x) => ex.vec(x, 525));
  const middle = [820, 700, 580, 460].map((x) => ex.vec(x, 385));
  const top = [585, 695].map((x) => ex.vec(x, 250));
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

  constructor(holes: HoleDef[]) {
    super();
    this.holes = holes;
  }

  override onInitialize(): void {
    addStarfield(this, 2025);

    // Title
    const tx = 218;
    this.add(screenText(text('The Twelve Holes', 34, '#ffffff', { weight: 2.2, stripe: '#e0303f' }), tx, 24, 50));
    this.add(screenText(text('of Christmas', 34, '#ffffff', { weight: 2.2, stripe: '#e0303f' }), tx, 68, 50));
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

    const done = completedCount();
    const allDone = this.holes.every((h) => best[h.id] !== undefined);

    // Constellation lines + garland. Count completed holes in play order for the lit garland.
    let litUntil = 0;
    while (litUntil < this.holes.length && best[this.holes[litUntil].id] !== undefined) litUntil++;
    const lines = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0 });
    lines.graphics.use(art.constellation(this.positions, litUntil, STAR_POS, TREE_BASE));
    add(lines);

    const next = this.nextHole();
    this.holes.forEach((hole, i) => {
      const pos = this.positions[i];
      const unlocked = isUnlocked(hole.id);
      const state: art.OrnamentState = best[hole.id] !== undefined ? 'done' : unlocked ? 'open' : 'locked';
      const isStar = i === this.holes.length - 1;
      const g = isStar ? art.treeStar(state) : art.planetOrnament(hole.theme, ORNAMENT_R, state, hole.id);
      const cy = isStar ? g.height / 2 : g.height / 2 + 6;
      const a = new ex.Actor({ pos, radius: ORNAMENT_R + 8, z: 3, anchor: ex.vec(0.5, cy / g.height) });
      if (isStar && allDone) a.angularVelocity = 0.25;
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
      const lt = text(label, 15, best[hole.id] !== undefined ? GOLD : FROST);
      const labelActor = new ex.Actor({ pos: pos.add(ex.vec(0, ORNAMENT_R + 8)), z: 3 });
      labelActor.graphics.use(lt);
      add(labelActor);

      // Pulsing halo on the hole that's up next
      if (hole === next && unlocked && !allDone) {
        const halo = new ex.Actor({ pos, z: 2 });
        halo.graphics.use(new ex.Circle({ radius: ORNAMENT_R + 9, color: ex.Color.Transparent, strokeColor: ex.Color.fromHex(GOLD), lineWidth: 2 }));
        halo.actions.repeatForever((ctx) =>
          ctx.scaleTo({ scale: ex.vec(1.25, 1.25), duration: 700 }).scaleTo({ scale: ex.vec(1, 1), duration: 700 }),
        );
        add(halo);
      }

      if (justCompleted === hole.id) {
        a.scale = isStar ? ex.vec(0.2, 0.2) : ex.vec(1.5, 1.5);
        a.actions.scaleTo({ scale: ex.vec(1, 1), duration: isStar ? 900 : 500 });
      }
    });

    if (justCompleted !== undefined) {
      if (allDone && justCompleted === this.holes[this.holes.length - 1].id) {
        sfx.unlock();
        const msg = screenText(text('The tree is lit! Merry Christmas!', 34, '#ffffff', { weight: 2.1, stripe: '#e0303f' }), 640, 590, 60);
        add(msg);
      } else if (done > 0) {
        sfx.unlock();
      }
    }

    if (done > 0) add(makeButton('Start over', 1095, 660, 160, 40, false, () => this.openReset(), 60));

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
    const box = new ex.ScreenElement({ x: cx - 260, y: cy - 140, z: 301 });
    box.graphics.use(art.scroll(520, 280));
    this.confirm = [
      dim,
      box,
      screenText(text('Start over?', 40, BERRY, { outline: false, weight: 2 }), cx, cy - 92, 302),
      screenText(text('This clears every score\nand locks the planets again.', 18, INK, { outline: false }), cx, cy - 32, 302),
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
