import * as ex from 'excalibur';
import { UI_FONT, button } from './art/draw';
import { sfx } from './audio/sfx';

export const GOLD = ex.Color.fromHex('#ffd96b');
export const DIM_TEXT = ex.Color.fromHex('#c9c3e6');

export function text(str: string, size: number, color = ex.Color.White, align = ex.TextAlign.Left, bold = false) {
  return new ex.Text({
    text: str,
    font: new ex.Font({
      family: UI_FONT,
      size,
      unit: ex.FontUnit.Px,
      color,
      bold,
      textAlign: align,
      baseAlign: ex.BaseAlign.Top,
      shadow: { blur: 4, offset: ex.vec(0, 2), color: ex.Color.fromRGB(0, 0, 0, 0.6) },
    }),
  });
}

let measureCtx: CanvasRenderingContext2D | null = null;

/** The largest bold font size, up to `size`, at which `str` fits in `maxWidth` px. */
export function fitSize(str: string, size: number, maxWidth: number): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return size;
  measureCtx.font = `bold ${size}px ${UI_FONT}`;
  const width = measureCtx.measureText(str).width;
  return width > maxWidth ? Math.floor((size * maxWidth) / width) : size;
}

export function screenText(graphic: ex.Text, x: number, y: number, z = 101) {
  const el = new ex.ScreenElement({ x, y, z });
  el.graphics.use(graphic);
  return el;
}

/** A clickable screen-space button. (x, y) is the top-left corner. */
export function makeButton(label: string, x: number, y: number, w: number, h: number, primary: boolean, onClick: () => void, z = 210) {
  const el = new ex.ScreenElement({ x, y, width: w, height: h, z });
  const normal = button(label, w, h, false, primary);
  const hover = button(label, w, h, true, primary);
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

/** Floating text that drifts up and fades. World space. */
export function floatText(scene: ex.Scene, str: string, pos: ex.Vector, color: ex.Color) {
  const a = new ex.Actor({ pos: pos.add(ex.vec(0, -24)), z: 50 });
  a.graphics.use(text(str, 20, color, ex.TextAlign.Center, true));
  a.vel = ex.vec(0, -30);
  a.actions.delay(700).fade(0, 500).die();
  scene.add(a);
}
