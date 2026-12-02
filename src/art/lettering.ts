/**
 * The game's own lettering: single-stroke capitals drawn like bent tubes of candy or icing.
 * Each glyph is an SVG path on a grid where capitals are 10 units tall. No font files needed.
 */

/** [advance width, path] */
const GLYPHS: Record<string, [number, string]> = {
  A: [8, 'M0 10L4 0L8 10M1.6 6.6H6.4'],
  B: [6.4, 'M0 0V10H3.6A2.7 2.7 0 0 0 3.6 4.6H0M0 0H3.2A2.3 2.3 0 0 1 3.2 4.6'],
  C: [8.6, 'M8.6 1.8A5 5 0 1 0 8.6 8.2'],
  D: [7.6, 'M0 0V10H2.8A5 5 0 0 0 2.8 0H0'],
  E: [5.8, 'M5.8 0H0V10H5.8M0 4.9H4.9'],
  F: [5.6, 'M5.6 0H0V10M0 5H4.7'],
  G: [9.3, 'M8.6 1.8A5 5 0 1 0 9.3 7.4V5.4H5.9'],
  H: [7.2, 'M0 0V10M7.2 0V10M0 5H7.2'],
  I: [0, 'M0 0V10'],
  J: [4.8, 'M4.8 0V7.4A2.4 2.5 0 0 1 0 7.4'],
  K: [6.6, 'M0 0V10M6.6 0L0 6.2M2.6 3.9L6.8 10'],
  L: [5.2, 'M0 0V10H5.2'],
  M: [9, 'M0 10V0L4.5 6.4L9 0V10'],
  N: [7.4, 'M0 10V0L7.4 10V0'],
  O: [10, 'M5 0A5 5 0 1 0 5 10A5 5 0 1 0 5 0'],
  P: [6.2, 'M0 10V0H3.5A2.8 2.8 0 0 1 3.5 5.6H0'],
  Q: [10, 'M5 0A5 5 0 1 0 5 10A5 5 0 1 0 5 0M6.4 6.6L9.8 10.4'],
  R: [6.6, 'M0 10V0H3.5A2.8 2.8 0 0 1 3.5 5.6H0M3.3 5.6L6.6 10'],
  S: [6.4, 'M6.2 1.5C5.4 .4 4.3 0 3.2 0C1.5 0 .2 1 .2 2.5C.2 4.2 1.6 4.6 3.3 5C5 5.3 6.4 5.8 6.4 7.4C6.4 9 5 10 3.2 10C1.8 10 .7 9.4 0 8.3'],
  T: [6.8, 'M0 0H6.8M3.4 0V10'],
  U: [7.2, 'M0 0V6.4A3.6 3.6 0 0 0 7.2 6.4V0'],
  V: [7.8, 'M0 0L3.9 10L7.8 0'],
  W: [11, 'M0 0L2.8 10L5.5 2.6L8.2 10L11 0'],
  X: [6.8, 'M0 0L6.8 10M6.8 0L0 10'],
  Y: [7, 'M0 0L3.5 5.2L7 0M3.5 5.2V10'],
  Z: [6.8, 'M0 0H6.8L0 10H6.8'],
  '0': [7, 'M3.5 0C1 0 0 2.5 0 5C0 7.5 1 10 3.5 10C6 10 7 7.5 7 5C7 2.5 6 0 3.5 0'],
  '1': [2.6, 'M0 2.2L2.6 0V10'],
  '2': [6.4, 'M.1 2.8C.2 1 1.4 0 3.2 0C5 0 6.2 1.1 6.2 2.8C6.2 5 3 7.2 0 10H6.4'],
  '3': [6.4, 'M.2 1.5C1 .4 2 0 3.1 0C4.9 0 6 1 6 2.4C6 3.9 4.9 4.7 2.8 4.7C5.2 4.7 6.4 5.7 6.4 7.3C6.4 9 5.1 10 3.2 10C1.8 10 .7 9.5 0 8.4'],
  '4': [7, 'M5 10V0L0 7H7'],
  '5': [6.4, 'M5.8 0H1L.6 4.5C1.4 4 2.2 3.8 3.1 3.8C5 3.8 6.4 5 6.4 6.9C6.4 8.8 5 10 3.1 10C1.8 10 .7 9.5 0 8.5'],
  '6': [6.6, 'M5.2 .2C2 1 0 4 0 6.7A3.3 3.3 0 1 0 6.6 6.7A3.3 3.3 0 1 0 0 6.7'],
  '7': [6.2, 'M0 0H6.2L2.2 10'],
  '8': [6, 'M3 0A2.4 2.35 0 1 0 3 4.7A2.4 2.35 0 1 0 3 0M3 4.7A3 2.65 0 1 0 3 10A3 2.65 0 1 0 3 4.7'],
  '9': [6.6, 'M1.4 9.8C4.6 9 6.6 6 6.6 3.3A3.3 3.3 0 1 0 0 3.3A3.3 3.3 0 1 0 6.6 3.3'],
  '.': [0, 'M0 9.9V10'],
  ',': [0.8, 'M.8 9.6L0 11.8'],
  '!': [0, 'M0 0V6.6M0 9.9V10'],
  '?': [5.4, 'M0 2.3C.2 .9 1.3 0 2.7 0C4.3 0 5.4 1 5.4 2.6C5.4 4.7 2.7 4.8 2.7 7M2.7 9.9V10'],
  "'": [0, 'M0 0V2.2'],
  '-': [3.4, 'M0 5.4H3.4'],
  '+': [4.8, 'M2.4 2.9V7.7M0 5.3H4.8'],
  '/': [4.2, 'M4.2 0L0 10'],
  ':': [0, 'M0 3.6V3.7M0 9.6V9.7'],
  '(': [1.8, 'M1.8 -.6C-.6 3 -.6 7 1.8 10.6'],
  ')': [1.8, 'M0 -.6C2.4 3 2.4 7 0 10.6'],
  '·': [0, 'M0 5V5.1'],
};
/** Space between letters: heavier strokes need more room. */
const gap = (weight = 1.5) => 2.7 + Math.max(0, weight - 1.5) * 2.2;
const SPACE = 5;
const paths = new Map<string, Path2D>();

