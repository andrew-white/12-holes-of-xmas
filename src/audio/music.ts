/**
 * A tiny NES-style chiptune sequencer.
 *
 * Channels, like the old consoles:
 *   - lead:    pulse wave (12.5 / 25 / 50% duty) with vibrato on long notes
 *   - counter: second pulse wave, for a countermelody (optional)
 *   - arp:     fast chord arpeggios or off-beat stabs on the second pulse (when there's no countermelody)
 *   - bass:    triangle wave, either a written line or a pattern generated from the chords
 *   - drums:   noise kick/snare/hats, plus sleigh bells (and a club kick, clap and crash)
 *
 * A song can also be split into sections (intro, build, drop...), each with its own drums,
 * bass, arp and lead sound. The club kick 'K' ducks the bass and chords (sidechain pump).
 *
 * Songs are short loops written in a compact text notation (see songs.ts) and
 * scheduled ahead of time with Web Audio, so they loop seamlessly.
 */
import { getAudio, onAudioReady } from './context';
import { SONGS, type SectionDef, type SongDef, type SongId } from './songs';

const LOOKAHEAD = 0.15; // seconds of audio scheduled ahead
const TICK_MS = 25;

// ---------------------------------------------------------------------------
// Notation parsing
// ---------------------------------------------------------------------------

const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

interface NoteEvent {
  midi: number;
  len: number; // in 16th-note steps
}

/** Parse "C5 E5:4 r G#4:2 | ..." into events keyed by start step. Default length is an 8th (2 steps). */
export function parseMelody(src: string): { events: Map<number, NoteEvent>; length: number } {
  const events = new Map<number, NoteEvent>();
  let step = 0;
  for (const token of src.trim().split(/\s+/)) {
    if (token === '|' || token === '') continue;
    const [name, lenStr] = token.split(':');
    const len = lenStr ? Number(lenStr) : 2;
    if (!Number.isFinite(len) || len <= 0) throw new Error(`Bad note length in "${token}"`);
    if (name !== 'r') {
      const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
      if (!m) throw new Error(`Bad note "${token}"`);
      const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
      events.set(step, { midi: 12 * (Number(m[3]) + 1) + PITCH_CLASS[m[1]] + acc, len });
    }
    step += len;
  }
  return { events, length: step };
}

const CHORD_SHAPES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  sus4: [0, 5, 7],
};

interface Chord {
  root: number; // pitch class 0-11
  tones: number[]; // semitones above root
}

