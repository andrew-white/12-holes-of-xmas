import { type Boards, type HoleResult, type NameOwner, cleanName } from '../shared/leaderboard';

/**
 * Talking to the score API. Builds for itch.io point at it with VITE_SCORES_URL (see .env.production);
 * the dev server serves its own copy at /api/scores. Without either, the game has no leaderboard
 * and the scorecard works on its own.
 */

const URL = import.meta.env.VITE_SCORES_URL || (import.meta.env.DEV ? '/api/scores' : '');
export const leaderboardEnabled = URL !== '';

const PLAYER_KEY = 'twelve-holes-player';
const NAME_KEY = 'twelve-holes-name';
/** What was last posted from this device, so the scorecard knows whether it's on the board. */
const POSTED_KEY = 'twelve-holes-posted';

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** This device's id on the board: posting again replaces its entry rather than adding another. */
function playerId(): string {
  let id = stored(PLAYER_KEY);
  if (!id) {
    id = crypto.randomUUID();
    store(PLAYER_KEY, id);
  }
  return id;
}

/** The name last posted from this device. */
export function savedName(): string {
  return stored(NAME_KEY) ?? '';
}

const snapshot = (name: string, holes: HoleResult[]) => JSON.stringify({ name: cleanName(name), holes });

/** Whether exactly this name and these scores are already on the board. */
export function isPosted(name: string, holes: HoleResult[]): boolean {
  return stored(POSTED_KEY) === snapshot(name, holes);
}

async function call(init?: RequestInit): Promise<Boards> {
  const query = init ? '' : `?player=${encodeURIComponent(stored(PLAYER_KEY) ?? '')}`;
  const res = await fetch(URL + query, { ...init, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`leaderboard: ${res.status}`);
  return (await res.json()) as Boards;
}

/** Whether a name is already on the board, and if so, whether it was posted from this device. */
export async function checkName(name: string): Promise<NameOwner> {
  const query = `?check=${encodeURIComponent(cleanName(name))}&player=${encodeURIComponent(stored(PLAYER_KEY) ?? '')}`;
  const res = await fetch(URL + query, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`leaderboard: ${res.status}`);
  return ((await res.json()) as { owner: NameOwner }).owner;
}

export function fetchBoards(): Promise<Boards> {
  return call();
}

export async function postScore(name: string, holes: HoleResult[]): Promise<Boards> {
  const boards = await call({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ player: playerId(), name: cleanName(name), holes }),
  });
  store(NAME_KEY, cleanName(name));
  store(POSTED_KEY, snapshot(name, holes));
  return boards;
}