export interface LetterStyle {
  color: string;
  /** Stroke thickness on the 10-unit grid. */
  weight?: number;
  /** Drawn behind the letters, so they read on any background. */
  outline?: string;
  outlineWeight?: number;
  /** Candy-cane stripes along the letters. */
  stripe?: string;
}

const clean = (str: string) => str.toUpperCase().replace(/[’‘]/g, "'");

/** Width in px of a line of lettering whose capitals are `cap` px tall. */
export function lineWidth(str: string, cap: number, weight?: number): number {
  let w = 0;
  for (const ch of clean(str)) w += ch === ' ' ? SPACE : (GLYPHS[ch]?.[0] ?? 0) + gap(weight);
  return Math.max(0, w - gap(weight)) * (cap / 10);
}

/** Draw one line. (x, y) is the top left of the capitals. */
export function drawLine(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, cap: number, style: LetterStyle) {
  const k = cap / 10;
  const weight = style.weight ?? 1.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pass = (color: string, width: number, dash: number[] = []) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    if (dash.length) ctx.lineCap = 'butt';
    ctx.save();
    for (const ch of clean(str)) {
      const glyph = GLYPHS[ch];
      if (glyph) {
        let path = paths.get(ch);
        if (!path) paths.set(ch, (path = new Path2D(glyph[1])));
        ctx.stroke(path);
      }
      ctx.translate(ch === ' ' ? SPACE : (glyph?.[0] ?? 0) + gap(weight), 0);
    }
    ctx.restore();
  };
  if (style.outline) pass(style.outline, weight + (style.outlineWeight ?? 1.8));
  pass(style.color, weight);
  if (style.stripe) {
    pass(style.stripe, weight, [weight * 0.5, weight * 2.1]); // a few thin stripes, so the letters stay readable
    // A thin gloss along the tube
    ctx.lineCap = 'round';
    ctx.translate(-weight * 0.16, -weight * 0.16);
    pass('rgba(255, 255, 255, 0.35)', weight * 0.18);
  }
  ctx.restore();
}
