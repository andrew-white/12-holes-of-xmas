import * as ex from 'excalibur';
import * as art from '../art/draw';
import { HEADER_HEIGHT, RETRY_COLOR, SCORE_COLOR, type ScoreRow, formatDiff, scorecardHeader, scorecardRow } from '../art/scorecard';
import { beatPulse, music } from '../audio/music';
import { sfx, toggleMute, unlock } from '../audio/sfx';
import type { HoleDef } from '../holes/types';
import { loadProgress, retryCount } from '../progress';
import { addStarfield } from '../starfield';
import { BERRY, INK, PINE, makeButton, screenText, text } from '../ui';
import { type MapActivation, fade } from './HoleScene';

export interface ScorecardActivation {
  /** True straight after sinking the last hole: going back then lights the star on the map. */
  finale?: boolean;
}

const CX = art.VIEW_W / 2;
const PAPER = { w: 720, h: 690, y: 14 };
const TABLE = { w: 620, y: 212, row: 29 };
const STATS_Y = 84;
const STAT_X = 165; // each big figure's distance from the middle

const ROW_GAP = 0.08; // seconds between rows inking in
const ROWS_FROM = 0.35;

interface Reveal {
  el: ex.ScreenElement;
  at: number;
  home: ex.Vector;
  kind: 'row' | 'stat' | 'fade';
}

/**
 * The scorecard after the last hole: the total against par and the number of retries, big at the
 * top, then every hole's score and retries. Retries are counted because two equal scores aren't
 * equal if one took a lot of do-overs.
 */
export class ScorecardScene extends ex.Scene {
  private readonly holes: HoleDef[];
  private dynamic: ex.Entity[] = [];
  private reveals: Reveal[] = [];
  private clock = 0;
  private finale = false;
  private leaving = false;
  private scoreFigure: ex.ScreenElement | null = null;

  constructor(holes: HoleDef[]) {
    super();
    this.holes = holes;
  }

  override onInitialize(): void {
    addStarfield(this, 1224);
    const paper = new ex.ScreenElement({ x: CX - PAPER.w / 2, y: PAPER.y, z: 10 });
    paper.graphics.use(art.scroll(PAPER.w, PAPER.h));
    this.add(paper);

    this.input.pointers.primary.on('down', () => {
      unlock();
      this.revealAll();
    });
    this.input.keyboard.on('press', (e) => {
      unlock();
      if (e.key === ex.Keys.M) return void toggleMute();
      if (this.clock < this.doneAt()) return this.revealAll();
      if (e.key === ex.Keys.Enter || e.key === ex.Keys.Space || e.key === ex.Keys.Escape) this.back();
    });
  }

  override onActivate(ctx: ex.SceneActivationContext<ScorecardActivation>): void {
    music.play('scorecard');
    this.finale = ctx.data?.finale ?? false;
    this.leaving = false;
    this.build();
  }

  private rows(): ScoreRow[] {
    const best = loadProgress().best;
    return this.holes.map((h) => ({ id: h.id, name: h.name, diff: (best[h.id] ?? h.par) - h.par, retries: retryCount(h.id) }));
  }

