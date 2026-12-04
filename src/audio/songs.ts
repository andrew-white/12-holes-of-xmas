/**
 * The soundtrack, written in a compact notation for the chiptune sequencer (music.ts).
 *
 * Melodies: space-separated notes like `C5`, `F#4:4`, `Bb5:6`, rests `r` / `r:4`.
 *   The number after ":" is the length in 16th notes (default 2 = an 8th note).
 *   "|" is a bar line, for readability only. A 4/4 bar is 16 steps; a 3/4 bar is 12.
 * Chords: one per bar, space-separated; "F+G" splits a bar into two halves; "r" is no chord.
 *   Supported: C, Cm, C7, Cmaj7, Cm7, Cdim, Csus4 (with # or b).
 * Drums: 16 characters per 4/4 bar (12 for 3/4): k kick, s snare, h hat, o open hat, j sleigh bells, . rest.
 *   Also K club kick (ducks bass and chords), c clap, x crash. "/" layers patterns that play together.
 *   Give several patterns to vary bars; they cycle.
 * Sections: an optional list of blocks (intro, build, drop...) that override drums, bass, arp and lead sound.
 *
 * The map is a club remix of the carol "The Twelve Days of Christmas" (tune as published by Frederic Austin, 1909).
 * Hole 1 is a club remix of "Up on the Housetop" (Benjamin Hanby, 1864).
 * Hole 2 is a club remix of "Jingle Bells" (James Pierpont, 1857).
 * Hole 3 is a club remix of "Jolly Old Saint Nicholas" (traditional, 1800s).
 * Hole 4 is a club remix of the "Dance of the Sugar Plum Fairy" and "Russian Dance" from Tchaikovsky's Nutcracker Suite (1892).
 * Hole 5 is a club remix of "Carol of the Bells" ("Shchedryk", Mykola Leontovych, 1916).
 * Hole 6 is a club remix of "Over the River and Through the Wood" (Lydia Maria Child's 1844 poem, traditional tune).
 * Hole 7 is a club remix of "We Wish You a Merry Christmas" (traditional English), in the same key as the sink jingle.
 * Hole 8 is a club remix of "Deck the Halls" (Welsh, traditional).
 * Hole 9 is a club remix of "Good King Wenceslas" (the tune is "Tempus adest floridum", Piae Cantiones, 1582).
 * Hole 10 is a club remix of "I Saw Three Ships" (traditional English).
 * Hole 11 is a club remix of "O Tannenbaum" (German folk tune; Ernst Anschütz's words, 1824).
 * Hole 12 is a club remix of "Twinkle, Twinkle, Little Star" (French, 1700s) with a "Jingle Bells" tag.
 * The scorecard is a club remix of the March from Tchaikovsky's Nutcracker (1892).
 * The jingle for sinking a putt is the last line of "We Wish You a Merry Christmas" (traditional).
 */

export type BassStyle = 'octave' | 'root8' | 'walk' | 'gallop' | 'funk' | 'waltz' | 'offbeat' | 'rolling' | 'hold' | 'none';
export type ArpStyle = 'up' | 'updown' | 'stab' | 'club' | 'none';
type Duty = 0.125 | 0.25 | 0.5;

/** A stretch of bars with its own arrangement. Anything left out falls back to the song's setting. */
export interface SectionDef {
  bars: number;
  drums?: string[];
  bass?: BassStyle;
  arp?: ArpStyle;
  /** 'super' stacks detuned pulses for a big club lead. */
  lead?: 'pulse' | 'super';
  leadDuty?: Duty;
  /** Build-up: a noise riser across the section, and drums that swell. */
  build?: boolean;
}

export interface SongDef {
  bpm: number;
  meter?: 3 | 4;
  /** 0–0.5: delays off-beat 8ths for a shuffle feel. */
  swing?: number;
  /** Default true. One-shot jingles set false. */
  loop?: boolean;
  chords?: string;
  lead: string;
  leadDuty?: Duty;
  /** A second melody on the other pulse channel (replaces arpeggios, unless the song has sections). */
  counter?: string;
  counterDuty?: Duty;
  /** A written bass line; otherwise `bass` generates one from the chords. */
  bassLine?: string;
  bass?: BassStyle;
  arp?: ArpStyle;
  drums?: string[];
  /** Must add up to the song's length in bars. */
  sections?: SectionDef[];
  /** Dotted-8th echo on the melodies, for the spacey tracks. */
  echo?: boolean;
  volume?: number;
}

/** Repeat a drum pattern, swapping in a fill on the last bar. */
const withFill = (main: string, fill: string, bars = 8): string[] => [...Array<string>(bars - 1).fill(main), fill];

const rep = (token: string, times: number): string => Array<string>(times).fill(token).join(' ');

// Building blocks for the map's remix of "The Twelve Days of Christmas" (in F).
const DAY_OF = 'C5:4 F5 F5 F5:4 E5 F5'; // "[On the] first day of Christmas my"
const TRUE_LOVE = 'G5 A5 Bb5 G5 A5:8'; // "true love sent to me"
const PARTRIDGE = 'C6:4 D6 Bb5 A5 F5 G5:4'; // "partridge in a pear [tree]"
const PARTRIDGE_LOW = 'A5:4 Bb5 G5 F5 C5 E5:4';
const TREE_FILL = 'r:4 C6 A5 F5 C5 r:4';
const RIFF = 'C6:3 C6:3 G5 A5 Bb5 G5:4'; // "twelve drummers drumming", squared into 4/4
const RIFF_LOW = 'A5:3 A5:3 E5 F5 G5 E5:4';
const KICK = 'K...K...K...K...';
const CLAP = '....c.......c...';
const OPEN = '..o...o...o...o.';
const BELLS = 'j.......j.......';
const DROP = `${KICK}/${CLAP}/${OPEN}/h.hhh.hhh.hhh.hh/${BELLS}`;

// Building blocks for hole 1's remix of "Up on the Housetop" (in D).
const HOUSETOP = 'A5:4 A5 B5 A5:4 F#5 E5';
const HOUSETOP_END = 'A5:4 A5 B5 A5:4 F#5 F#5 | E5:4 A5:4 D5:8';
const HOUSETOP_FILLS = `
  r:16 | r:8 D6 A5 F#5 D5 | r:16 | r:8 C#6 A5 E5 C#5
  r:16 | r:8 D6 A5 F#5 D5 | r:16 | r:8 F#5 A5 D6:4`;
const HO_HO_FILLS = `
  r:8 B5 D6 B5 G5 | r:8 A5 F#5 D5 F#5 | r:8 C#6 A5 E5 G5 | r:16
  r:16 | B4:4 C#5:4 D5:8 | r:16 | r:8 F#5 A5 D6:4`;
const CLICKS = 'K...K...K......./c...c...c......./............s.ss';