function parseChord(name: string): Chord {
  const m = /^([A-G])(#|b)?(maj7|m7|m|7|dim|sus4)?$/.exec(name);
  if (!m) throw new Error(`Bad chord "${name}"`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return { root: (PITCH_CLASS[m[1]] + acc + 12) % 12, tones: CHORD_SHAPES[m[3] ?? ''] };
}

/** "C F+G Am" → one entry per bar; "+" splits a bar into two halves; "r" is no chord. */
function parseChords(src: string): (Chord | null)[][] {
  return src.trim().split(/\s+/).map((bar) => bar.split('+').map((c) => (c === 'r' ? null : parseChord(c))));
}

// ---------------------------------------------------------------------------
// Compiled song
// ---------------------------------------------------------------------------

interface Compiled {
  id: SongId;
  def: SongDef;
  stepDur: number;
  stepsPerBar: number;
  total: number;
  loop: boolean;
  lead: Map<number, NoteEvent>;
  counter: Map<number, NoteEvent> | null;
  bassLine: Map<number, NoteEvent> | null;
  chords: (Chord | null)[][] | null;
  /** One entry per bar: which section it's in, and the bar that section starts on. */
  sections: { def: SectionDef; start: number }[] | null;
}

const compiledCache = new Map<SongId, Compiled>();

export function compile(id: SongId): Compiled {
  const cached = compiledCache.get(id);
  if (cached) return cached;
  const def: SongDef = SONGS[id];
  const meter = def.meter ?? 4;
  const stepsPerBar = meter * 4;
  const lead = parseMelody(def.lead);
  const counter = def.counter ? parseMelody(def.counter) : null;
  const bassLine = def.bassLine ? parseMelody(def.bassLine) : null;
  const chords = def.chords ? parseChords(def.chords) : null;
  const total = lead.length;
  const loop = def.loop ?? true;

  // Catch typos early: every part of a looping song must be the same length.
  const problems: string[] = [];
  if (loop && total % stepsPerBar !== 0) problems.push(`lead is ${total} steps, not a whole number of ${stepsPerBar}-step bars`);
  if (counter && counter.length !== total) problems.push(`counter is ${counter.length} steps, lead is ${total}`);
  if (bassLine && loop && bassLine.length !== total) problems.push(`bassLine is ${bassLine.length} steps, lead is ${total}`);
  if (chords && chords.length * stepsPerBar !== total) problems.push(`${chords.length} chord bars, but lead has ${total / stepsPerBar} bars`);
  const sections = def.sections
    ? def.sections.reduce<{ def: SectionDef; start: number }[]>((bars, sec) => {
        const start = bars.length;
        for (let i = 0; i < sec.bars; i++) bars.push({ def: sec, start });
        return bars;
      }, [])
    : null;
  if (sections && sections.length * stepsPerBar !== total) problems.push(`sections cover ${sections.length} bars, but lead has ${total / stepsPerBar}`);
  if (problems.length) throw new Error(`Song "${id}": ${problems.join('; ')}`);

  const c: Compiled = {
    id,
    def,
    stepDur: 60 / def.bpm / 4,
    stepsPerBar,
    total,
    loop,
    lead: lead.events,
    counter: counter?.events ?? null,
    bassLine: bassLine?.events ?? null,
    chords,
    sections,
  };
  compiledCache.set(id, c);
  return c;
}

// ---------------------------------------------------------------------------
// Voices
// ---------------------------------------------------------------------------

const waveCache = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  let map = waveCache.get(ctx);
  if (!map) waveCache.set(ctx, (map = new Map()));
  let wave = map.get(duty);
  if (!wave) {
    const n = 48;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    wave = ctx.createPeriodicWave(real, imag);
    map.set(duty, wave);
  }
  return wave;
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buf);
  }
  return buf;
}

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function pulse(ctx: BaseAudioContext, out: AudioNode, midi: number, t: number, dur: number, duty: number, vol: number, vibrato: boolean, detune = 0) {
  const osc = ctx.createOscillator();
  osc.detune.value = detune; // cents
  osc.setPeriodicWave(pulseWave(ctx, duty));
  osc.frequency.value = freq(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.setTargetAtTime(vol * 0.65, t + 0.01, 0.09);
  g.gain.setTargetAtTime(0, t + Math.max(0.02, dur - 0.02), 0.012);
  osc.connect(g).connect(out);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.15);
    depth.gain.linearRampToValueAtTime(22, t + 0.4); // cents
    lfo.connect(depth).connect(osc.detune);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
  }
  osc.start(t);
  osc.stop(t + dur + 0.1);
}

/** A fat, detuned stack of pulses: the chip version of a club supersaw. */
function superPulse(ctx: BaseAudioContext, out: AudioNode, midi: number, t: number, dur: number, duty: number, vol: number, vibrato: boolean) {
  pulse(ctx, out, midi, t, dur, duty, vol * 0.75, vibrato, -9);
  pulse(ctx, out, midi, t, dur, duty, vol * 0.75, vibrato, 9);
  pulse(ctx, out, midi + 12, t, dur, 0.125, vol * 0.3, false);
}

/** A noise sweep that climbs for `dur` seconds, for build-ups. */
function riser(ctx: BaseAudioContext, out: AudioNode, t: number, dur: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.5;
  filter.frequency.setValueAtTime(400, t);
  filter.frequency.exponentialRampToValueAtTime(9000, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.002, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
  src.connect(filter).connect(g).connect(out);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function triangle(ctx: BaseAudioContext, out: AudioNode, midi: number, t: number, dur: number, vol: number) {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.setTargetAtTime(0, t + Math.max(0.02, dur - 0.025), 0.012);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.1);
}

function noiseHit(ctx: BaseAudioContext, out: AudioNode, t: number, type: BiquadFilterType, f: number, q: number, vol: number, decay: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = f;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(filter).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.02);
}