  private build() {
    for (const e of this.dynamic) e.kill();
    this.dynamic = [];
    this.reveals = [];
    this.clock = 0;
    const add = (el: ex.ScreenElement, at: number, kind: Reveal['kind']) => {
      el.graphics.opacity = 0;
      this.add(el);
      this.dynamic.push(el);
      this.reveals.push({ el, at, home: el.pos.clone(), kind });
      return el;
    };

    const rows = this.rows();
    const best = loadProgress().best;
    const strokes = this.holes.reduce((s, h) => s + (best[h.id] ?? 0), 0);
    const par = this.holes.reduce((s, h) => s + h.par, 0);
    const diff = strokes - par;
    const retries = rows.reduce((s, r) => s + r.retries, 0);

    const ink = { outline: false };
    add(screenText(text('Final Scorecard', 24, BERRY, { ...ink, weight: 1.9 }), CX, 48, 20), 0, 'fade');

    // The headline: the score against par, and the retries it took
    const statsAt = ROWS_FROM + rows.length * ROW_GAP + 0.25;
    add(screenText(text('Score', 14, PINE, ink), CX - STAT_X, STATS_Y, 20), statsAt, 'fade');
    add(screenText(text('Retries', 14, PINE, ink), CX + STAT_X, STATS_Y, 20), statsAt, 'fade');
    const scoreText = text(formatDiff(diff), 66, SCORE_COLOR, { ...ink, weight: 2.6 });
    this.scoreFigure = add(this.figure(scoreText, CX - STAT_X), statsAt, 'stat');
    const retryText = text(`${retries}`, 66, RETRY_COLOR, { ...ink, weight: 2.6 });
    add(this.figure(retryText, CX + STAT_X), statsAt + 0.25, 'stat');
    const parLine = `${strokes} strokes  ·  Par ${par}`;
    add(screenText(text(diff === 0 ? `${parLine}  ·  Even` : parLine, 15, INK, ink), CX - STAT_X, STATS_Y + 94, 20), statsAt + 0.4, 'fade');
    add(screenText(text(retries === 0 ? 'A clean run!' : 'Restarts and replays', 15, INK, ink), CX + STAT_X, STATS_Y + 94, 20), statsAt + 0.4, 'fade');

    // Every hole, inking in one by one
    const left = CX - TABLE.w / 2;
    const header = new ex.ScreenElement({ x: left, y: TABLE.y, z: 20 });
    header.graphics.use(scorecardHeader(TABLE.w));
    add(header, ROWS_FROM - 0.15, 'fade');
    rows.forEach((row, i) => {
      const el = new ex.ScreenElement({ x: left, y: TABLE.y + HEADER_HEIGHT + i * TABLE.row, z: 20 });
      el.graphics.use(scorecardRow(row, TABLE.w, TABLE.row, i % 2 === 1));
      add(el, ROWS_FROM + i * ROW_GAP, 'row');
    });

    const btnY = TABLE.y + HEADER_HEIGHT + rows.length * TABLE.row + 22;
    add(makeButton('Back to the tree', CX - 130, btnY, 260, 52, true, () => this.back(), 30), statsAt + 0.8, 'fade');
  }

  /** A big number, centred on x. Its anchor is its middle, so it can scale in place. */
  private figure(label: ex.Graphic, x: number): ex.ScreenElement {
    const el = new ex.ScreenElement({ x, y: STATS_Y + 56, z: 20 });
    el.graphics.anchor = ex.vec(0.5, 0.5);
    el.graphics.use(label);
    return el;
  }

  private doneAt(): number {
    return Math.max(0, ...this.reveals.map((r) => r.at)) + 0.5;
  }

  /** A click or key while it's still inking in finishes it at once. */
  private revealAll() {
    this.clock = Math.max(this.clock, this.doneAt());
  }

  private back() {
    if (this.leaving || this.clock < this.doneAt()) return;
    this.leaving = true;
    sfx.click();
    const completed = this.finale ? this.holes[this.holes.length - 1].id : undefined;
    void this.engine.goToScene<MapActivation>('map', { sceneActivationData: { completed }, sourceOut: fade('out'), destinationIn: fade('in') });
  }

  override onPreUpdate(_engine: ex.Engine, elapsed: number): void {
    const before = this.clock;
    this.clock += elapsed / 1000;
    for (const r of this.reveals) {
      const k = Math.min(1, Math.max(0, (this.clock - r.at) / (r.kind === 'stat' ? 0.4 : 0.3)));
      r.el.graphics.opacity = k;
      if (r.kind === 'row') r.el.pos = r.home.add(ex.vec(-14 * (1 - k) ** 2, 0));
      if (r.kind === 'stat') {
        // Lands with a little overshoot, and a chime as each one does
        const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
        const s = 1.5 - 0.5 * back;
        r.el.scale = ex.vec(s, s);
        if (before < r.at && this.clock >= r.at && this.clock < r.at + 0.2) sfx.unlock();
      }
    }
    // Once it's landed, the score throbs gently with the music
    const fig = this.scoreFigure;
    if (fig && this.clock > this.doneAt()) {
      const s = 1 + 0.04 * beatPulse('scorecard').pulse;
      fig.scale = ex.vec(s, s);
    }
  }
}
