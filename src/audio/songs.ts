/**
 * The soundtrack, written in a compact notation for the chiptune sequencer (music.ts).
 *
 * Melodies: space-separated notes like `C5`, `F#4:4`, `Bb5:6`, rests `r` / `r:4`.
 *   The number after ":" is the length in 16th notes (default 2 = an 8th note).
 *   "|" is a bar line, for readability only. A 4/4 bar is 16 steps; a 3/4 bar is 12.
 * Chords: one per bar, space-separated; "F+G" splits a bar into two halves.
 *   Supported: C, Cm, C7, Cmaj7, Cm7, Cdim, Csus4 (with # or b).
 * Drums: 16 characters per 4/4 bar (12 for 3/4): k kick, s snare, h hat, o open hat, j sleigh bells, . rest.
 *   Give several patterns to vary bars; they cycle.
 *
 * Every melody is original. Two nods to public-domain carols:
 *   - The Black Hole opens with the shape of "God Rest Ye Merry, Gentlemen".
 *   - Chimney Network's countermelody borrows the four-note bell figure of "Shchedryk" ("Carol of the Bells").
 */

export type BassStyle = 'octave' | 'root8' | 'walk' | 'gallop' | 'funk' | 'waltz';

export interface SongDef {
  bpm: number;
  meter?: 3 | 4;
  /** 0–0.5: delays off-beat 8ths for a shuffle feel. */
  swing?: number;
  /** Default true. One-shot jingles set false. */
  loop?: boolean;
  chords?: string;
  lead: string;
  leadDuty?: 0.125 | 0.25 | 0.5;
  /** A second melody on the other pulse channel (replaces arpeggios). */
  counter?: string;
  counterDuty?: 0.125 | 0.25 | 0.5;
  /** A written bass line; otherwise `bass` generates one from the chords. */
  bassLine?: string;
  bass?: BassStyle;
  arp?: 'up' | 'updown' | 'stab' | 'none';
  drums?: string[];
  /** Dotted-8th echo on the melodies, for the spacey tracks. */
  echo?: boolean;
  volume?: number;
}

/** Repeat a drum pattern, swapping in a fill on the last bar. */
const withFill = (main: string, fill: string, bars = 8): string[] => [...Array<string>(bars - 1).fill(main), fill];