function drum(ctx: BaseAudioContext, out: AudioNode, ch: string, t: number, level = 1) {
  switch (ch) {
    case 'k': {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
      break;
    }
    case 's':
      noiseHit(ctx, out, t, 'bandpass', 1800, 0.8, 0.28 * level, 0.13);
      triangle(ctx, out, 54, t, 0.05, 0.12 * level);
      break;
    case 'K': {
      // Club kick: a click on top, a longer boom underneath
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.62, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
      noiseHit(ctx, out, t, 'highpass', 3000, 0.7, 0.1, 0.012);
      break;
    }
    case 'c': // clap: a few hands, not quite together
      for (let i = 0; i < 3; i++) noiseHit(ctx, out, t + i * 0.011, 'bandpass', 1500, 1.1, 0.2, i === 2 ? 0.14 : 0.02);
      break;
    case 'x':
      noiseHit(ctx, out, t, 'highpass', 5000, 0.5, 0.16, 1.4);
      break;
    case 'h':
      noiseHit(ctx, out, t, 'highpass', 7500, 0.7, 0.07, 0.035);
      break;
    case 'o':
      noiseHit(ctx, out, t, 'highpass', 7000, 0.7, 0.06, 0.18);
      break;
    case 'j': // sleigh bells: a quick shimmer of high, narrow noise
      for (let i = 0; i < 3; i++) noiseHit(ctx, out, t + i * 0.028, 'bandpass', 8500 + i * 600, 5, 0.09, 0.06);
      break;
  }
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------

/** Plays one compiled song into `dest`, scheduling notes just ahead of time. */
export class SongPlayer {
  readonly song: Compiled;
  private readonly ctx: BaseAudioContext;
  readonly gain: GainNode;
  private readonly melodyBus: GainNode;
  /** Bass and chords: the club kick ducks this bus. */
  private readonly pumpBus: GainNode;
  private readonly origin: number;
  private step = 0;
  stopped = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: BaseAudioContext, dest: AudioNode, song: Compiled, startAt: number) {
    this.ctx = ctx;
    this.song = song;
    this.origin = startAt;
    this.gain = ctx.createGain();
    this.gain.gain.value = song.def.volume ?? 1;
    this.gain.connect(dest);
    this.pumpBus = ctx.createGain();
    this.pumpBus.connect(this.gain);

    // Lead + counter go through an optional echo for the spacey tracks.
    this.melodyBus = ctx.createGain();
    this.melodyBus.connect(this.gain);
    if (song.def.echo) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = song.stepDur * 3; // dotted 8th
      const feedback = ctx.createGain();
      feedback.gain.value = 0.3;
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      this.melodyBus.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(this.gain);
    }
  }

  /** How many beats (quarter notes) into the song it is at audio time `t`. */
  beatAt(t: number): number {
    return Math.max(0, (t - this.origin) / (this.song.stepDur * 4));
  }

  private timeOf(step: number): number {
    const { stepDur, def } = this.song;
    const swing = def.swing ?? 0;
    // Swing delays every off-beat 8th.
    return this.origin + step * stepDur + (step % 4 >= 2 ? swing * stepDur : 0);
  }

  /** Schedule everything that starts before `until`. Returns false once a one-shot song has finished. */
  schedule(until: number): boolean {
    const s = this.song;
    while (!this.stopped) {
      if (!s.loop && this.step >= s.total) {
        const end = this.timeOf(s.total) + 0.3;
        if (until >= end) {
          this.stopped = true;
          this.onEnd?.();
        }
        break;
      }
      const t = this.timeOf(this.step);
      if (t >= until) break;
      this.playStep(this.step % s.total, t);
      this.step++;
    }
    return !this.stopped;
  }

  private chordAt(pos: number): Chord | null {
    const { chords, stepsPerBar } = this.song;
    if (!chords) return null;
    const bar = chords[Math.floor(pos / stepsPerBar) % chords.length];
    return pos % stepsPerBar >= stepsPerBar / 2 && bar.length > 1 ? bar[1] : bar[0];
  }

  private playStep(pos: number, t: number) {
    const { ctx } = this;
    const s = this.song;
    const def = s.def;
    const dur = s.stepDur;
    const inBar = pos % s.stepsPerBar;
    const bar = Math.floor(pos / s.stepsPerBar);
    const meter = def.meter ?? 4;
    const section = s.sections?.[bar];
    const sec = section?.def;
    const arp = sec?.arp ?? def.arp;
    const bass = sec?.bass ?? def.bass;

    if (section && sec?.build && bar === section.start && inBar === 0) {
      riser(ctx, this.gain, t, sec.bars * s.stepsPerBar * dur);
    }

    const lead = s.lead.get(pos);
    if (lead) {
      const voice = sec?.lead === 'super' ? superPulse : pulse;
      voice(ctx, this.melodyBus, lead.midi, t, lead.len * dur, sec?.leadDuty ?? def.leadDuty ?? 0.25, 0.16, lead.len >= 6);
    }

    if (s.counter) {
      const n = s.counter.get(pos);
      if (n) pulse(ctx, this.melodyBus, n.midi, t, n.len * dur, def.counterDuty ?? 0.125, 0.09, n.len >= 6);
    }

    const chord = this.chordAt(pos);

    // Arpeggios / stabs (only when the second pulse isn't busy with a countermelody, unless the song is arranged in sections)
    if (chord && (!s.counter || s.sections) && arp && arp !== 'none') {
      const tones = [...chord.tones, 12];
      const base = 60 + chord.root; // around middle C
      if (arp === 'up' || arp === 'updown') {
        const seq = arp === 'up' ? tones : [...tones, ...tones.slice(1, -1).reverse()];
        pulse(ctx, this.pumpBus, base + seq[inBar % seq.length], t, dur * 0.9, 0.125, 0.05, false);
      } else if (arp === 'stab') {
        const hit = meter === 3 ? inBar === 4 || inBar === 8 : inBar % 4 === 2;
        if (hit) for (const tone of chord.tones.slice(0, 3)) pulse(ctx, this.pumpBus, base + tone, t, dur * 1.4, 0.25, 0.04, false);
      } else if (arp === 'club') {
        // Syncopated, detuned chord stabs
        if ([0, 3, 6, 10, 13].includes(inBar)) {
          for (const tone of chord.tones.slice(0, 3)) {
            pulse(ctx, this.pumpBus, base + tone, t, dur * 1.8, 0.5, 0.04, false, -8);
            pulse(ctx, this.pumpBus, base + tone, t, dur * 1.8, 0.5, 0.04, false, 8);
          }
        }
      }
    }

    // Bass
    if (s.bassLine) {
      const n = s.bassLine.get(pos);
      if (n) triangle(ctx, this.pumpBus, n.midi, t, n.len * dur, 0.3);
    } else if (chord && bass) {
      const root = 36 + chord.root; // octave 2
      const fifth = root + 7;
      const play = (midi: number, steps: number, vol = 0.3) => triangle(ctx, this.pumpBus, midi, t, steps * dur, vol);
      switch (bass) {
        case 'octave': // the classic chiptune bounce
          if (inBar % 2 === 0) play(inBar % 4 === 0 ? root : root + 12, 1.8);
          break;
        case 'root8':
          if (inBar % 2 === 0) play(root, 1.8);
          break;
        case 'walk':
          if (inBar % 4 === 0) play([root, fifth, root + 12, fifth][(inBar / 4) % 4], 3.6);
          break;
        case 'gallop':
          if (inBar % 4 === 0 || inBar % 4 === 2) play(root, 1.6);
          else if (inBar % 4 === 3) play(root + 12, 0.9);
          break;
        case 'funk': {
          const hits: Record<number, number> = { 0: root, 3: root, 6: root + 12, 8: root, 10: fifth, 11: root + 12, 14: root + 10 };
          if (hits[inBar] !== undefined) play(hits[inBar], 1.6);
          break;
        }
        case 'waltz':
          if (inBar === 0) play(root, 3.6);
          break;
        case 'offbeat': // the club bounce: every gap between kicks
          if (inBar % 4 === 2) {
            play(root, 1.8, 0.42);
            pulse(ctx, this.pumpBus, root + 12, t, dur * 1.6, 0.5, 0.09, false);
          }
          break;
        case 'rolling': // three 16ths between kicks
          if (inBar % 4 !== 0) {
            play(root, 0.9, 0.6);
            pulse(ctx, this.pumpBus, inBar % 4 === 2 ? root + 24 : root + 12, t, dur * 0.8, 0.25, 0.13, false);
          }
          break;
        case 'hold': {
          const split = s.chords![bar].length > 1;
          if (inBar === 0 || (split && inBar === s.stepsPerBar / 2)) play(root, split ? s.stepsPerBar / 2 : s.stepsPerBar, 0.16);
          break;
        }
      }
    }

    // Drums ("/" separates layers that play together)
    const drums = sec?.drums ?? def.drums;
    if (drums?.length) {
      const barInSection = bar - (section?.start ?? 0);
      // In a build, the drums swell from soft to full.
      const level = sec?.build ? 0.3 + 0.7 * ((barInSection * s.stepsPerBar + inBar) / (sec.bars * s.stepsPerBar)) : 1;
      for (const layer of drums[barInSection % drums.length].split('/')) {
        const ch = layer[inBar];
        if (!ch || ch === '.') continue;
        if (ch === 'K') {
          this.pumpBus.gain.setValueAtTime(0.3, t);
          this.pumpBus.gain.linearRampToValueAtTime(1, t + dur * 2.4);
        }
        drum(ctx, this.gain, ch, t, level);
      }
    }
  }

  fadeOut(seconds: number) {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0, now + seconds);
    setTimeout(() => this.gain.disconnect(), (seconds + 1.5) * 1000);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

