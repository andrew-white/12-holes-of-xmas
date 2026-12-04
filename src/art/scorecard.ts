import * as ex from 'excalibur';
import { drawLine, lineWidth } from './lettering';

/**
 * The final scorecard, inked onto paper: column headings, then one row per hole with its number
 * and name, dot leaders, its score against par, and how many times it was retried. The
 * leaderboard uses the same rows, with a rank in place of the hole number (and on Fastest, the
 * run's time in place of the score and retries).
 */

export interface ScoreRow {
  /** The number at the left: the hole, or the rank on the leaderboard. */
  id: number;
  name: string;
  /** Best strokes minus par. */
  diff: number;
  retries: number;
  /** On the Fastest board, the run's time, which takes the place of the score and retries. */
  time?: string;
}

const INK = '#4a2414';
const HEAD = '#1c6b42';
/** Scores are always green and retries always red: in golf a minus is good, so red would mislead. */
export const SCORE_COLOR = '#1c7a46';
export const RETRY_COLOR = '#c81e3a';

/** "+2", "0", "-1": a score against par. */
export function formatDiff(diff: number): string {
  return diff > 0 ? `+${diff}` : `${diff}`;
}

/** Column centres, as fractions of the table's width. */
const SCORE_AT = 0.79;
const RETRIES_AT = 0.93;
const TIME_AT = 0.87;
/** Times are inked in a deep blue, apart from the score's green and the retries' red. */
export const TIME_COLOR = '#1f4f8f';

const canvas = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) =>
  new ex.Canvas({ width, height, cache: true, quality: 2, smoothing: true, draw });

function centred(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, cap: number, color: string, weight: number) {
  drawLine(ctx, str, x - lineWidth(str, cap, weight) / 2, y, cap, { color, weight });
}

export const HEADER_HEIGHT = 26;

export function scorecardHeader(width: number, first = 'Hole', timed = false): ex.Canvas {
  return canvas(width, HEADER_HEIGHT, (ctx) => {
    const cap = 10;
    drawLine(ctx, first, 4, 6, cap, { color: HEAD, weight: 1.6 });
    if (timed) centred(ctx, 'Time', width * TIME_AT, 6, cap, HEAD, 1.6);
    else {
      centred(ctx, 'Score', width * SCORE_AT, 6, cap, HEAD, 1.6);
      centred(ctx, 'Retries', width * RETRIES_AT, 6, cap, HEAD, 1.6);
    }
    ctx.strokeStyle = 'rgba(74, 36, 20, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_HEIGHT - 3);
    ctx.lineTo(width, HEADER_HEIGHT - 3);
    ctx.stroke();
  });
}

/** `mine` marks the player's own row on the leaderboard with a highlighter wash. */
export function scorecardRow(row: ScoreRow, width: number, height: number, banded: boolean, mine = false): ex.Canvas {
  return canvas(width, height, (ctx) => {
    const cap = Math.round(height * 0.5);
    const y = (height - cap) / 2;
    const scoreX = width * (row.time ? TIME_AT : SCORE_AT);
    const numberW = lineWidth('12.', cap, 1.6);
    const nameX = numberW + 14;
    const scoreLeft = scoreX - lineWidth(row.time ? '00:00.0' : '+00', cap, 1.8) / 2;
    const nameRoom = scoreLeft - 26 - nameX;

    // Faint banding, so the eye can follow a row across the leaders
    if (banded) {
      ctx.fillStyle = 'rgba(160, 110, 50, 0.1)';
      ctx.fillRect(0, 0, width, height);
    }
    if (mine) {
      ctx.fillStyle = 'rgba(255, 205, 70, 0.42)';
      ctx.fillRect(0, 1, width, height - 2);
    }
    const num = `${row.id}.`;
    drawLine(ctx, num, numberW - lineWidth(num, cap, 1.6), y, cap, { color: INK, weight: 1.6 });
    // Long names shrink to fit, sitting on the same baseline
    const nc = Math.min(cap, (cap * nameRoom) / lineWidth(row.name, cap, 1.6));
    drawLine(ctx, row.name, nameX, y + (cap - nc), nc, { color: INK, weight: 1.6 });

    // Dot leaders from the end of the name to the score
    ctx.fillStyle = 'rgba(74, 36, 20, 0.45)';
    for (let x = nameX + lineWidth(row.name, nc, 1.6) + 10; x < scoreLeft - 8; x += 7) {
      ctx.beginPath();
      ctx.arc(x, y + cap - 1, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (row.time) {
      centred(ctx, row.time, scoreX, y, cap, TIME_COLOR, 1.8);
      return;
    }
    centred(ctx, formatDiff(row.diff), scoreX, y, cap, SCORE_COLOR, 1.8);
    centred(ctx, `${row.retries}`, width * RETRIES_AT, y, cap, RETRY_COLOR, 1.8);
  });
}

/** The blank you sign your name in: a faint box ruled underneath, darker while you're typing. */
export function nameBlank(width: number, height: number, active: boolean): ex.Canvas {
  return canvas(width, height, (ctx) => {
    ctx.fillStyle = active ? 'rgba(255, 250, 235, 0.75)' : 'rgba(160, 110, 50, 0.1)';
    ctx.fillRect(0, 0, width, height - 3);
    ctx.strokeStyle = active ? 'rgba(165, 29, 45, 0.85)' : 'rgba(74, 36, 20, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, height - 2);
    ctx.lineTo(width, height - 2);
    ctx.stroke();
  });
}

/** One side of the leaderboard's toggle: red and underlined when it's the board showing. */
export function boardTab(label: string, active: boolean, hover: boolean): ex.Canvas {
  const cap = 13;
  const weight = active ? 1.9 : 1.6;
  const width = Math.ceil(lineWidth(label, cap, 1.9)) + 12;
  return canvas(width, 34, (ctx) => {
    const color = active ? '#a51d2d' : hover ? INK : 'rgba(74, 36, 20, 0.55)';
    drawLine(ctx, label, (width - lineWidth(label, cap, weight)) / 2, 8, cap, { color, weight });
    if (active || hover) {
      ctx.strokeStyle = active ? 'rgba(165, 29, 45, 0.8)' : 'rgba(74, 36, 20, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, 29);
      ctx.lineTo(width - 4, 29);
      ctx.stroke();
    }
  });
}
