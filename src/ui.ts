import * as ex from 'excalibur';
import { button } from './art/draw';
import { type LetterStyle, drawLine, lineWidth } from './art/lettering';
import { sfx } from './audio/sfx';

// Lettering colors: the first four for signs over space, the rest for ink on paper.
export const CREAM = '#fff3d6';
export const GOLD = '#ffd96b';
export const FROST = '#cfe2ff';
export const ROSE = '#ff8a95';
export const INK = '#4a2414';
export const BERRY = '#a51d2d';
export const PINE = '#1c6b42';

const OUTLINE = '#140a24';

export type Align = 'left' | 'center';

export interface TextOptions {
  align?: Align;
  weight?: number;
  /** Dark edge, for lettering that sits right on the course or the stars. Default true. */
  outline?: boolean;
  stripe?: string;
}

/** A block of the game's own lettering. Change `text` (or `size`) and it redraws itself. */
export class Label extends ex.Canvas {
  readonly align: Align;
  private str = '';
  private px: number;
  private readonly style: LetterStyle;

  constructor(str: string, size: number, color: string, opts: TextOptions = {}) {
    super({ cache: true, quality: 2, smoothing: true, width: 1, height: 1, draw: (ctx) => this.paint(ctx) });
    this.px = size;
    this.align = opts.align ?? 'center';
    this.style = {
      color,
      weight: opts.weight,
      stripe: opts.stripe,
      outline: opts.outline === false ? undefined : OUTLINE,
    };
    this.text = str;
  }

  private get cap() {
    return this.px * 0.72;
  }

  private get pad() {
    return Math.ceil(this.px * 0.3);
  }

  get text(): string {
    return this.str;
  }

  set text(value: string) {
    this.str = value;
    this.resize();
  }

  set size(value: number) {
    this.px = value;
    this.resize();
  }

  private resize() {
    const lines = this.str.split('\n');
    this.width = Math.ceil(Math.max(1, ...lines.map((l) => lineWidth(l, this.cap, this.style.weight)))) + this.pad * 2;
    this.height = Math.ceil(this.cap + (lines.length - 1) * this.px * 1.3) + this.pad * 2;
    this.flagDirty();
  }

  private paint(ctx: CanvasRenderingContext2D) {
    this.str.split('\n').forEach((line, i) => {
      const inner = this.width - this.pad * 2;
      const x = this.pad + (this.align === 'center' ? (inner - lineWidth(line, this.cap, this.style.weight)) / 2 : 0);
      drawLine(ctx, line, x, this.pad + i * this.px * 1.3, this.cap, this.style);
    });
  }
}

export function text(str: string, size: number, color: string = CREAM, opts: TextOptions = {}) {
  return new Label(str, size, color, opts);
}

/** Put a label on screen. `x` is its center (or its left edge if it's left-aligned), `y` its top. */
export function screenText(label: Label, x: number, y: number, z = 101) {
  const el = new ex.ScreenElement({ x, y, z });
  el.graphics.anchor = ex.vec(label.align === 'center' ? 0.5 : 0, 0);
  el.graphics.use(label);
  return el;
}

/** The largest size, up to `size`, at which `str` fits in `maxWidth` px. */
export function fitSize(str: string, size: number, maxWidth: number, weight?: number): number {
  const width = lineWidth(str, size * 0.72, weight);
  return width > maxWidth ? (size * maxWidth) / width : size;
}

function clickable(el: ex.ScreenElement, normal: ex.Graphic, hover: ex.Graphic, onClick: () => void) {
  el.graphics.use(normal);
  el.on('pointerenter', () => el.graphics.use(hover));
  // Only a press that began here counts, so letting go of an aim over a button doesn't click it.
  let pressed = false;
  el.on('pointerdown', () => (pressed = true));
  el.on('pointerleave', () => {
    pressed = false;
    el.graphics.use(normal);
  });
  el.on('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    sfx.click();
    onClick();
  });
  return el;
}

/** A clickable ribbon. (x, y) is the top-left corner. */
export function makeButton(label: string, x: number, y: number, w: number, h: number, primary: boolean, onClick: () => void, z = 210) {
  const el = new ex.ScreenElement({ x, y, width: w, height: h, z });
  return clickable(el, button(label, w, h, false, primary), button(label, w, h, true, primary), onClick);
}

/** A clickable picture, such as a hanging bauble. (x, y) is the top-left corner. */
export function makeIcon(draw: (hover: boolean) => ex.Canvas, x: number, y: number, onClick: () => void, z = 100) {
  const normal = draw(false);
  const el = new ex.ScreenElement({ x, y, width: normal.width, height: normal.height, z });
  return clickable(el, normal, draw(true), onClick);
}

/** Floating text that drifts up and fades. World space. */
export function floatText(scene: ex.Scene, str: string, pos: ex.Vector, color: string) {
  const a = new ex.Actor({ pos: pos.add(ex.vec(0, -24)), z: 50 });
  a.graphics.use(text(str, 20, color));
  a.vel = ex.vec(0, -30);
  a.actions.delay(700).fade(0, 500).die();
  scene.add(a);
}