let current: SongPlayer | null = null;
let stinger: SongPlayer | null = null;
let wanted: SongId | null = null;
let timer: number | null = null;

function tick() {
  const a = getAudio();
  if (!a) return;
  const until = a.ctx.currentTime + LOOKAHEAD;
  current?.schedule(until);
  if (stinger && !stinger.schedule(until)) stinger = null;
}

function ensureTimer() {
  if (timer === null) timer = window.setInterval(tick, TICK_MS);
}

function start(id: SongId) {
  const a = getAudio();
  if (!a) return;
  current?.fadeOut(0.4);
  stinger?.fadeOut(0.2);
  stinger = null;
  current = new SongPlayer(a.ctx, a.music, compile(id), a.ctx.currentTime + 0.08);
  ensureTimer();
  tick();
}

export const music = {
  /** Loop a song. Does nothing if it's already playing. Waits for audio to be unlocked if needed. */
  play(id: SongId) {
    wanted = id;
    if (current && !current.stopped && current.song.id === id) return;
    onAudioReady(() => {
      if (wanted === id && !(current && !current.stopped && current.song.id === id)) start(id);
    });
  },

  /** Fade out the loop and play a one-shot jingle (e.g. sinking a hole). */
  stinger(id: SongId) {
    const a = getAudio();
    wanted = null;
    current?.fadeOut(0.15);
    current = null;
    if (!a) return;
    stinger?.fadeOut(0.1);
    stinger = new SongPlayer(a.ctx, a.music, compile(id), a.ctx.currentTime + 0.05);
    ensureTimer();
    tick();
  },

  /**
   * How many beats into the playing loop we are, as heard (allowing for the output latency), or
   * null if nothing's playing (or the browser is still holding audio back). The fraction is how far through the current beat.
   */
  beat(): number | null {
    const a = getAudio();
    if (!a || a.ctx.state !== 'running' || !current || current.stopped) return null;
    return current.beatAt(a.ctx.currentTime - (a.ctx.outputLatency || 0));
  },

  /** The tempo of the playing loop (or of `fallback`, if nothing's playing), in beats per minute. */
  bpm(fallback: SongId): number {
    return (current && !current.stopped ? current.song : compile(fallback)).def.bpm;
  },

  stop() {
    wanted = null;
    current?.fadeOut(0.4);
    current = null;
  },
};

