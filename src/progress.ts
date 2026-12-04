/** Best scores per hole, persisted in localStorage (fails soft if storage is blocked). */

const KEY = 'twelve-holes-progress-v2';
const OLD_KEY = 'twelve-holes-progress-v1'; // before The Black Hole moved from 12 to 10, replacing Twin Moons

export interface Progress {
  /** hole id -> best strokes */
  best: Record<number, number>;
  /**
   * hole id -> how many times it's been played (an attempt starts with its first putt). Every
   * attempt after the first is a retry: the retry button, leaving mid-hole, or replaying a finished
   * hole. Saves from before this was tracked count one attempt for each finished hole.
   */
  attempts?: Record<number, number>;
  /**
   * hole id -> milliseconds spent on it, over every attempt: the clock runs from arriving on a
   * hole until the ball drops, and stops on the map. Only runs started since timing began have
   * this, so a run that's partly untimed never gets a time.
   */
  time?: Record<number, number>;
}

const fresh = (): Progress => ({ best: {}, time: {} });

let cache: Progress | null = null;

export function loadProgress(): Progress {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Progress) : (fromOldSave() ?? fresh());
  } catch {
    cache = fresh();
  }
  return cache;
}

function fromOldSave(): Progress | null {
  const raw = localStorage.getItem(OLD_KEY);
  if (!raw) return null;
  const { 12: blackHole, 10: _twinMoons, ...best } = (JSON.parse(raw) as Progress).best;
  if (blackHole !== undefined) best[10] = blackHole;
  return { best };
}

let savedAt = 0;

function save() {
  savedAt = performance.now();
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

/** Count the start of a new attempt at a hole (call on its first putt). */
export function recordAttempt(holeId: number) {
  const p = loadProgress();
  p.attempts ??= {};
  p.attempts[holeId] = attempts(holeId) + 1;
  save();
}

function attempts(holeId: number): number {
  const p = loadProgress();
  return p.attempts?.[holeId] ?? (p.best[holeId] !== undefined ? 1 : 0);
}

/** Add time spent on a hole. Saved about once a second, and whenever `flush` is true. */
export function addTime(holeId: number, ms: number, flush = false) {
  const p = loadProgress();
  if (!p.time) return;
  p.time[holeId] = (p.time[holeId] ?? 0) + ms;
  if (flush || performance.now() - savedAt > 1000) save();
}

/** The run's time so far across every hole, or null if this run isn't timed. */
export function totalTime(): number | null {
  const time = loadProgress().time;
  return time ? Object.values(time).reduce((s, ms) => s + ms, 0) : null;
}

/** A hole's time, or null if this run isn't timed. */
export function holeTime(holeId: number): number | null {
  const time = loadProgress().time;
  return time ? Math.round(time[holeId] ?? 0) : null;
}

/** Whether there's anything for "Start over" to clear: a score, an attempt or time on a hole. */
export function hasProgress(): boolean {
  const p = loadProgress();
  const any = (r?: Record<number, number>) => Object.values(r ?? {}).some((n) => n > 0);
  return any(p.best) || any(p.attempts) || any(p.time);
}

/** How many times a hole has been started over. */
export function retryCount(holeId: number): number {
  return Math.max(0, attempts(holeId) - 1);
}

export function isUnlocked(holeId: number): boolean {
  if (holeId === 1) return true;
  if (devUnlockAll) return true;
  return loadProgress().best[holeId - 1] !== undefined;
}

export function completedCount(): number {
  return Object.keys(loadProgress().best).length;
}

/** Wipe all saved scores, retries and time (the map's "Start over"), starting a timed run. */
export function clearProgress() {
  cache = fresh();
  devUnlockAll = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ignore */
  }
}

let devUnlockAll = false;
export function setDevUnlockAll(on: boolean) {
  devUnlockAll = on;
}

const TIMER_KEY = 'twelve-holes-timer';

/** Whether the clock shows while you play (it always runs). */
export function timerShown(): boolean {
  try {
    return localStorage.getItem(TIMER_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTimerShown(on: boolean) {
  try {
    if (on) localStorage.setItem(TIMER_KEY, '1');
    else localStorage.removeItem(TIMER_KEY);
  } catch {
    /* ignore */
  }
}

/** "4:07.3": minutes, seconds and tenths (and hours, should anyone take that long). */
export function formatTime(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const s = Math.floor(tenths / 10);
  const secs = `${s % 60}`.padStart(2, '0') + `.${tenths % 10}`;
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${`${m % 60}`.padStart(2, '0')}:${secs}` : `${m}:${secs}`;
}
