/**
 * Tiny synthesized sound effects via Web Audio. No audio files needed.
 * The AudioContext is created lazily on the first user gesture (browser autoplay rules).
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

try {
  muted = localStorage.getItem('twelve-holes-muted') === '1';
} catch {
  /* storage unavailable */
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (muted) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return { ctx, out: master! };
  } catch {
    return null;
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem('twelve-holes-muted', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  return muted;
}

/** Call from any pointer/key handler so the context unlocks early. */
export function unlock() {
  audio();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
  const a = audio();
  if (!a) return;
  const t0 = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol: number, filterFreq: number, delay = 0) {
  const a = audio();
  if (!a) return;
  const t0 = a.ctx.currentTime + delay;
  const len = Math.ceil(a.ctx.sampleRate * dur);
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = filterFreq;
  const g = a.ctx.createGain();
  g.gain.value = vol;
  src.connect(filter).connect(g).connect(a.out);
  src.start(t0);
}

export const sfx = {
  putt(power: number) {
    tone(180 + power * 60, 0.09, 'triangle', 0.5);
    noise(0.04, 0.15 * power + 0.05, 1500);
  },
  wall(speed: number) {
    const v = Math.min(1, speed / 900);
    if (v < 0.05) return;
    tone(320 + v * 200, 0.06, 'square', 0.06 + v * 0.12);
  },
  bumper() {
    // Little sleigh-bell jingle
    tone(1568, 0.18, 'sine', 0.18);
    tone(2093, 0.14, 'sine', 0.12, 0.03);
    noise(0.08, 0.06, 6000);
  },
  ribbon() {
    tone(500, 0.18, 'sine', 0.2, 0, 900);
  },
  crack() {
    noise(0.1, 0.25, 800);
    tone(140, 0.08, 'triangle', 0.25);
  },
  break() {
    noise(0.3, 0.35, 400);
    tone(110, 0.2, 'triangle', 0.3, 0, 60);
  },
  teleport() {
    tone(300, 0.25, 'sine', 0.25, 0, 1200);
    tone(600, 0.2, 'triangle', 0.1, 0.05, 1800);
  },
  shatter() {
    noise(0.45, 0.4, 3000);
    for (let i = 0; i < 6; i++) tone(2000 + Math.random() * 3000, 0.12, 'sine', 0.08, i * 0.03);
  },
  sink() {
    // Rising major arpeggio with a bell on top
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.08));
    tone(2093, 0.6, 'sine', 0.12, 0.32);
  },
  click() {
    tone(880, 0.05, 'square', 0.06);
  },
  unlock() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.4, 'sine', 0.15, i * 0.1));
  },
};