/**
 * Where we are in the beat of the playing loop: `frac` runs 0→1 through each beat, and `pulse` is
 * 1 right on the beat (a little less off the bar's downbeat), dying away before the next. With no
 * music playing it keeps time at `fallback`'s tempo, so things still throb when muted.
 */
export function beatPulse(fallback: SongId): { frac: number; pulse: number } {
  const beat = music.beat() ?? (performance.now() / 1000) * (music.bpm(fallback) / 60);
  const frac = beat - Math.floor(beat);
  const accent = Math.floor(beat) % 4 === 0 ? 1 : 0.6;
  return { frac, pulse: accent * Math.exp(-frac * 5) };
}

/**
 * Dev helper: render a song offline and measure its levels (catches clipping and silent songs).
 * Usage in the console: `(await import('/src/audio/music.ts')).measure('map', 8)`
 */
export async function measure(id: SongId, seconds: number): Promise<{ peak: number; rms: number }> {
  const rate = 22050;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate);
  const bus = ctx.createGain();
  bus.gain.value = 0.5 * 0.55; // master * music volume, as in the game
  bus.connect(ctx.destination);
  const player = new SongPlayer(ctx, bus, compile(id), 0.02);
  player.schedule(seconds);
  const buf = await ctx.startRendering();
  const d = buf.getChannelData(0);
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    peak = Math.max(peak, Math.abs(d[i]));
    sum += d[i] * d[i];
  }
  return { peak, rms: Math.sqrt(sum / d.length) };
}