// Building blocks for hole 2's remix of "Jingle Bells" (in G): three bars of the chorus, straight and syncopated.
const JINGLE = 'B5 B5 B5:4 B5 B5 B5:4 | B5 D6 G5:3 A5:1 B5:8 | C6 C6 C6:3 C6:1 C6 B5 B5 B5:1 B5:1';
const JINGLE_LOW = 'G5 G5 G5:4 G5 G5 G5:4 | r:8 E6 B5 G5 E5 | E5 E5 E5:3 E5:1 E5 D5 D5 D5:1 D5:1';
const JINGLE_CLUB = 'B5:3 B5:3 B5 B5:3 B5:3 B5 | B5:3 D6:3 G5 A5 B5:6 | C6:3 C6:3 C6 C6:3 B5:3 B5';
const JINGLE_CLUB_LOW = 'G5:3 G5:3 G5 G5:3 G5:3 G5 | r:10 D6 B5 G5 | E5:3 E5:3 E5 E5:3 D5:3 D5';
const SLEIGH = 'j.j.j.j.j.j.j.j.';

// Building blocks for hole 3's remix of "Jolly Old Saint Nicholas" (in Eb): three bars of each half.
const JOLLY = 'G5 G5 G5 G5 F5 F5 F5:4 | Eb5 Eb5 Eb5 Eb5 G5:8 | C5 C5 C5 C5 Bb4 Bb4 Eb5:4';
const JOLLY_FILLS = 'r:16 | r:8 Bb5 G5 Bb5 D6 | r:16';
const JOLLY_CLUB = 'G5:3 G5:3 G5 F5:3 F5:3 F5 | Eb5:3 Eb5:3 Eb5 G5:8 | C5:3 C5:3 C5 Bb4:3 Eb5:5';
const JOLLY_CLUB_LOW = 'Eb5:3 Eb5:3 Eb5 D5:3 D5:3 D5 | r:8 Bb5 G5 Bb5 D6 | r:16';

// Building blocks for the saved remix of "Deck the Halls" (in C).
const DECK = 'G5:3 F5:1 E5 D5 C5 D5 E5 C5';
const FALALA = 'D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 C5 B4 C5:4';
const DON_WE = 'D5:3 E5:1 F5 D5 E5:3 F5:1 G5 D5 | E5:1 F#5:1 G5 A5:1 B5:1 C6 B5 A5 G5:4';
const DECK_END = 'A5:1 A5:1 A5:1 A5:1 G5:3 F5:1 E5 D5 C5:4';
const DECK_VERSE = `${DECK} | ${FALALA} | ${DECK} | ${FALALA} | ${DON_WE} | ${DECK} | ${DECK_END}`;
const DECK_LOW = 'E5:3 D5:1 C5 B4 A4 B4 C5 A4';
const FALALA_LOW = 'A4:1 C5:1 D5:1 A4:1 C5:3 A4:1 G4 G4 E5:4';

// Building blocks for hole 4's Nutcracker remix: the Sugar Plum Fairy (E minor) and the Russian Dance (G).
const SUGAR_PLUM = 'r G5:1 E5:1 G5 F#5 D#5 E5 D5:1 D5:1 D5 | C#5:1 C#5:1 C#5 C5:1 C5:1 C5 B4:1 E5:1 C5:1 E5:1 B4 r';
const RUSSIAN = `G5 G5:1 F#5:1 G5 G5 E5 D5 C5 E5 | D5 D5:1 C#5:1 D5 D5 B4 A4 G4 B4:1 D5:1
  | A4 A4:1 D5:1 G4 G4:1 D5:1 F#4 F#4:1 D5:1 A4 A4:1 D5:1 | B4 B4:1 D5:1 G4 G4:1 D5:1`; // the last bar's second half varies
const RUSSIAN_TWICE = `${RUSSIAN} A4 G4 A4:1 D5:1 E5:1 F#5:1 | ${RUSSIAN} A4 F#4 G4:4`;
const RUSSIAN_HIGH = 'D6:4 B5:4 A5:4 D6:4 | D6:4 B5:4 A5:4';

// Building blocks for hole 5's remix of "Carol of the Bells" (in G minor). Each original 3/4 bar becomes half a 4/4 bar.
const BELL = 'Bb5:3 A5:1 Bb5 G5';
const BELL_BAR = `${BELL} ${BELL}`;
const BELL_HIGH = 'D6:3 C6:1 D6 Bb5';
const BELL_HIGH_BAR = `${BELL_HIGH} ${BELL_HIGH}`;
const CHEER = 'G6:3 G6:1 G6 F6:1 Eb6:1 D6:3 D6:1 D6 C6:1 Bb5:1'; // "one seems to hear words of good cheer"
const CHEER_LOW = 'Eb6:3 Eb6:1 Eb6 D6:1 C6:1 Bb5:3 Bb5:1 Bb5 A5:1 G5:1';
const FROM_EVERYWHERE = 'C6:3 C6:1 C6 D6:1 C6:1 G5:3 G5:1 G5 G5';
const GAILY = 'D5:1 E5:1 F#5:1 G5:1 A5 Bb5 C6 D6:1 C6:3 Bb5'; // "gaily they ring"
const BELL_TOLL = 'G6:4 D6:4 G6:4 D6:4 | F6:4 D6:4 F6:4 D6:4 | G6:4 Eb6:4 G6:4 Eb6:4 | G6:4 Eb6:4 C6:4 Eb6:4';

// 7 We Wish You a 'Mallow Christmas: "We Wish You a Merry Christmas" (in G). Each 3/4 bar is squared into a
// bouncy 4/4 bar on a 3-3-2 rhythm, so the tune skips along like marshmallows bumping.
const WISH = `G5:6 G5:3 A5:3 G5:2 F#5:2 | E5:6 E5:6 E5:4 | A5:6 A5:3 B5:3 A5:2 G5:2 | F#5:6 D5:6 D5:4
  | B5:6 B5:3 C6:3 B5:2 A5:2 | G5:6 E5:6 D5:2 D5:2 | E5:6 A5:6 F#5:4 | G5:12 D5:4`; // "...and a happy New Year! We"
const WISH_LOW = `D5:6 D5:3 E5:3 D5:2 D5:2 | C5:6 C5:6 C5:4 | E5:6 E5:3 G5:3 E5:2 E5:2 | D5:6 A4:6 A4:4
  | D#5:6 D#5:3 A5:3 D#5:2 F#5:2 | E5:6 B4:6 B4:2 B4:2 | C5:6 C5:2 F#5:4 D5:4 | B4:12 B4:4`;
const WISH_CHORDS = 'G C A7 D B7 Em C+D G';
const WISH_FILLS = 'r:16 | r:8 G5 C6 E6 C6 | r:16 | r:8 F#5 A5 D6 A5 | r:16 | r:8 E5 G5 B5 G5 | r:16 | r:4 D6 B5 G5 D6:1 B5:1 r:4';
const HAPPY = 'E5:6 A5:6 F#5:4 | G5:16 | E5:6 A5:6 F#5:4 | G5:12 D5:4'; // "and a happy New Year"
const BOUNCE = 'j.....j.....j...'; // sleigh bells on the 3-3-2

