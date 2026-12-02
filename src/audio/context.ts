/**
 * One shared Web Audio graph for the whole game:
 *
 *   sfx bus  ──┐
 *              ├── master (mute) ── speakers
 *   music bus ─┘
 *
 * Browsers only allow audio after a user gesture, so the context is created
 * in `unlockAudio()`, which input handlers call on the first click or key.
 */

export interface AudioGraph {
  ctx: AudioContext;
  sfx: GainNode;
  music: GainNode;
}

const MUTE_KEY = 'twelve-holes-muted';
const MASTER_VOLUME = 0.5;
const MUSIC_VOLUME = 0.55;

let graph: AudioGraph | null = null;
let master: GainNode | null = null;
let muted = false;
const readyListeners: (() => void)[] = [];

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* storage unavailable */
}

/** The audio graph, or null until the first user gesture has unlocked audio. */
export function getAudio(): AudioGraph | null {
  return graph;
}

/** Call from input handlers. Creates/resumes the AudioContext. */
export function unlockAudio() {
  if (!graph) {
    try {
      const ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : MASTER_VOLUME;
      master.connect(ctx.destination);
      const sfx = ctx.createGain();
      sfx.connect(master);
      const music = ctx.createGain();
      music.gain.value = MUSIC_VOLUME;
      music.connect(master);
      graph = { ctx, sfx, music };
      document.addEventListener('visibilitychange', () => {
        // Pause everything while the tab is hidden; the music scheduler waits with it.
        if (document.hidden) void ctx.suspend();
        else void ctx.resume();
      });
      // The browser can also pause audio by itself (sleep, a changed output device): pick it back up.
      const recover = () => {
        if (!document.hidden && ctx.state !== 'running') void ctx.resume().catch(() => {});
      };
      ctx.addEventListener('statechange', recover);
      window.addEventListener('focus', recover);
      for (const cb of readyListeners.splice(0)) cb();
    } catch {
      return;
    }
  }
  if (graph.ctx.state === 'suspended' && !document.hidden) void graph.ctx.resume();
}

/** Run once audio is available (immediately if it already is). */
export function onAudioReady(cb: () => void) {
  if (graph) cb();
  else readyListeners.push(cb);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (graph && master) master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, graph.ctx.currentTime, 0.02);
  return muted;
}
