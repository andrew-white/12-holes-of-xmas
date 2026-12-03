/**
 * Tiny synthesized sound effects via Web Audio. No audio files needed.
 * They play through the shared sfx bus once audio is unlocked by a user gesture.
 */
import { getAudio, isMuted } from './context';

export { isMuted, toggleMute, unlockAudio as unlock } from './context';

function audio(): { ctx: AudioContext; out: GainNode } | null {
  const g = getAudio();
  if (!g || isMuted()) return null;
  return { ctx: g.ctx, out: g.sfx };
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
  /** Bumping a marshmallow: a soft boing and a happy squeak. */
  squish(speed: number) {
    const v = Math.min(1, speed / 700);
    if (v < 0.04) return;
    tone(200, 0.13, 'sine', 0.12 + v * 0.16, 0, 380 + v * 180);
    if (v > 0.25) tone(990, 0.07, 'triangle', 0.03 + v * 0.05, 0.06, 1480);
  },
  bumper() {
    // Little sleigh-bell jingle
    tone(1568, 0.18, 'sine', 0.18);
    tone(2093, 0.14, 'sine', 0.12, 0.03);
    noise(0.08, 0.06, 6000);
  },
  lip(speed: number) {
    // A little metallic rattle off the cup's rim
    const v = Math.min(1, speed / 600);
    tone(1400, 0.05, 'triangle', 0.08 + v * 0.1);
    tone(1870, 0.06, 'triangle', 0.05 + v * 0.06, 0.03);
  },
  ribbon() {
    tone(500, 0.18, 'sine', 0.2, 0, 900);
  },
  /** Lighting the nth star (from 0) plays the next notes of the Twinkle tune on bells. */
  twinkle(n: number) {
    const phrases = [[1047, 1047, 1568, 1568], [1760, 1760, 1568], [1397, 1397, 1319, 1319], [1175, 1175, 1047], [1568, 1760, 2093, 2637]];
    phrases[Math.min(n, phrases.length - 1)].forEach((f, i) => {
      tone(f, 0.5, 'sine', 0.2, i * 0.13);
      tone(f * 2, 0.25, 'sine', 0.06, i * 0.13);
    });
  },
  /** Sleigh bells, as a sleigh tips the ornament out. */
  jingle() {
    [2637, 3136, 2637, 3520].forEach((f, i) => tone(f, 0.09, 'triangle', 0.05, i * 0.05));
  },
  /** The cup hopping to another light. */
  hop() {
    tone(660, 0.14, 'sine', 0.07, 0, 1320);
  },
  snow() {
    // Plowing into powder: a soft, low whump
    noise(0.16, 0.12, 250);
    tone(120, 0.12, 'sine', 0.18, 0, 70);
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
    // The ornament plunking into the cup (the victory jingle is the `clear` song)
    tone(520, 0.13, 'sine', 0.4, 0, 170);
    noise(0.05, 0.12, 2500);
    tone(230, 0.1, 'triangle', 0.22, 0.1, 150);
  },
  click() {
    tone(880, 0.05, 'square', 0.06);
  },
  unlock() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.4, 'sine', 0.15, i * 0.1));
  },
};
