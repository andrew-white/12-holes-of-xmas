/**
 * The leaderboard's rules, shared by the game and the score API so they agree on what a valid
 * entry looks like.
 */

export const HOLE_COUNT = 12;
export const NAME_MAX = 16;
/** How many entries the board shows (plus your own, if you're further down). */
export const TOP_COUNT = 10;
/** Sanity limits on a single hole. There's no stroke cap in the game, but nobody takes 40. */
export const MAX_STROKES = 40;
export const MAX_RETRIES = 999;
/** Milliseconds on one hole: a few hours is surely someone who walked away. */
export const MAX_TIME = 6 * 60 * 60 * 1000;

export interface HoleResult {
  strokes: number;
  retries: number;
  /** Milliseconds spent on the hole over every attempt. Missing if the run wasn't timed. */
  time?: number;
}

export interface Submission {
  /** A random id kept on the player's device, so posting again updates their entry. */
  player: string;
  name: string;
  holes: HoleResult[];
}

export interface BoardEntry {
  /** Equal scores with equal retries share a rank. */
  rank: number;
  name: string;
  strokes: number;
  retries: number;
  /** The run's time in milliseconds (on the Fastest board; null on the others). */
  time: number | null;
  /** This is the asking player's own entry. */
  you: boolean;
}

export interface Board {
  top: BoardEntry[];
  /** The asking player's entry, wherever it ranks (null if they have none on this board). */
  you: BoardEntry | null;
  /** How many entries there are in all. */
  players: number;
}

/**
 * There are three boards. Clean runs only takes scorecards with no retries at all (every hole
 * played exactly once), ranked by strokes. All runs takes every scorecard, ranked by strokes and
 * then retries. Fastest takes every timed scorecard, ranked by time. Each device keeps its best
 * entry on each board.
 */
export const BOARD_IDS = ['clean', 'all', 'fast'] as const;
export type BoardId = (typeof BOARD_IDS)[number];
export type Boards = Record<BoardId, Board>;

/**
 * Who a name on the board belongs to, as far as the asking device can tell: nobody yet, this
 * device, or only other devices (someone else, or the same person in another browser).
 */
export type NameOwner = 'none' | 'you' | 'other';

/** Everything the game's lettering can't draw (it's all capitals). */
const UNDRAWABLE = /[^A-Z0-9 .,!?'\-+/:()]/g;

/**
 * A name as the game can letter it: capitals, digits and a little punctuation, single spaces,
 * at most NAME_MAX long. `typing` keeps a trailing space so you can type the next word.
 */
export function cleanName(raw: string, typing = false): string {
  const name = raw.toUpperCase().replace(/[’‘]/g, "'").replace(UNDRAWABLE, '').replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX);
  return typing ? name : name.trimEnd();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPlayerId(id: unknown): id is string {
  return typeof id === 'string' && UUID.test(id);
}

const whole = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

/** Checks a submission from the wire. Returns it cleaned up, or a reason it was refused. */
export function checkSubmission(body: unknown): Submission | string {
  if (typeof body !== 'object' || body === null) return 'expected a JSON object';
  const { player, name, holes } = body as Record<string, unknown>;
  if (!isPlayerId(player)) return 'bad player id';
  const clean = typeof name === 'string' ? cleanName(name) : '';
  if (!clean) return 'a name is needed';
  if (!Array.isArray(holes) || holes.length !== HOLE_COUNT) return `expected ${HOLE_COUNT} holes`;
  const results: HoleResult[] = [];
  // A run is timed on every hole or none.
  const timed = (holes as unknown[]).some((h) => (h as Record<string, unknown> | null)?.time !== undefined);
  for (const h of holes as unknown[]) {
    const { strokes, retries, time } = (h ?? {}) as Record<string, unknown>;
    if (!whole(strokes, 1, MAX_STROKES) || !whole(retries, 0, MAX_RETRIES)) return 'bad hole result';
    if (timed && !whole(time, 0, MAX_TIME)) return 'bad hole result';
    results.push(timed ? { strokes, retries, time: time as number } : { strokes, retries });
  }
  return { player: player.toLowerCase(), name: clean, holes: results };
}