/** Up (or down) an octave. */
const octaveUp = (src: string, by = 1) => src.replace(/([A-G][#b]?)(\d)/g, (_, n: string, o: string) => `${n}${Number(o) + by}`);

// 9 Coal in One: "Good King Wenceslas" (G), the carol about gathering winter fuel. The last
// line's long ending is folded into one bar so the tune is a tidy 16.
const WENCES_A = 'G5:4 G5:4 G5:4 A5:4 | G5:4 G5:4 D5:8 | E5:4 D5:4 E5:4 F#5:4 | G5:8 G5:8'; // twice
const WENCES_B = 'D6:4 C6:4 B5:4 A5:4 | B5:4 A5:4 G5:8 | E5:4 D5:4 E5:4 F#5:4 | G5:8 G5:8';
const WENCES_C = 'D5:4 D5:4 E5:4 F#5:4 | G5:4 G5:4 A5:8 | D6:4 C6:4 B5:4 A5:4 | G5:4 C6:4 G5:8';
const WENCES = `${WENCES_A} | ${WENCES_A} | ${WENCES_B} | ${WENCES_C}`;
const WENCES_CHORDS = 'G Em+D C+D G  G Em+D C+D G  G+D G C+D G  D Em+D G+D C+G';
const WENCES_FILLS = rep('r:16 | r:8 B5 D6 G6 D6 | r:16 | r:8 D6 B5 G5 D5', 4);

// Building blocks for the scorecard's remix of the Nutcracker March (in G). The fanfare's triplets
// are squared into an 8th and two 16ths, and its quick runs into a single pickup note.
const FANFARE = 'D5:2 r:2 D5:2 D5:1 D5:1 E5:2 r:2 E5:2 r:2';
const MARCH_HEAD = `${FANFARE} | F#5:2 r:2 D5:2 r:2 E5:8 | ${FANFARE} | F#5:2 r:2 D5:2 r:2 E5:6 r:1 E4:1`;
const MARCH_A = `${MARCH_HEAD}
  | C5:2 r:1 D5:1 C5:2 r:1 B4:1 A4:2 r:1 G4:1 F#4:2 r:1 D4:1 | B4:2 r:1 C5:1 B4:2 r:1 A4:1 G4:2 r:1 F#4:1 E4:2 r:1 G4:1
  | F#4:2 r:1 E4:1 D#4:2 r:1 A4:1 G4:2 r:1 F#4:1 E4:2 r:1 B4:1 | C5:2 r:1 B4:1 A4:2 r:1 G4:1 D5:2 r:1 C#6:1 D6:2 r:2`;
const MARCH_A2 = `${MARCH_HEAD}
  | C5:2 r:1 D5:1 C5:2 r:1 B4:1 A4:2 r:1 G4:1 F#4:2 r:1 A4:1 | D5:2 r:1 E5:1 D5:2 r:1 C5:1 B4:2 r:1 A4:1 G4:2 r:1 B4:1
  | E5:2 r:1 D5:1 C5:2 r:1 E5:1 F#5:2 r:1 E5:1 D5:2 r:1 F#5:1`;
/** The second half's last bar: on into the minor middle section, or home to G. */
const MARCH_TO_MINOR = `${MARCH_A2} | G5:2 r:1 F#5:1 E5:2 r:1 F#5:1 D#5:2 r:1 A#5:1 B5:2 r:2`;
const MARCH_HOME = `${MARCH_A2} | G5:2 r:1 F#5:1 E5:2 r:1 F#5:1 G5:4 r:4`;
const MARCH_A_CHORDS = 'G D+Em G D+Em Am+D G+Em B7+Em Am+D7';
const MARCH_A2_CHORDS = 'G D+Em G D+Em Am+D G C+D';
/** The middle section, in E minor. */
const MARCH_MINOR = `B5:2 r:2 B5:2 B5:1 B5:1 G5:2 r:2 E5:2 r:2 | C5:2 r:2 A4:2 r:2 F#4:2 r:1 A#5:1 B5:2 r:1 F#5:1
  | G5:2 r:1 D#5:1 E5:2 r:1 B4:1 C5:2 r:1 G#4:1 A4:2 r:1 B4:1 | C5:2 r:1 D#5:1 E5:2 r:1 F5:1 F#5:2 r:1 A#5:1 B5:2 r:2
  | B5:2 r:2 B5:2 B5:1 B5:1 G5:2 r:2 E5:2 r:2 | C5:2 r:2 A4:2 r:2 F#4:2 B5:1 r:1 A#5:1 r:1 A5:1 r:1
  | G5:1 r:1 F#5:1 r:1 E5:1 r:1 D5:1 r:1 C5:1 r:1 B4:1 r:1 A4:1 r:1 G4:1 r:1 | F#4:1 r:1 E4:1 r:1 D4:1 r:1 C4:1 C#6:1 D6:2 r:2 D4:2 r:2`;
const MARCH_MINOR_CHORDS = 'Em Am+B7 Em+Am Am+B7 Em Am+D7 G+C D7';
/** Long notes ringing over the fanfare. */
const MARCH_HOLD_A = 'B5:16 | A5:8 G5:8 | B5:16 | A5:8 G5:8 | C6:8 A5:8 | B5:8 G5:8 | B5:8 G5:8 | A5:8 F#5:8';
const MARCH_HOLD_A2 = 'B5:16 | A5:8 G5:8 | B5:16 | A5:8 G5:8 | C6:8 A5:8 | B5:16 | C6:8 A5:8';

// 10 I Saw Three Sleighs: "I Saw Three Ships" (G). Its 6/8 lilt becomes a long-short shuffle in 4/4.
// Each phrase ends on "I", the pickup into the next.
const SHIPS = `G5:6 G5:2 A5:6 B5:2 | D6:6 B5:2 A5:6 C6:2 | B5:6 G5:2 G5:6 B5:2 | A5:6 F#5:2 D5:6 D5:2
  | G5:6 G5:2 A5:6 B5:2 | D6:6 B5:2 A5:6 C6:2 | B5:6 G5:2 G5:3 A5:3 B5:2 | A5:8 G5:6 D5:2`;
const SHIPS_CHORDS = 'G G+D7 G D G G+D7 G D+G';
const SHIPS_FILLS = 'r:16 | r:16 | r:16 | r:8 F#5 A5 D6 A5 | r:16 | r:16 | r:16 | r:8 G5 B5 D6 B5';
const SHUFFLE_BELLS = 'j.....j.j.....j.'; // sleigh bells on the long-short

// 11 O' Christmas Tee: "O Tannenbaum" (F). Each 3/4 bar is squared into 4/4 by holding its last long note.
const TREE_A = 'F5:3 F5:1 F5:4 G5:8 | A5:3 A5:1 A5:10 A5:2 | G5:2 A5:2 Bb5:4 E5:8 | G5:4 F5:8 r:2 C5:2'; // "O Christmas tree..."
const TREE_A_TO_B = 'F5:3 F5:1 F5:4 G5:8 | A5:3 A5:1 A5:10 A5:2 | G5:2 A5:2 Bb5:4 E5:8 | G5:4 F5:8 r:2 C6:2';
const TREE_B = 'C6:2 A5:2 D6:10 C6:2 | C6:2 Bb5:2 Bb5:10 Bb5:2 | Bb5:2 G5:2 C6:10 Bb5:2 | Bb5:2 A5:2 A5:8 r:2 C5:2'; // "Not only green..."
const TREE_A_CHORDS = 'F+C F C7 F';
const TREE_B_CHORDS = 'Bb C7 C7 F';
const TREE_FILLS = 'r:16 | r:12 C6 A5 | r:16 | r:8 A5 C6 F6 C6';
const TWINKLE_HATS = '..h...h...h...h./j...............';


// Building blocks for hole 12's remix of "Twinkle, Twinkle, Little Star" (in C).
// 6 Over the Hill and Through the Snow: "Over the River and Through the Wood", its 6/8 trot squared into a 4/4 gallop.
const RIVER = 'G5:2 G5:1 G5:1 G5:2 E5:1 F5:1 G5:3 G5:1 G5:3 G5:1'; // "Over the river and through the wood, to"
const GRANDFATHER = 'C6:2 C6:1 C6:1 B5:3 A5:1 G5:7 G5:1'; // "grandfather's house we go; the"
const HORSE = 'F5:2 F5:1 F5:1 F5:3 F5:1 E5:2 E5:1 E5:1 E5:2 E5:1 E5:1'; // "horse knows the way to carry the sleigh through the"
const DRIFTED = 'D5:3 D5:1 D5:3 D5:1 E5:3 D5:1 G5:4'; // "white and drifted snow"
const STINGS = 'C6:3 C6:1 C6:3 B5:1 B5:3 A5:1 G5:3 E5:1'; // "it stings the toes and bites the nose, as"
const GROUND = 'C5:2 D5:1 E5:1 E5:2 F5:1 E5:1 D5:2 C5:6'; // "over the ground we go"
const OVER_THE_RIVER = `${RIVER} | ${GRANDFATHER} | ${HORSE} | ${DRIFTED} | ${RIVER} | ${GRANDFATHER} | ${STINGS} | ${GROUND}`;
const OVER_THE_RIVER_LOW = [
  'E5:2 E5:1 E5:1 E5:2 C5:1 D5:1 E5:3 E5:1 E5:3 E5:1',
  'A5:2 A5:1 A5:1 G5:3 E5:1 E5:7 E5:1',
  'D5:2 D5:1 D5:1 D5:3 D5:1 C5:2 C5:1 C5:1 C5:2 C5:1 C5:1',
  'A4:3 A4:1 A4:3 A4:1 B4:3 B4:1 D5:4',
  'E5:2 E5:1 E5:1 E5:2 C5:1 D5:1 E5:3 E5:1 E5:3 E5:1',
  'A5:2 A5:1 A5:1 G5:3 E5:1 E5:7 E5:1',
  'A5:3 A5:1 A5:3 G5:1 G5:3 F5:1 D5:3 C5:1',
  'G4:2 G4:1 C5:1 C5:2 C5:1 C5:1 B4:2 G4:6',
].join(' | ');
const RIVER_CHORDS = 'C Am+C G7+C Dm+G C Am+C F+G7 C';
const RIVER_FILLS = 'r:16 | r:8 E6 C6 G5 E5 | r:16 | r:8 B5 G5 D5 B4 | r:16 | r:8 E6 C6 G5 E5 | r:16 | r:8 G5 C6 E6 G6';
const TROT = 'h..hh..hh..hh..h'; // hooves: the same long-short gallop as the tune

const TWINKLE = 'C5 C5 G5 G5 A5 A5 G5:4 | F5 F5 E5 E5 D5 D5 C5:4';
const UP_ABOVE = 'G5 G5 F5 F5 E5 E5 D5:4';
const JINGLE_TAG = 'E5 E5 E5:4 E5 E5 E5:4 | E5 G5 C5:3 D5:1 E5:8'; // a wink at "Jingle Bells"
const TWINKLE_SONG = `${TWINKLE} | ${UP_ABOVE} | ${UP_ABOVE} | ${TWINKLE} | ${JINGLE_TAG}`;
const TWINKLE_FILLS = 'r:12 E6 C6 | r:12 C6 E6 | r:12 B5 D6 | r:12 D6 B5 | r:12 E6 C6 | r:12 C6 E6 | r:16 | r:8 C6 E6 G6:4';
const TWINKLE_LOW = `E5 E5 E5 E5 F5 F5 E5:4 | D5 D5 C5 C5 G4 G4 E4:4 | E5 E5 D5 D5 C5 C5 B4:4 | E5 E5 D5 D5 C5 C5 B4:4
  | E5 E5 E5 E5 F5 F5 E5:4 | D5 D5 C5 C5 G4 G4 E4:4 | C5 C5 C5:4 C5 C5 C5:4 | C5 E5 G4:3 B4:1 C5:8`;

export const SONGS = {
  // -------------------------------------------------------------------------
  // The constellation map: a club remix of "The Twelve Days of Christmas".
  // Intro teases the countdown riff, days 1 and 3 are the verses, FIVE GOLD RINGS is the
  // breakdown and build, and the drop is the whole twelfth day.
  map: {
    bpm: 138,
    chords: `
      Dm Bb F C
      F C+Dm Bb+C F
      F C+Dm Gm C7 Bb+C Dm Bb+C F
      Dm Bb+F F G
      C C C C7+r
      Dm Bb F C Dm Bb C F+G C F Bb C Bb+C Dm Bb+C F`,
    lead: `
      ${RIFF} | ${RIFF} | ${RIFF} | C6:3 C6:3 G5 r:4 C5 C5
      ${DAY_OF} | G5 A5 Bb5 G5 A5:6 Bb5 | ${PARTRIDGE} | F5:12 C5 C5
      ${DAY_OF} | ${TRUE_LOVE} | C6:4 G5 A5 Bb5:8 | C6:4 G5 A5 Bb5:4 A5 Bb5 | ${PARTRIDGE} | F5:12 A5 Bb5 | ${PARTRIDGE} | F5:12 C5 C5
      ${DAY_OF} | ${TRUE_LOVE} | C6:16 | D6:8 B5:8
      C6:16 | ${rep('C6:4', 4)} | ${rep('C6', 8)} | ${rep('C6:1', 8)} r:8
      ${RIFF} | ${RIFF} | ${RIFF} | ${RIFF}
      ${RIFF} | ${RIFF} | C6:3 C6:3 G5 A5 Bb5 A5 Bb5 | C6:8 D6 B5:6
      C6:16 | C6:3 Bb5:3 A5 G5 F5:6 | Bb5:6 D5:4 F5:6 | G5 F5 E5 D5 C5:4 A5 Bb5
      ${PARTRIDGE} | F5:12 A5 Bb5 | ${PARTRIDGE} | F5:8 r:8`,
    counter: `
      ${rep('r:16', 4)}
      ${rep('r:16', 4)}
      r:16 | r:8 F5 A5 C6 F6 | r:16 | r:16 | ${PARTRIDGE_LOW} | ${TREE_FILL} | ${PARTRIDGE_LOW} | ${TREE_FILL}
      r:16 | r:16 | A5:16 | B5:8 G5:8
      G5:16 | ${rep('G5:4', 4)} | ${rep('G5', 8)} | ${rep('G5:1', 8)} r:8
      ${rep('r:16', 4)}
      ${RIFF_LOW} | ${RIFF_LOW} | G5:3 G5:3 E5 F5 G5 F5 G5 | A5:8 B5 G5:6
      r:4 C5 E5 G5 C6 E6 G6 | A5:3 G5:3 F5 E5 C5:6 | D5:6 Bb4:4 D5:6 | E5 D5 C5 Bb4 G4:4 F5 G5
      ${PARTRIDGE_LOW} | ${TREE_FILL} | ${PARTRIDGE_LOW} | r:4 C6 A5 F5 C5 A4 F4`,
    leadDuty: 0.25,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Intro: kick, bells, and the riff on a thin pulse
      { bars: 4, arp: 'updown', bass: 'offbeat', leadDuty: 0.125, drums: withFill(`${KICK}/..j...j...j...j.`, `${KICK}/..j...j.s.s.ssss`, 4) },
      // Day 1
      { bars: 4, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}`, `${KICK}/....c.......c.cc/${OPEN}`, 4) },
      // Day 3: the full groove
      { bars: 8, arp: 'club', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`) },
      // Breakdown: the kick drops out
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.5, drums: ['x...j...j...j...', 'j...j...j...j...', 'x...j...j...j...', 'j...j...j...jjjj'] },
      // Build on "rings": faster and faster, then half a bar with only the riser
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.5, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // The drop: day 12, all the way down to the pear tree
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        drums: [
          `${DROP}/x...............`, DROP, DROP, DROP,
          DROP, DROP, DROP, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`,
          `${DROP}/x...............`, DROP, DROP, DROP,
          DROP, DROP, DROP, `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // 1 Up on the Moontop: a club remix of "Up on the Housetop".
  // Verse, "ho ho ho" call and response, a short build, then both again as the drop.
  hole1: {
    bpm: 142,
    chords: `
      D Bm G+D A D Bm G+D A+D
      G D A Bm D G D+Bm A+D
      Bm G A A+r
      Bm G D A Bm G G+D A+D
      G D A Bm D G D+Bm A+D`,
    lead: `
      ${HOUSETOP} | D5:4 F#5:4 A5:8 | B5:4 B5:4 A5:4 F#5:4 | E5:4 A5:4 A5:8
      ${HOUSETOP} | D5:4 F#5:4 A5:8 | B5:4 B5 B5 A5:4 F#5 F#5 | E5:4 A5:4 D5:8
      G5:4 G5:4 B5:8 | A5:4 A5 A5 F#5:8 | E5:4 G5:4 G5:8 | F#5:4 A5 A5 D5:4 F#5:4
      A5:4 A5 B5 A5:4 F#5:4 | G5:4 A5:4 B5:8 | ${HOUSETOP_END}
      ${HOUSETOP} | ${HOUSETOP} | ${rep('A5 A5 B5 A5', 2)} | ${rep('A5:1', 8)} r:8
      A5:3 A5:3 B5 A5:3 F#5:3 E5 | D5:3 F#5:3 A5:10 | B5:3 B5:3 A5 F#5:8 | E5:3 A5:3 A5:10
      A5:3 A5:3 B5 A5:3 F#5:3 E5 | D5:3 F#5:3 A5:10 | B5:3 B5:3 B5 A5:3 F#5:3 F#5 | E5:3 A5:3 D5:10
      G5:3 G5:3 B5:10 | A5:3 A5:3 A5 F#5:8 | E5:3 G5:3 G5:10 | F#5:3 A5:3 A5 D5:4 F#5:4
      A5:4 A5 B5 A5:4 F#5:4 | G5:4 A5:4 B5:8 | ${HOUSETOP_END}`,
    counter: `
      ${HOUSETOP_FILLS}
      ${HO_HO_FILLS}
      r:16 | r:16 | ${rep('F#5 F#5 G5 F#5', 2)} | ${rep('E5:1', 8)} r:8
      F#5:3 F#5:3 G5 F#5:3 D5:3 C#5 | r:8 D6 A5 F#5 D5 | G5:3 G5:3 F#5 D5:8 | r:8 C#6 A5 E5 C#5
      F#5:3 F#5:3 G5 F#5:3 D5:3 C#5 | r:8 D6 A5 F#5 D5 | G5:3 G5:3 G5 F#5:3 D5:3 D5 | r:8 F#5 A5 D6:4
      ${HO_HO_FILLS}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}`, `${KICK}/${CLAP}/${OPEN}/............s.ss`) },
      // Ho ho ho; the band stops for "click, click, click" in bar 6
      {
        bars: 8,
        arp: 'club',
        bass: 'offbeat',
        drums: [...Array<string>(5).fill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`), CLICKS, `${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`],
      },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(4).fill(DROP), CLICKS, DROP, `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 2 Dashing Through the Slow: a club remix of "Jingle Bells".
  // The verse dashes by, a stuttering build, then the chorus twice as the drop (the second time syncopated).
  hole2: {
    bpm: 132,
    chords: `
      G+Em G+C Am+D D+G G+Em G+C Am+D D+G
      Em G D D7+r
      G Em C+G A7+D7 G Em C+G D7+G
      Em G C+G Am+D Em G C+G D7+G`,
    lead: `
      D5 B5 A5 G5 D5:6 D5:1 D5:1 | D5 B5 A5 G5 E5:8 | E5 C6 B5 A5 F#5:8 | D6 D6 C6 A5 B5:8
      D5 B5 A5 G5 D5:8 | D5 B5 A5 G5 E5:6 E5 | E5 C6 B5 A5 D6 D6 D6 D6 | E6 D6 C6 A5 G5:4 D6:4
      B5:4 B5:4 B5:8 | B5:4 B5:4 B5:8 | ${rep('C6', 8)} | ${rep('D6:1', 8)} r:8
      ${JINGLE} | B5 A5 A5 B5 A5:4 D6:4
      ${JINGLE} | D6 D6 C6 A5 G5:8
      ${JINGLE_CLUB} | B5:3 A5:3 A5 B5 A5 D6:4
      ${JINGLE_CLUB} | D6:3 D6:3 C6 A5 G5:6`,
    counter: `
      r:16 | r:8 E6 C6 G5 E5 | r:8 A5 D6 A5 F#5 | r:8 D6 B5 G5 D5
      r:8 B5 G5 E5 G5 | r:16 | r:16 | r:16
      G5:4 G5:4 G5:8 | G5:4 G5:4 G5:8 | ${rep('A5', 8)} | ${rep('F#5:1', 8)} r:8
      ${JINGLE_LOW} | G5 E5 E5 G5 F#5:4 A5:4
      ${JINGLE_LOW} | F#5 F#5 E5 F#5 D5:8
      ${JINGLE_CLUB_LOW} | r:16
      ${JINGLE_CLUB_LOW} | r:10 D6 B5 G5`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse: sleigh bells all the way
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${SLEIGH}`, `${KICK}/${CLAP}/${SLEIGH}/........s.s.ssss`) },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s.../j...j...j...j...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop: the chorus
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 3 Gift Warp: a trance remix of "Jolly Old Saint Nicholas".
  // Verse, a dreamy half-speed breakdown, a build, then two rounds of the drop (the first over darker chords).
  hole3: {
    bpm: 140,
    chords: `
      Eb+Bb Cm+Gm Ab+Eb F7+Bb Eb+Bb Cm+Gm Ab+Eb Bb7+Eb
      Eb Bb Cm Gm Ab Eb F7 Bb
      Cm Ab Bb Bb7+r
      Cm+Bb Ab+Eb Ab+Eb F7+Bb Cm+Bb Ab+Eb Ab+Eb Bb7+Eb
      Eb+Bb Cm+Gm Ab+Eb F7+Bb Eb+Bb Cm+Gm Ab+Eb Bb7+Eb`,
    lead: `
      ${JOLLY} | F5 Eb5 F5 G5 F5:8 | ${JOLLY} | F5 Eb5 F5 G5 Eb5:8
      ${rep('G5:4', 4)} | F5:4 F5:4 F5:8 | ${rep('Eb5:4', 4)} | G5:16
      ${rep('C5:4', 4)} | Bb4:4 Bb4:4 Eb5:8 | F5:4 Eb5:4 F5:4 G5:4 | F5:16
      ${rep('G5:4', 4)} | ${rep('Ab5:4', 4)} | ${rep('Bb5', 8)} | ${rep('Bb5:1', 8)} r:8
      ${JOLLY_CLUB} | F5:3 Eb5:3 F5 G5 F5:6 | ${JOLLY_CLUB} | F5:3 Eb5:3 F5 G5 Eb5:6
      ${JOLLY_CLUB} | F5:3 Eb5:3 F5 G5 F5:6 | ${JOLLY_CLUB} | F5:3 Eb5:3 F5 G5 Eb5:6`,
    counter: `
      ${JOLLY_FILLS} | r:8 D6 Bb5 F5 Bb5 | ${JOLLY_FILLS} | r:8 G5 Bb5 Eb6:4
      Bb5:16 | D6:16 | Eb6:16 | D6:16 | C6:16 | Bb5:16 | A5:16 | Bb5:8 D6:8
      ${rep('Eb5:4', 4)} | ${rep('Eb5:4', 4)} | ${rep('D5', 8)} | ${rep('D5:1', 8)} r:8
      ${JOLLY_CLUB_LOW} | r:10 D6 Bb5 F5 | ${JOLLY_CLUB_LOW} | r:10 G5 Bb5 Eb6
      ${JOLLY_CLUB_LOW} | r:10 D6 Bb5 F5 | ${JOLLY_CLUB_LOW} | r:10 G5 Bb5 Eb6`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse
      { bars: 8, arp: 'updown', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`) },
      // Breakdown: floating in the warp
      { bars: 8, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x...j...j...j...', ...Array<string>(6).fill('j...j...j...j...'), 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'updown',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 4 The Puttcracker Sweet: a club remix from the Nutcracker.
  // The Sugar Plum Fairy tiptoes through the verse, then the Russian Dance is the drop.
  hole4: {
    bpm: 132,
    chords: `
      Em r+Em Em r+Em B7+A G+B7 Em r+Em
      Em D D7 D7+r
      Em+C D+Em D+D7 G+D Em+C D+Em D+D7 G
      G+C D+G D+D7 G+D G+C D+G D+D7 G`,
    lead: `
      ${SUGAR_PLUM} | ${SUGAR_PLUM}
      r E5:1 C#5:1 E5 D#5 r D5:1 B4:1 D5 C#5 | r C5:1 A4:1 C5 B4 B4:1 D#5:1 F#5:1 B5:1 A5:4
      ${SUGAR_PLUM}
      ${rep('G5:1 E5:1 G5', 4)} | ${rep('A5:1 F#5:1 A5', 4)} | ${rep('C6', 8)} | ${rep('D6:1', 8)} r:8
      ${RUSSIAN_TWICE}
      ${RUSSIAN_TWICE}`,
    counter: `
      ${rep('r:16', 8)}
      r:16 | r:16 | ${rep('A5', 8)} | ${rep('F#5:1', 8)} r:8
      r:16 | r:16 | ${RUSSIAN_HIGH} F#5:4 | r:16 | r:16 | ${RUSSIAN_HIGH} B5:4
      B4 B4:1 A4:1 B4 B4 C5 B4 G4 C5 | r:16 | ${RUSSIAN_HIGH} F#5:4
      B4 B4:1 A4:1 B4 B4 C5 B4 G4 C5 | r:16 | ${RUSSIAN_HIGH} B5:4`,
    leadDuty: 0.125,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Tiptoe in...
      { bars: 4, arp: 'none', bass: 'offbeat', drums: [`${KICK}/..h...h...h...h.`] },
      // ...with more of the band
      { bars: 4, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`, 4) },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop: the Russian Dance
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 5 Carol of the Belts: a dark, driving remix of "Carol of the Bells".
  // The four-note bell figure runs like machinery; the drop adds tolling bells, then the whole carol.
  hole5: {
    bpm: 140,
    chords: `
      Gm Bb Eb Cm Gm Bb Eb Cm
      Gm Bb Cm Gm
      Cm+Gm Cm+Gm Cm+Gm D7
      Gm Eb D7 D7+r
      Gm Bb Eb Cm Gm Bb Eb Cm
      Gm Bb Cm Gm
      Cm+Gm Cm+Gm Cm+Gm D7`,
    lead: `
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR}
      ${CHEER} | ${FROM_EVERYWHERE} | ${CHEER} | ${GAILY}
      ${BELL_BAR} | ${rep('Bb5:1 A5:1 Bb5:1 G5:1', 4)} | ${rep('C6', 8)} | ${rep('D6:1', 8)} r:8
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR} | ${BELL_HIGH_BAR}
      ${CHEER} | ${FROM_EVERYWHERE} | ${CHEER} | ${GAILY}`,
    counter: `
      ${rep('r:16', 4)}
      D5:16 | F5:16 | Eb5:16 | Eb5:16
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${CHEER_LOW} | r:16 | ${CHEER_LOW} | r:16
      r:16 | r:16 | ${rep('A5', 8)} | ${rep('F#5:1', 8)} r:8
      ${BELL_TOLL} | ${BELL_TOLL}
      ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR} | ${BELL_BAR}
      ${CHEER_LOW} | r:16 | ${CHEER_LOW} | r:16`,
    leadDuty: 0.125,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // The machine starts up
      { bars: 4, arp: 'none', bass: 'offbeat', drums: [`${KICK}/..h...h...h...h.`] },
      { bars: 4, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`, 4) },
      // The carol
      { bars: 8, arp: 'club', bass: 'offbeat', leadDuty: 0.25, drums: withFill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`) },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 6 Over the Hill and Through the Snow: a galloping club remix of "Over the River and Through the Wood".
  // Verse, a snow-globe breakdown, a build, then the drop twice (harmonised the second time).
  hole6: {
    bpm: 128,
    chords: `
      ${RIVER_CHORDS}
      Am C Am G
      C F G G7+r
      ${RIVER_CHORDS}
      ${RIVER_CHORDS}`,
    lead: `
      ${OVER_THE_RIVER}
      C6:8 B5:4 A5:4 | G5:16 | A5:8 G5:4 E5:4 | D5:16
      G5:4 G5:4 G5:8 | A5:4 A5:4 A5:8 | ${rep('B5', 8)} | ${rep('D6:1', 8)} r:8
      ${OVER_THE_RIVER}
      ${OVER_THE_RIVER}`,
    counter: `
      ${RIVER_FILLS}
      r:8 E6 C6 A5 E5 | r:8 G6 E6 C6 G5 | r:8 E6 C6 A5 E5 | r:8 D6 B5 G5 D5
      E5:4 E5:4 E5:8 | C5:4 C5:4 C5:8 | ${rep('D5', 8)} | ${rep('B5:1', 8)} r:8
      ${RIVER_FILLS}
      ${OVER_THE_RIVER_LOW}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse: a trotting horse
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${TROT}/${BELLS}`, `${KICK}/${CLAP}/${TROT}/........s.s.ssss`) },
      // Breakdown: inside the globe, snow settling
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x.......j.......', 'j.......j.......', 'j.......j.......', 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop: the tune twice, harmonised the second time
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${TROT}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${TROT}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 7 We Wish You a 'Mallow Christmas: the tune bouncing along, a "happy New Year" breakdown, then the drop
  // twice, harmonised the second time.
  hole7: {
    bpm: 126,
    chords: `
      ${WISH_CHORDS}
      C+D G C+D G
      G C Em D7
      ${WISH_CHORDS}
      ${WISH_CHORDS}`,
    lead: `
      ${WISH}
      ${HAPPY}
      ${rep('D5:4', 4)} | ${rep('G5:4', 4)} | ${rep('B5', 8)} | ${rep('D6:1', 8)} r:4 D5:4
      ${WISH}
      ${WISH}`,
    counter: `
      ${WISH_FILLS}
      r:16 | r:8 B5 G5 D5 B4 | r:16 | r:8 D6 B5 G5 r
      ${rep('B4:4', 4)} | ${rep('E5:4', 4)} | ${rep('G5', 8)} | ${rep('A5:1', 8)} r:8
      ${WISH_FILLS}
      ${WISH_LOW}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse: the tune, skipping along
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/h.h.h.h.h.h.h.h./${BOUNCE}`, `${KICK}/${CLAP}/${BOUNCE}/........s.s.ssss`) },
      // Breakdown: "and a happy New Year", quietly
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x.......j.......', 'j.......j.......', 'j.......j.......', 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${BOUNCE}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${BOUNCE}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 8 Deck the Holes: a club remix of "Deck the Halls".
  // Verse, a half-speed breakdown, a build made of chopped-up fa-la-las, then the tune twice as the drop.
  hole8: {
    bpm: 130,
    chords: `
      C G7+C C G7+C G+C C+G C F+C
      C Am G7 G7+C
      Dm F G G7+r
      Am F+C Am F+C G+C C+G Am F+C
      C G7+C C G7+C G+C C+G C F+C`,
    lead: `
      ${DECK_VERSE}
      G5:6 F5 E5:4 D5:4 | C5:4 D5:4 E5:4 C5:4 | D5 E5 F5 D5 E5:6 D5 | C5:4 B4:4 C5:8
      ${rep('D5:1 E5:1 F5:1 D5:1 E5:4', 2)} | ${rep('E5:1 F5:1 G5:1 E5:1 F5:4', 2)} | ${rep('G5', 8)} | ${rep('G5:1', 8)} r:8
      ${DECK_VERSE}
      ${DECK_VERSE}`,
    counter: `
      r:16 | r:12 E6 C6 | r:16 | r:12 E6 C6 | r:16 | r:16 | r:16 | r:12 E6 C6
      E6:16 | C6:16 | B5:16 | D6:8 E6:8
      r:16 | r:16 | ${rep('D5', 8)} | ${rep('D5:1', 8)} r:8
      ${DECK_LOW} | ${FALALA_LOW} | ${DECK_LOW} | ${FALALA_LOW} | r:16 | r:16 | ${DECK_LOW} | r:12 G5 E5
      r:16 | r:12 E6 C6 | r:16 | r:12 E6 C6 | r:16 | r:12 B5 D6 | r:16 | r:12 E6 C6`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${OPEN}/${BELLS}`, `${KICK}/${CLAP}/${OPEN}/........s.s.ssss`) },
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x...j...j...j...', 'j...j...j...j...', 'j...j...j...j...', 'j...j...j.j.jjjj'] },
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 9 Coal in One: a club remix of "Good King Wenceslas", stately then stomping. The whole tune
  // over a walking bass, a music-box break, a build, then the tune as the drop.
  hole9: {
    bpm: 128,
    chords: `
      ${WENCES_CHORDS}
      G+D G C+D G
      G C D D7+r
      ${WENCES_CHORDS}`,
    lead: `
      ${WENCES}
      ${WENCES_B}
      G4 G4 D5 D5 G4 G4 D5 D5 | ${rep('E5', 8)} | ${rep('F#5', 8)} | ${rep('A5:1', 8)} r:8
      ${WENCES}`,
    counter: `
      ${WENCES_FILLS}
      B5:16 | D5:16 | C5:8 D5:8 | B4:16
      r:16 | ${rep('C5', 8)} | ${rep('D5', 8)} | ${rep('F#5:1', 8)} r:8
      ${octaveUp(WENCES, -1)}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // The tune, stately, with sleigh bells
      {
        bars: 16,
        arp: 'stab',
        bass: 'walk',
        drums: [
          ...withFill(`${KICK}/${CLAP}/${SLEIGH}`, `${KICK}/${CLAP}/${SLEIGH}/........s.s.ssss`),
          ...withFill(`${KICK}/${CLAP}/${OPEN}/${SLEIGH}`, `${KICK}/${CLAP}/........s.s.ssss`),
        ],
      },
      // Music box
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x...j...j...j...', 'j...j...j...j...', 'j...j...j...j...', 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 10 I Saw Three Sleighs: a club remix of "I Saw Three Ships", jaunty as a sleigh ride.
  hole10: {
    bpm: 124,
    chords: `
      ${SHIPS_CHORDS}
      G G+D7 G D
      G G D D
      ${SHIPS_CHORDS}
      ${SHIPS_CHORDS}`,
    lead: `
      ${SHIPS}
      G5:6 G5:2 A5:6 B5:2 | D6:6 B5:2 A5:6 C6:2 | B5:6 G5:2 G5:6 B5:2 | A5:6 F#5:2 D5:8
      ${rep('G5:4', 4)} | ${rep('B5:4', 4)} | ${rep('D6', 8)} | ${rep('D6:1', 8)} r:6 D5:2
      ${SHIPS}
      ${SHIPS}`,
    counter: `
      ${SHIPS_FILLS}
      r:16 | r:16 | r:16 | r:16
      ${rep('D5:4', 4)} | ${rep('G5:4', 4)} | ${rep('B5', 8)} | ${rep('A5:1', 8)} r:8
      ${SHIPS_FILLS}
      ${octaveUp(SHIPS, -1)}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      { bars: 8, arp: 'stab', bass: 'walk', drums: withFill(`${KICK}/${CLAP}/h.....h.h.....h./${SHUFFLE_BELLS}`, `${KICK}/${CLAP}/${SHUFFLE_BELLS}/........s.s.ssss`) },
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x.....j.j.....j.', SHUFFLE_BELLS, SHUFFLE_BELLS, 'j.....j.j.j.jjjj'] },
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SHUFFLE_BELLS}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SHUFFLE_BELLS}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 11 O' Christmas Tee: a club remix of "O Tannenbaum", twinkling like the lights on the tree.
  // The tune's first phrase twice, its middle as the breakdown, then the whole song as the drop.
  hole11: {
    bpm: 122,
    chords: `
      ${TREE_A_CHORDS} ${TREE_A_CHORDS}
      ${TREE_B_CHORDS}
      ${TREE_A_CHORDS}
      ${TREE_A_CHORDS} ${TREE_A_CHORDS} ${TREE_B_CHORDS} ${TREE_A_CHORDS}`,
    lead: `
      ${TREE_A} | ${TREE_A_TO_B}
      ${TREE_B}
      ${TREE_A}
      ${TREE_A} | ${TREE_A_TO_B} | ${TREE_B} | ${TREE_A}`,
    counter: `
      ${TREE_FILLS} | ${TREE_FILLS}
      D5:16 | E5:16 | E5:16 | C5:16
      ${rep('C5:4', 4)} | ${rep('F5:4', 4)} | ${rep('G5', 8)} | ${rep('C6:1', 8)} r:8
      ${TREE_FILLS} | ${TREE_FILLS} | ${octaveUp(TREE_B, -1)} | ${octaveUp(TREE_A, -1)}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      { bars: 8, arp: 'up', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${TWINKLE_HATS}`, `${KICK}/${CLAP}/........s.s.ssss`) },
      { bars: 4, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x.......j.......', 'j.......j.......', 'j.......j.......', 'j...j...j.j.jjjj'] },
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(DROP), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // 12 Twinkle Twinkle Little Par: the finale, under the star at the top of the tree.
  // The Twinkle tune with a "Jingle Bells" tag, a music-box breakdown, a build, then both as the drop.
  hole12: {
    bpm: 134,
    chords: `
      C+Am Dm+C C+G C+G C+Am Dm+C C Am+C
      C Am F C C G C G
      C F G G7+r
      Am+F Dm+C C+G C+G Am+F Dm+C C Am+C
      C+Am Dm+C C+G C+G C+Am Dm+C C Am+C`,
    lead: `
      ${TWINKLE_SONG}
      C5:4 C5:4 G5:4 G5:4 | A5:4 A5:4 G5:8 | F5:4 F5:4 E5:4 E5:4 | D5:4 D5:4 C5:8
      G5:4 G5:4 F5:4 F5:4 | E5:4 E5:4 D5:8 | G5:4 G5:4 F5:4 F5:4 | E5:4 E5:4 D5:8
      C5 C5 G5 G5 C5 C5 G5 G5 | ${rep('A5', 8)} | ${rep('B5', 8)} | ${rep('D6:1', 8)} r:8
      ${TWINKLE_SONG}
      ${TWINKLE_SONG}`,
    counter: `
      ${TWINKLE_FILLS}
      E6:16 | E6:16 | C6:8 A5:8 | B5:8 E6:8 | E6:8 D6:8 | C6:8 B5:8 | E6:8 D6:8 | C6:8 B5:8
      r:16 | ${rep('F5', 8)} | ${rep('G5', 8)} | ${rep('B5:1', 8)} r:8
      ${TWINKLE_LOW}
      ${TWINKLE_FILLS}`,
    leadDuty: 0.5,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // Verse, with sleigh bells
      { bars: 8, arp: 'stab', bass: 'offbeat', drums: withFill(`${KICK}/${CLAP}/${SLEIGH}`, `${KICK}/${CLAP}/${SLEIGH}/........s.s.ssss`) },
      // Music box
      { bars: 8, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x...j...j...j...', ...Array<string>(6).fill('j...j...j...j...'), 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // The scorecard after the last hole: a club remix of the Nutcracker March. The fanfare over an
  // oom-pah bass, the minor middle section as a music-box break, a build, then the fanfare as the drop.
  scorecard: {
    bpm: 132,
    chords: `
      ${MARCH_A_CHORDS} ${MARCH_A2_CHORDS} Em+B7
      ${MARCH_MINOR_CHORDS}
      G C D D7+r
      ${MARCH_A_CHORDS} ${MARCH_A2_CHORDS} C+G`,
    lead: `
      ${MARCH_A} | ${MARCH_TO_MINOR}
      ${MARCH_MINOR}
      D5 D5 G5 G5 D5 D5 G5 G5 | ${rep('A5', 8)} | ${rep('B5', 8)} | ${rep('D6:1', 8)} r:8
      ${MARCH_A} | ${MARCH_HOME}`,
    counter: `
      ${MARCH_HOLD_A} | ${MARCH_HOLD_A2} | G5:8 F#5:8
      E5:16 | C5:8 B4:8 | E5:8 C5:8 | C5:8 B4:8 | E5:16 | C5:8 C5:8 | B4:8 C5:8 | A4:16
      r:16 | ${rep('C5', 8)} | ${rep('D5', 8)} | ${rep('F#5:1', 8)} r:8
      ${MARCH_HOLD_A} | ${MARCH_HOLD_A2} | G5:8 B5:8`,
    leadDuty: 0.25,
    counterDuty: 0.125,
    echo: true,
    sections: [
      // The fanfare, marching, with sleigh bells
      {
        bars: 16,
        arp: 'stab',
        bass: 'octave',
        drums: [
          ...withFill(`${KICK}/${CLAP}/${SLEIGH}`, `${KICK}/${CLAP}/${SLEIGH}/........s.s.ssss`),
          ...withFill(`${KICK}/${CLAP}/${OPEN}/${SLEIGH}`, `${KICK}/${CLAP}/........s.s.ssss`),
        ],
      },
      // Music box: the minor middle section
      { bars: 8, arp: 'updown', bass: 'hold', leadDuty: 0.125, drums: ['x...j...j...j...', ...Array<string>(6).fill('j...j...j...j...'), 'j...j...j.j.jjjj'] },
      // Build
      { bars: 4, arp: 'up', bass: 'hold', leadDuty: 0.25, build: true, drums: ['s...s...s...s...', 's.s.s.s.s.s.s.s.', 'ssssssssssssssss', 'ssssssss........'] },
      // Drop
      {
        bars: 16,
        arp: 'club',
        bass: 'rolling',
        lead: 'super',
        leadDuty: 0.25,
        drums: [
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${DROP}/........s.s.ssss`,
          `${DROP}/x...............`, ...Array<string>(6).fill(`${DROP}/${SLEIGH}`), `${KICK}/${CLAP}/${OPEN}/........ssssssss`,
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Jingle when the ornament drops in the cup.
  // "...and a happy New Year!" with a big, sparkling landing.
  clear: {
    bpm: 180,
    loop: false,
    chords: 'C+D7 G',
    lead: 'D5 D5 E5:4 A5:4 F#5:4 | G5:16',
    counter: 'B4 B4 C5:4 F#5:4 D5:4 | B4:16',
    leadDuty: 0.25,
    counterDuty: 0.25,
    echo: true,
    sections: [
      { bars: 1, arp: 'none', bass: 'hold', lead: 'super', drums: ['k...k...s.ssssss/j...j...j...j...'] },
      { bars: 1, arp: 'up', bass: 'hold', lead: 'super', drums: ['K.......j.j.j.j./x...............'] },
    ],
  },
} satisfies Record<string, SongDef>;

export type SongId = keyof typeof SONGS;