export const SONGS = {
  // -------------------------------------------------------------------------
  // The constellation map: the main theme. Bright, sleigh-belled, hummable.
  map: {
    bpm: 144,
    chords: 'C C F C Dm G C+Am Dm+G   F C G Am F C Dm+G C',
    lead: `
      E5 G5 C6:4 B5 G5 E5:4        | D5 E5 F5 E5 D5 C5 D5:4      | F5 A5 C6:4 A5 F5 C5:4      | E5:4 G5:4 E5 D5 C5:4
      F5 F5 F5:4 A5 F5 D5:4        | G5 G5 G5:4 B5 G5 D5:4       | E5 G5 C6 B5 A5:4 E5:4      | F5:4 D5:4 G5:4 r:4
      A5:4 G5 F5 A5:4 C6:4         | G5:6 E5:2 C5:4 E5:4         | D5 E5 F5 G5 A5 G5 F5 D5    | E5:4 C5:4 A4:8
      F5 A5 C6 D6 C6:4 A5:4        | G5 E5 G5 C6:6 B5:4          | A5:4 F5:4 D5:4 B4:4        | C5:4 E5 G5 C6:4 r:4`,
    leadDuty: 0.25,
    arp: 'updown',
    bass: 'octave',
    drums: withFill('k.h.s.hjk.h.s.hj', 'k.h.s.hjk.s.sssj', 16),
  },

  // -------------------------------------------------------------------------
  // 1 Candy Cane Moon: bouncy, sugary, first-level energy.
  hole1: {
    bpm: 150,
    chords: 'F Bb C F Dm Bb Gm+C F',
    lead: `
      C5 F5 A5 C6 A5:4 F5:4      | D6 C6 Bb5 A5 G5:4 F5:4     | E5 G5 C6 E6 D6:4 C6:4      | A5:6 G5:2 F5:8
      D5 F5 A5 D6 C6:4 A5:4      | Bb5 A5 G5 F5 D5:4 F5:4     | G5:4 Bb5:4 C6:4 E5:4       | F5:4 A5 C6 F6:4 r:4`,
    leadDuty: 0.5,
    arp: 'up',
    bass: 'octave',
    drums: withFill('k.h.s.hkk.hs.h.h', 'k.h.s.hkk.s.ssss'),
  },

  // 2 Frostbite Outpost: icy and glassy; thin pulse with echo, sparse drums.
  hole2: {
    bpm: 132,
    chords: 'Am F C G Am F Dm+E Am+E',
    lead: `
      A5:4 E6:4 C6 B5 A5:4       | F5:4 A5 C6 F6:4 E6:4       | E6 D6 C6 G5 E5:4 G5:4      | D6:6 B5:2 G5:8
      A5 C6 E6 A6 G6:4 E6:4      | F6 E6 D6 C6 A5:4 C6:4      | D6:4 F6:4 E6:4 G#5:4       | A5:8 B5:4 G#5:4`,
    leadDuty: 0.125,
    echo: true,
    arp: 'updown',
    bass: 'walk',
    drums: withFill('k...h...s...h.j.', 'k...h...s.s.sjj.'),
  },

  // 3 Wrapping Paper World: hoppy and playful, lots of little rests.
  hole3: {
    bpm: 156,
    chords: 'D G A D Bm G Em+A D',
    lead: `
      F#5 A5 D6 r A5 r D6:4      | B5 r G5 r B5 D6 E6:4       | C#6 E6 A6:4 G6 E6 C#6:4    | D6:6 C#6:2 D6:4 r:4
      F#5 B5 D6 F#6 E6 D6 B5:4   | G5 B5 D6 G6 F#6 E6 D6:4    | E6:4 G6:4 A6:4 C#6:4       | D6:4 A5:4 D5:4 r:4`,
    leadDuty: 0.25,
    arp: 'stab',
    bass: 'octave',
    drums: withFill('k.hsk.h.k.hsk.hs', 'k.hsk.h.s.s.ssjj'),
  },

  // 4 Gingerbread Planet: cozy kitchen shuffle.
  hole4: {
    bpm: 118,
    swing: 0.33,
    chords: 'G Em C D G Em Am+D G',
    lead: `
      B4 D5 G5:4 F#5 G5 A5:4     | B5:4 G5:4 E5:8             | E5 G5 C6:4 B5 A5 G5:4      | F#5:4 A5:4 D5:8
      G5 A5 B5 D6 B5:4 G5:4      | E6:4 D6 B5 G5:4 E5:4       | C6:4 A5:4 D6:4 F#5:4       | G5:8 r:8`,
    leadDuty: 0.5,
    arp: 'stab',
    bass: 'walk',
    drums: withFill('k...s..hk.h.s..h', 'k...s..hk.s.s.sj'),
  },

  // 5 Toy Workshop: a wind-up toy march.
  hole5: {
    bpm: 164,
    chords: 'C G C G F C G C',
    lead: `
      C5 r E5 r G5 C6:4 r:2      | B5 r D6 r B5 G5 D5:4       | E5 G5 C6 E6 D6 C6 G5:4    | B5 A5 G5 F5 D5:4 G5:4
      A5 r C6 r F6:4 E6 D6       | C6 r G5 r E5:4 G5:4        | D6 D6 D6 r B5 C6 D6:4      | C6:4 G5 E5 C5:4 r:4`,
    leadDuty: 0.5,
    arp: 'stab',
    bass: 'walk',
    drums: withFill('k.s.k.ssk.s.k.sj', 'k.s.k.ssk.ssssss'),
  },

  // 6 Snow Globe: a music-box waltz.
  hole6: {
    bpm: 150,
    meter: 3,
    chords: 'Eb Bb Cm Ab Eb Bb Ab+Bb Eb',
    lead: `
      G5:4 Bb5:4 Eb6:4      | D6:6 C6:2 Bb5:4      | C6:4 Eb6:4 G6:4      | F6:6 Eb6:2 C6:4
      Bb5:4 G5:4 Eb5:4      | F5:4 Bb5:4 D6:4      | C6:4 Ab5:2 D6:4 F5:2 | Eb6:12`,
    leadDuty: 0.125,
    echo: true,
    arp: 'stab',
    bass: 'waltz',
    drums: ['j...h...h...'],
    volume: 1.5, // the sparse waltz reads quieter than the rest
  },

  // 7 Cocoa Giant: warm and funky.
  hole7: {
    bpm: 124,
    swing: 0.12,
    chords: 'Bb Gm Eb F Bb Gm Cm+F Bb',
    lead: `
      r D5 F5 r Bb5:4 A5 Bb5     | r G5 Bb5 D6:4 C6 Bb5 G5    | G5 Bb5 Eb6:3 D6:1 C6:4 Bb5:4 | A5:4 C6 A5 F5:8
      D6 r D6 F6:4 D6 C6 Bb5     | Bb5 r G5 Bb5:4 D6:4 r      | Eb6:4 C6:4 F6:4 A5:4       | Bb5:6 F5:2 Bb5:4 r:4`,
    leadDuty: 0.25,
    arp: 'stab',
    bass: 'funk',
    drums: withFill('k..hs.hkk.h.s.hh', 'k..hs.hkk.s.ssjj'),
  },

  // 8 Chimney Network: rooftop sneaking, with a bell-like ostinato.
  hole8: {
    bpm: 138,
    chords: 'Dm Dm Bb A Dm Gm Bb+A Dm+A',
    lead: `
      D4 r F4 r A4 r D5:4        | C5 r A4 r F4 E4 D4:4       | Bb4 r D5 r F5 E5 D5:4      | C#5:4 E5:4 A4:8
      D5 F5 A5 D6 C6 A5 F5:4     | G5 Bb5 D6:4 C6 Bb5 G5:4    | F5:4 D5:4 E5:4 C#5:4       | D5:8 A4:4 C#5:4`,
    leadDuty: 0.5,
    counter: `
      A5:4 G5 A5 F5:4 r:4        | A5:4 G5 A5 F5:4 r:4        | A5:4 G5 A5 F5:4 r:4        | A5:4 G5 A5 E5:4 r:4
      A5:4 G5 A5 F5:4 r:4        | Bb5:4 A5 Bb5 G5:4 r:4      | A5:4 G5 A5 E5:4 r:4        | A5:4 G5 A5 F5:4 r:4`,
    counterDuty: 0.125,
    bass: 'walk',
    drums: withFill('k...s.h.k.k.s...', 'k...s.h.k.k.s.ss'),
  },

  // 9 Coal Asteroid Belt: the driving action stage.
  hole9: {
    bpm: 168,
    chords: 'Em C D B7 Em C Am B7',
    lead: `
      E5 G5 B5 E6 D6 B5 G5 B5    | C6:4 E6:4 G6:4 E6:4        | F#6 E6 D6 A5 F#5:4 A5:4    | B5:6 A5:2 D#6:8
      E6 E6 r E6 D6 E6 G6:4      | G6 F#6 E6 C6 E6:4 G6:4     | A6:4 G6 E6 C6:4 A5:4       | B5:4 D#6:4 F#6:4 B6:4`,
    leadDuty: 0.25,
    arp: 'updown',
    bass: 'gallop',
    drums: withFill('k.hsk.hskkhsk.hs', 'k.hsk.hss.sssss'),
  },

  // 10 Twin Moons: floaty and dreamy, slow arps and echo.
  hole10: {
    bpm: 112,
    chords: 'A F#m D E A C#m D+E A',
    lead: `
      E5:4 A5:4 C#6:6 B5:2       | A5:4 F#5:4 C#5:8           | D5 F#5 A5 D6 C#6:4 A5:4    | B5:12 r:4
      C#6:4 E6:4 A6:6 G#6:2      | E6:4 C#6:4 G#5:8           | F#6:4 D6:4 E6:4 B5:4       | A5:12 r:4`,
    leadDuty: 0.125,
    echo: true,
    arp: 'updown',
    bass: 'root8',
    drums: withFill('k.......s...j...', 'k.......s.s.j.j.'),
  },

  // 11 Aurora Planet: shimmering, lydian-bright.
  hole11: {
    bpm: 136,
    chords: 'Bb C Bb C Gm C Eb+F Bb',
    lead: `
      D5 F5 Bb5 C6 D6:4 F6:4     | E6:6 D6:2 C6:4 G5:4        | F5 Bb5 D6 F6 E6:4 D6:4     | C6:4 E6:4 G6:8
      G6 F6 D6 Bb5 D6:4 G5:4     | E6 G6 C7:4 B6 G6 E6:4      | G6:4 Eb6:4 F6:4 C6:4       | D6:8 F5:4 Bb5:4`,
    leadDuty: 0.25,
    echo: true,
    arp: 'up',
    bass: 'octave',
    drums: withFill('k.h.s.h.k.hhs.hj', 'k.h.s.h.k.s.ssjj'),
  },

  // 12 The Black Hole: the finale. Minor-key carol, full throttle.
  hole12: {
    bpm: 176,
    chords: 'Cm Cm Ab G Cm Fm Ab+G Cm+G',
    lead: `
      C5:4 C5:4 G5:4 G5:4        | F5 Eb5 D5 C5 Bb4:4 C5:4    | D5 Eb5 F5 G5 Ab5:4 G5:4   | G5:4 F5 Eb5 D5:8
      C6 C6 Eb6 G6 F6 Eb6 D6 C6  | Ab6:4 G6 F6 Eb6:4 C6:4     | Eb6:4 C6:4 D6:4 B5:4      | C6:6 G5:2 B5:4 D6:4`,
    leadDuty: 0.25,
    arp: 'updown',
    bass: 'gallop',
    drums: withFill('kkhsk.hskkhsk.ss', 'kkhsk.hsssssssss'),
  },

  // -------------------------------------------------------------------------
  // Jingle when the ornament drops in the cup.
  clear: {
    bpm: 180,
    loop: false,
    lead: 'G5 C6 E6 G6:4 E6:2 G6:10',
    counter: 'E5 G5 C6 E6:4 C6:2 E6:10',
    counterDuty: 0.25,
    leadDuty: 0.5,
    bassLine: 'C3:6 G2:4 C3:12',
    drums: ['k.....s...k.j...', 'j.....'],
  },
} satisfies Record<string, SongDef>;

export type SongId = keyof typeof SONGS;
