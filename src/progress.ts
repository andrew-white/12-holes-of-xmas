/** Best scores per hole, persisted in localStorage (fails soft if storage is blocked). */

const KEY = 'twelve-holes-progress-v2';
const OLD_KEY = 'twelve-holes-progress-v1'; // before The Black Hole moved from 12 to 10, replacing Twin Moons

export interface Progress {
  /** hole id -> best strokes */
  best: Record<number, number>;
}

let cache: Progress | null = null;

export function loadProgress(): Progress {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Progress) : fromOldSave();
  } catch {
    cache = { best: {} };
  }
  return cache;
}

function fromOldSave(): Progress {
  const raw = localStorage.getItem(OLD_KEY);
  if (!raw) return { best: {} };
  const { 12: blackHole, 10: _twinMoons, ...best } = (JSON.parse(raw) as Progress).best;
  if (blackHole !== undefined) best[10] = blackHole;
  return { best };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
}

/** Record a finished hole. Returns true if it's a new best. */
export function recordScore(holeId: number, strokes: number): boolean {
  const p = loadProgress();
  const prev = p.best[holeId];
  if (prev === undefined || strokes < prev) {
    p.best[holeId] = strokes;
    save();
    return true;
  }
  return false;
}

export function isUnlocked(holeId: number): boolean {
  if (holeId === 1) return true;
  if (devUnlockAll) return true;
  return loadProgress().best[holeId - 1] !== undefined;
}

export function completedCount(): number {
  return Object.keys(loadProgress().best).length;
}

/** Wipe all saved scores (the map's "Start over"). */
export function clearProgress() {
  cache = { best: {} };
  devUnlockAll = false;
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ignore */
  }
}

let devUnlockAll = false;
export function setDevUnlockAll(on: boolean) {
  devUnlockAll = on;
}
