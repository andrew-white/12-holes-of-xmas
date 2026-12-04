import * as ex from 'excalibur';
import { BOARD_IDS, type BoardEntry, type BoardId, type Boards, type HoleResult, NAME_MAX, type NameOwner, cleanName } from '../../shared/leaderboard';
import * as art from '../art/draw';
import { lineWidth } from '../art/lettering';
import { HEADER_HEIGHT, RETRY_COLOR, SCORE_COLOR, type ScoreRow, TIME_COLOR, boardTab, formatDiff, nameBlank, scorecardHeader, scorecardRow } from '../art/scorecard';
import { beatPulse, music } from '../audio/music';
import { sfx, toggleMute, unlock } from '../audio/sfx';
import type { HoleDef } from '../holes/types';
import { checkName, fetchBoards, isPosted, leaderboardEnabled, postScore, savedName } from '../leaderboard';
import { formatTime, holeTime, loadProgress, retryCount, totalTime } from '../progress';
import { addStarfield } from '../starfield';
import { BERRY, INK, type Label, PINE, fitSize, makeButton, makeIcon, screenText, text } from '../ui';
import { type MapActivation, fade } from './HoleScene';

export interface ScorecardActivation {
  /** True straight after sinking the last hole: going back then lights the star on the map. */
  finale?: boolean;
  /** Open on the leaderboard (from the map's Leaderboard button) rather than your card. */
  board?: boolean;
}

const CX = art.VIEW_W / 2;
const PAPER = { w: 720, h: 690, y: 14 };
const TABLE = { w: 620, y: 212, row: 29 };
const LEFT = CX - TABLE.w / 2;
const STATS_Y = 84;
const STAT_X = 165; // each big figure's distance from the middle
/** The card's bottom row: the blank you sign your name in, then post, then back. */
const ACTIONS = { y: 600, h: 46, name: 250, post: 170, back: 180, gap: 10 };
const NAME_SIZE = 20;
const NAME_WEIGHT = 1.7;
const NAME_INSET = 8;
/** The leaderboard: the toggle between its boards, then the table. */
const TABS_Y = 82;
const BOARD = { y: 158, row: 32 };
const TAB_NAMES: Record<BoardId, string> = { clean: 'Clean runs', all: 'All runs', fast: 'Fastest' };

const ROW_GAP = 0.08; // seconds between rows inking in
const ROWS_FROM = 0.35;

const FAINT_INK = 'rgba(74, 36, 20, 0.4)';

interface Reveal {
  el: ex.ScreenElement;
  at: number;
  home: ex.Vector;
  kind: 'row' | 'stat' | 'fade';
}

type BoardState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; boards: Boards };

function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/**
 * The scorecard after the last hole: the total against par, the time and the number of retries,
 * big at the top, then every hole's score and retries. Retries are counted because two equal scores aren't
 * equal if one took a lot of do-overs.
 *
 * Sign your name at the bottom to post the card to the leaderboard, which then takes over the paper.
 */
export class ScorecardScene extends ex.Scene {
  private readonly holes: HoleDef[];
  private dynamic: ex.Entity[] = [];
  private reveals: Reveal[] = [];
  private clock = 0;
  private finale = false;
  private leaving = false;
  private scoreFigure: ex.ScreenElement | null = null;

  private view: 'card' | 'board' = 'card';
  /** Once you've seen the card ink in, coming back to it shows it straight away. */
  private cardSeen = false;
  private boardState: BoardState = { status: 'loading' };
  private tab: BoardId = 'all';
  /** Bumped by every request, so a reply that arrives after you've moved on is ignored. */
  private request = 0;
  /** Set by replies from the server; handled on the next update. */
  private pending: 'build' | 'actions' | 'post' | null = null;

  // Signing your name
  private readonly nameBox = document.createElement('input');
  private name = '';
  private typing = false;
  private posting = false;
  private postFailed = false;
  private actionsAt = 0;
  private blank: ex.ScreenElement | null = null;
  private nameEl: ex.ScreenElement | null = null;
  private nameLabel: Label | null = null;
  private placeholder: ex.ScreenElement | null = null;
  private caret: ex.ScreenElement | null = null;
  private action: ex.ScreenElement | null = null;
  private actionText = '';
  private failNote: ex.ScreenElement | null = null;

  // Whether the name's already on the board from another browser, checked as you type
  private owner: { name: string; owner: NameOwner } | null = null;
  private checkAt: number | null = null;
  private checkRequest = 0;
  /** Post was pressed before the check came back. */
  private checking = false;
  /** "Already on the board": confirming an update to someone else's (or your other browser's) name. */
  private confirm: ex.Entity[] = [];

  constructor(holes: HoleDef[]) {
    super();
    this.holes = holes;
  }

  override onInitialize(): void {
    addStarfield(this, 1224);
    const paper = new ex.ScreenElement({ x: CX - PAPER.w / 2, y: PAPER.y, z: 10 });
    paper.graphics.use(art.scroll(PAPER.w, PAPER.h));
    this.add(paper);
    this.setUpInput();

    this.input.pointers.primary.on('down', (e) => {
      unlock();
      if (this.confirm.length) return;
      // Excalibur keeps clicks on the canvas from moving focus, so a click picks the pen up if
      // it's on the name blank and puts it down anywhere else.
      if (this.overBlank(e.screenPos)) this.focusName();
      else this.nameBox.blur();
      this.revealAll();
    });
    this.input.keyboard.on('press', (e) => {
      unlock();
      if (e.key === ex.Keys.M) return void toggleMute();
      if (this.confirm.length) {
        if (e.key === ex.Keys.Enter) this.primaryAction(true);
        if (e.key === ex.Keys.Escape) this.changeName();
        return;
      }
      if (this.clock < this.doneAt()) return this.revealAll();
      if (e.key === ex.Keys.Enter || e.key === ex.Keys.Space || e.key === ex.Keys.Escape) this.back();
    });
  }

  /** The hidden text box that takes the typing; the paper shows it in the game's lettering. */
  private setUpInput() {
    const box = this.nameBox;
    box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;border:0;padding:0;pointer-events:none;';
    box.maxLength = NAME_MAX + 4;
    box.autocomplete = 'off';
    box.spellcheck = false;
    box.setAttribute('aria-label', 'Your name for the leaderboard');
    box.addEventListener('focus', () => {
      unlock();
      this.setTyping(true);
    });
    box.addEventListener('blur', () => this.setTyping(false));
    box.addEventListener('input', () => this.onType());
    box.addEventListener('keydown', (e) => {
      // While you're typing, keys belong to the name, not to the game's shortcuts.
      e.stopPropagation();
      // The paper only draws a caret at the end, so the cursor stays there.
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) e.preventDefault();
      if (e.key === 'Enter') this.primaryAction();
      if (e.key === 'Escape') box.blur();
    });
    box.addEventListener('keyup', (e) => e.stopPropagation());
    document.body.appendChild(box);
  }

  override onActivate(ctx: ex.SceneActivationContext<ScorecardActivation>): void {
    music.play('scorecard');
    this.finale = ctx.data?.finale ?? false;
    this.leaving = false;
    this.view = 'card';
    this.cardSeen = false;
    this.posting = false;
    this.postFailed = false;
    this.checking = false;
    this.name = savedName();
    this.nameBox.value = this.name;
    this.owner = null;
    this.checkAt = this.name ? 0 : null;
    if (ctx.data?.board) this.showBoard(false);
    else this.build();
  }

  override onDeactivate(): void {
    this.nameBox.blur();
    this.request++;
  }

  /** Every hole's best strokes, retries and time, or null if any hole hasn't been finished. */
  private results(): HoleResult[] | null {
    const best = loadProgress().best;
    if (this.holes.some((h) => best[h.id] === undefined)) return null;
    return this.holes.map((h) => {
      const time = holeTime(h.id);
      return time === null ? { strokes: best[h.id], retries: retryCount(h.id) } : { strokes: best[h.id], retries: retryCount(h.id), time };
    });
  }

  private get par(): number {
    return this.holes.reduce((s, h) => s + h.par, 0);
  }

  private build() {
    this.closeConfirm();
    for (const e of this.dynamic) e.kill();
    this.dynamic = [];
    this.reveals = [];
    this.clock = 0;
    this.scoreFigure = this.blank = this.nameEl = this.placeholder = this.caret = this.action = this.failNote = null;
    this.nameLabel = null;
    this.actionText = '';
    if (this.view === 'card') {
      this.buildCard();
      if (this.cardSeen) this.revealAll();
    } else {
      this.nameBox.blur();
      this.buildBoard();
    }
  }

  private reveal<T extends ex.ScreenElement>(el: T, at: number, kind: Reveal['kind']): T {
    el.graphics.opacity = 0;
    this.add(el);
    this.dynamic.push(el);
    this.reveals.push({ el, at, home: el.pos.clone(), kind });
    return el;
  }

  // ---------------------------------------------------------------------------------------------
  // The card

  private buildCard() {
    const best = loadProgress().best;
    const rows: ScoreRow[] = this.holes.map((h) => ({ id: h.id, name: h.name, diff: (best[h.id] ?? h.par) - h.par, retries: retryCount(h.id) }));
    const strokes = this.holes.reduce((s, h) => s + (best[h.id] ?? 0), 0);
    const diff = strokes - this.par;
    const retries = rows.reduce((s, r) => s + r.retries, 0);

    const ink = { outline: false };
    this.reveal(screenText(text('Final Scorecard', 24, BERRY, { ...ink, weight: 1.9 }), CX, 48, 20), 0, 'fade');

    // The headline: the score against par, and the retries it took
    const statsAt = ROWS_FROM + rows.length * ROW_GAP + 0.25;
    this.reveal(screenText(text('Score', 14, PINE, ink), CX - STAT_X, STATS_Y, 20), statsAt, 'fade');
    this.reveal(screenText(text('Retries', 14, PINE, ink), CX + STAT_X, STATS_Y, 20), statsAt, 'fade');
    const scoreText = text(formatDiff(diff), 66, SCORE_COLOR, { ...ink, weight: 2.6 });
    this.scoreFigure = this.reveal(this.figure(scoreText, CX - STAT_X), statsAt, 'stat');
    // Between them, the time the run took on the holes (runs from before timing began have none)
    const time = totalTime();
    if (time !== null) {
      this.reveal(screenText(text('Time', 14, PINE, ink), CX, STATS_Y, 20), statsAt, 'fade');
      this.reveal(this.figure(text(formatTime(time), 32, TIME_COLOR, { ...ink, weight: 2.2 }), CX), statsAt + 0.25, 'stat');
    }
    const retryText = text(`${retries}`, 66, RETRY_COLOR, { ...ink, weight: 2.6 });
    this.reveal(this.figure(retryText, CX + STAT_X), statsAt + (time === null ? 0.25 : 0.5), 'stat');
    const parLine = `${strokes} strokes  ·  Par ${this.par}`;
    this.reveal(screenText(text(diff === 0 ? `${parLine}  ·  Even` : parLine, 15, INK, ink), CX - STAT_X, STATS_Y + 94, 20), statsAt + 0.4, 'fade');
    // With a leaderboard, say how to get on its clean board
    const retryLine = retries === 0 ? 'A clean run!' : leaderboardEnabled ? 'Start over for a clean run' : 'Restarts and replays';
    this.reveal(screenText(text(retryLine, 15, INK, ink), CX + STAT_X, STATS_Y + 94, 20), statsAt + 0.4, 'fade');

    // Every hole, inking in one by one
    const header = new ex.ScreenElement({ x: LEFT, y: TABLE.y, z: 20 });
    header.graphics.use(scorecardHeader(TABLE.w));
    this.reveal(header, ROWS_FROM - 0.15, 'fade');
    rows.forEach((row, i) => {
      const el = new ex.ScreenElement({ x: LEFT, y: TABLE.y + HEADER_HEIGHT + i * TABLE.row, z: 20 });
      el.graphics.use(scorecardRow(row, TABLE.w, TABLE.row, i % 2 === 1));
      this.reveal(el, ROWS_FROM + i * ROW_GAP, 'row');
    });

    this.actionsAt = statsAt + 0.8;
    if (leaderboardEnabled && this.results()) {
      this.buildSignature();
    } else {
      const btnY = TABLE.y + HEADER_HEIGHT + rows.length * TABLE.row + 22;
      this.reveal(makeButton('Back to the tree', CX - 130, btnY, 260, 52, true, () => this.back(), 30), this.actionsAt, 'fade');
    }
  }

  /** A big number, centred on x. Its anchor is its middle, so it can scale in place. */
  private figure(label: ex.Graphic, x: number): ex.ScreenElement {
    const el = new ex.ScreenElement({ x, y: STATS_Y + 56, z: 20 });
    el.graphics.anchor = ex.vec(0.5, 0.5);
    el.graphics.use(label);
    return el;
  }

  /** The bottom of the card: sign your name, post it, or head back. */
  private buildSignature() {
    const at = this.actionsAt;
    const { y, h } = ACTIONS;

    this.blank = this.reveal(new ex.ScreenElement({ x: LEFT, y, width: ACTIONS.name, height: h, z: 20 }), at, 'fade');
    this.blank.graphics.use(nameBlank(ACTIONS.name, h, this.typing));

    const placeholder = text('Sign your name', 16, FAINT_INK, { align: 'left', outline: false, weight: 1.5 });
    this.placeholder = this.reveal(screenText(placeholder, LEFT + NAME_INSET, y + h / 2 - placeholder.height / 2, 21), at, 'fade');

    this.nameLabel = text(this.name, NAME_SIZE, INK, { align: 'left', outline: false, weight: NAME_WEIGHT });
    this.nameEl = this.reveal(screenText(this.nameLabel, LEFT + NAME_INSET, y, 21), at, 'fade');

    this.caret = new ex.ScreenElement({ x: LEFT, y, z: 22 });
    this.caret.graphics.use(new ex.Rectangle({ width: 2, height: NAME_SIZE * 0.72 + 6, color: ex.Color.fromHex(BERRY) }));
    this.caret.graphics.isVisible = false;
    this.add(this.caret);
    this.dynamic.push(this.caret);

    const backX = LEFT + ACTIONS.name + ACTIONS.post + ACTIONS.gap * 2;
    this.reveal(makeButton('Back to the tree', backX, y, ACTIONS.back, h, false, () => this.back(), 30), at, 'fade');

    this.refreshName();
  }

  /** Puts the name (and its caret) where they belong after it changes. */
  private refreshName() {
    const label = this.nameLabel;
    if (!label || !this.nameEl || !this.caret || !this.placeholder) return;
    const size = fitSize(this.name || 'W', NAME_SIZE, ACTIONS.name - NAME_INSET * 2 - 6, NAME_WEIGHT);
    label.size = size;
    label.text = this.name;
    this.nameEl.pos = ex.vec(LEFT + NAME_INSET, ACTIONS.y + ACTIONS.h / 2 - label.height / 2 - 1);
    const pad = Math.ceil(size * 0.3);
    const cap = size * 0.72;
    this.caret.pos = ex.vec(LEFT + NAME_INSET + pad + lineWidth(this.name, cap, NAME_WEIGHT) + 3, ACTIONS.y + ACTIONS.h / 2 - cap / 2 - 4);
    this.placeholder.graphics.isVisible = this.name === '' && !this.typing;
    this.refreshActions();
  }

  private overBlank(p: ex.Vector): boolean {
    const b = this.blank;
    if (!b || this.clock < this.actionsAt) return false;
    return p.x >= b.pos.x && p.x <= b.pos.x + ACTIONS.name && p.y >= b.pos.y && p.y <= b.pos.y + ACTIONS.h;
  }

  /** Pick up the pen, with the cursor at the end of the name. */
  private focusName() {
    const box = this.nameBox;
    box.focus({ preventScroll: true });
    box.setSelectionRange(box.value.length, box.value.length);
  }

  private setTyping(on: boolean) {
    this.typing = on;
    this.blank?.graphics.use(nameBlank(ACTIONS.name, ACTIONS.h, on));
    this.refreshName();
  }

  private onType() {
    const clean = cleanName(this.nameBox.value, true);
    if (clean !== this.nameBox.value) this.nameBox.value = clean;
    this.name = clean;
    this.postFailed = false;
    this.checkAt = this.clock + 0.4; // once they pause typing
    this.refreshName();
  }

  /** What's known about the name as it stands, or undefined if it hasn't been checked yet. */
  private nameOwner(): NameOwner | undefined {
    return this.owner?.name === cleanName(this.name) ? this.owner.owner : undefined;
  }

  /** Ask the board about the name. With `thenPost`, carry on posting once it answers. */
  private checkOwner(thenPost = false) {
    this.checkAt = null;
    const name = cleanName(this.name);
    if (!name || !this.results()) return;
    const id = ++this.checkRequest;
    checkName(name).then(
      (owner) => {
        if (id !== this.checkRequest) return;
        this.owner = { name, owner };
        this.pending = thenPost ? 'post' : 'actions';
      },
      () => {
        if (id !== this.checkRequest || !thenPost) return;
        this.checking = false;
        this.postFailed = true;
        this.pending = 'actions';
      },
    );
  }

  private actionLabel(): string {
    if (this.posting || this.checking) return 'Posting';
    const results = this.results();
    if (results && isPosted(this.name, results)) return 'Leaderboard';
    return this.nameOwner() === 'other' ? 'Update score' : 'Post score';
  }

  /** The post button says what it'll do, and a note appears under it if posting failed. */
  private refreshActions() {
    if (this.view !== 'card' || !this.blank) return;
    const label = this.actionLabel();
    if (label !== this.actionText || !this.action) {
      this.action?.kill();
      const x = LEFT + ACTIONS.name + ACTIONS.gap;
      this.action = this.reveal(makeButton(label, x, ACTIONS.y, ACTIONS.post, ACTIONS.h, true, () => this.primaryAction(), 30), this.actionsAt, 'fade');
      this.actionText = label;
    }
    if (this.postFailed && !this.failNote) {
      const note = text("Couldn't reach the leaderboard. Try again?", 14, BERRY, { outline: false });
      this.failNote = this.reveal(screenText(note, CX, ACTIONS.y + ACTIONS.h + 10, 20), 0, 'fade');
    } else if (!this.postFailed && this.failNote) {
      this.failNote.kill();
      this.failNote = null;
    }
  }

  /**
   * Post the card, or if it's already up, go and look at the board. If the name's on the board
   * from another browser, it asks first (`confirmed` is the answer).
   */
  private primaryAction(confirmed = false) {
    const results = this.results();
    if (this.view !== 'card' || this.posting || !results) return;
    if (this.confirm.length && !confirmed) return;
    this.closeConfirm();
    if (isPosted(this.name, results)) return this.showBoard();
    if (!cleanName(this.name)) {
      this.focusName();
      return;
    }
    const owner = this.nameOwner();
    if (owner === undefined) {
      if (this.checking) return;
      this.checking = true;
      this.nameBox.blur();
      this.refreshActions();
      this.checkOwner(true);
      return;
    }
    if (this.checking) {
      this.checking = false;
      this.refreshActions();
    }
    if (owner === 'other' && !confirmed) return this.openConfirm();
    this.posting = true;
    this.postFailed = false;
    this.nameBox.blur();
    this.refreshActions();
    const id = ++this.request;
    postScore(this.name, results).then(
      (boards) => {
        if (id !== this.request) return;
        this.posting = false;
        this.name = cleanName(this.name);
        this.nameBox.value = this.name;
        this.owner = { name: this.name, owner: 'you' };
        this.cardSeen = true;
        this.showBoards(boards);
        sfx.unlock();
      },
      () => {
        if (id !== this.request) return;
        this.posting = false;
        this.postFailed = true;
        this.pending = 'actions';
      },
    );
  }

  /** The name's on the board from another browser: update that entry, or pick another name? */
  private openConfirm() {
    this.nameBox.blur();
    const cy = art.VIEW_H / 2;
    const w = 680;
    const h = 290;
    const name = cleanName(this.name);
    const ink = { outline: false };
    const dim = new ex.ScreenElement({ x: 0, y: 0, z: 300 });
    dim.graphics.use(new ex.Rectangle({ width: art.VIEW_W, height: art.VIEW_H, color: ex.Color.fromRGB(5, 6, 15, 0.6) }));
    dim.graphics.anchor = ex.vec(0, 0);
    const box = new ex.ScreenElement({ x: CX - w / 2, y: cy - h / 2, z: 301 });
    box.graphics.use(art.scroll(w, h));
    const body = `${name} is already on the board from another browser.\nIf that's you, the board keeps your better card.\nIf it isn't, add an initial to tell you apart.`;
    this.confirm = [
      dim,
      box,
      screenText(text('Already on the board', 30, BERRY, { ...ink, weight: 2 }), CX, cy - 100, 302),
      screenText(text(body, fitSize(`${name} is already on the board from another browser.`, 18, w - 110), INK, ink), CX, cy - 46, 302),
      makeButton('Change name', CX - 205, cy + 58, 195, 50, false, () => this.changeName(), 303),
      makeButton('Update score', CX + 10, cy + 58, 195, 50, true, () => this.primaryAction(true), 303),
    ];
    for (const e of this.confirm) this.add(e);
  }

  private closeConfirm() {
    for (const e of this.confirm) e.kill();
    this.confirm = [];
  }

  /** Back to the blank, pen at the end, to add an initial. */
  private changeName() {
    this.closeConfirm();
    this.focusName();
  }

  // ---------------------------------------------------------------------------------------------
  // The leaderboard

  /** `fromCard` is false when coming straight from the map, so the card still inks in if you go to it. */
  private showBoard(fromCard = true) {
    this.view = 'board';
    if (fromCard) this.cardSeen = true;
    this.boardState = { status: 'loading' };
    this.build();
    const id = ++this.request;
    fetchBoards().then(
      (boards) => {
        if (id !== this.request) return;
        this.showBoards(boards);
      },
      () => {
        if (id !== this.request) return;
        this.boardState = { status: 'error' };
        this.pending = 'build';
      },
    );
  }

  /** Opens on the clean board if you're on it, otherwise on all runs. Rebuilds on the next update. */
  private showBoards(boards: Boards) {
    this.boardState = { status: 'ready', boards };
    this.tab = boards.clean.you ? 'clean' : 'all';
    this.view = 'board';
    this.pending = 'build';
  }

  private switchTab(tab: BoardId) {
    if (tab === this.tab) return;
    this.tab = tab;
    this.build();
  }

  private showCard() {
    this.request++;
    this.view = 'card';
    this.build();
  }

  private buildBoard() {
    const ink = { outline: false };
    const state = this.boardState;
    this.reveal(screenText(text('Leaderboard', 24, BERRY, { ...ink, weight: 1.9 }), CX, 48, 20), 0, 'fade');

    let status = 'Fetching the scores';
    if (state.status === 'error') status = "Couldn't reach the leaderboard";
    if (state.status === 'ready') {
      this.buildTabs();
      const { top, you, players } = state.boards[this.tab];
      if (you) status = `You're ${ordinal(you.rank)} of ${players}`;
      else if (players === 0) status = { clean: 'No clean runs yet', all: 'No scores yet', fast: 'No timed runs yet' }[this.tab];
      else if (this.tab === 'all') status = `${players} on the board`;
      else status = `${players} ${this.tab === 'clean' ? 'clean' : 'timed'} ${players === 1 ? 'run' : 'runs'}`;
      this.buildTable(top, you);
    }
    this.reveal(screenText(text(status, 18, state.status === 'error' ? BERRY : PINE, { ...ink, weight: 1.7 }), CX, state.status === 'ready' ? 124 : 86, 20), 0, 'fade');

    const y = ACTIONS.y;
    if (state.status === 'error') {
      this.reveal(makeButton('Try again', CX - 90, 300, 180, ACTIONS.h, true, () => this.showBoard(), 30), 0, 'fade');
    }
    // Your card is only here once you've played every hole
    if (this.results()) {
      this.reveal(makeButton('My scorecard', CX - 215, y, 200, ACTIONS.h, false, () => this.showCard(), 30), 0.3, 'fade');
      this.reveal(makeButton('Back to the tree', CX - 5, y, 220, ACTIONS.h, true, () => this.back(), 30), 0.3, 'fade');
    } else {
      this.reveal(makeButton('Back to the tree', CX - 110, y, 220, ACTIONS.h, true, () => this.back(), 30), 0.3, 'fade');
    }
  }

  /** "Clean runs · All runs · Fastest": the one showing is inked in red and underlined. */
  private buildTabs() {
    const widths = BOARD_IDS.map((id) => boardTab(TAB_NAMES[id], id === this.tab, false).width);
    const gap = 30;
    let x = CX - (widths.reduce((s, w) => s + w, 0) + gap * (widths.length - 1)) / 2;
    BOARD_IDS.forEach((id, i) => {
      if (i > 0) this.reveal(screenText(text('·', 18, FAINT_INK, { outline: false }), x - gap / 2, TABS_Y + 4, 20), 0, 'fade');
      const el = makeIcon((hover) => boardTab(TAB_NAMES[id], id === this.tab, hover), x, TABS_Y, () => this.switchTab(id), 30);
      this.reveal(el, 0, 'fade');
      x += widths[i] + gap;
    });
  }

  private buildTable(top: BoardEntry[], you: BoardEntry | null) {
    if (top.length === 0) {
      const untimed = this.tab === 'fast' && this.results()?.[0]?.time === undefined;
      const hint =
        this.tab === 'clean'
          ? 'Play all twelve holes with no retries to get on this board.'
          : untimed
            ? 'Start over for a timed run to get on this board.'
            : 'Post your scorecard to be the first.';
      this.reveal(screenText(text(hint, 15, INK, { outline: false }), CX, BOARD.y + 60, 20), 0.1, 'fade');
      return;
    }
    const header = new ex.ScreenElement({ x: LEFT, y: BOARD.y, z: 20 });
    header.graphics.use(scorecardHeader(TABLE.w, 'Rank', this.tab === 'fast'));
    this.reveal(header, 0.1, 'fade');
    const rowAt = (i: number) => BOARD.y + HEADER_HEIGHT + i * BOARD.row;
    const addRow = (i: number, e: BoardEntry) => {
      const el = new ex.ScreenElement({ x: LEFT, y: rowAt(i), z: 20 });
      const row: ScoreRow = { id: e.rank, name: e.name, diff: e.strokes - this.par, retries: e.retries };
      if (this.tab === 'fast' && e.time !== null) row.time = formatTime(e.time);
      el.graphics.use(scorecardRow(row, TABLE.w, BOARD.row, i % 2 === 1, e.you));
      this.reveal(el, 0.2 + i * ROW_GAP, 'row');
    };
    top.forEach((e, i) => addRow(i, e));
    // Further down the board: a gap, then your own row
    if (you && !top.some((e) => e.you)) {
      this.reveal(screenText(text('·  ·  ·', 16, FAINT_INK, { outline: false }), CX, rowAt(top.length) + 6, 20), 0.2 + top.length * ROW_GAP, 'fade');
      addRow(top.length + 1, you);
    }
  }

  // ---------------------------------------------------------------------------------------------

  private doneAt(): number {
    return Math.max(0, ...this.reveals.map((r) => r.at)) + 0.5;
  }

  /** A click or key while it's still inking in finishes it at once. */
  private revealAll() {
    this.clock = Math.max(this.clock, this.doneAt());
  }

  private back() {
    if (this.leaving || this.confirm.length || this.clock < this.doneAt()) return;
    this.leaving = true;
    this.nameBox.blur();
    sfx.click();
    const completed = this.finale ? this.holes[this.holes.length - 1].id : undefined;
    void this.engine.goToScene<MapActivation>('map', { sceneActivationData: { completed }, sourceOut: fade('out'), destinationIn: fade('in') });
  }

  override onPreUpdate(_engine: ex.Engine, elapsed: number): void {
    const pending = this.pending;
    this.pending = null;
    if (pending === 'build') this.build();
    if (pending === 'actions') this.refreshActions();
    if (pending === 'post') {
      // The check's back: post, or ask first (or check again if the name changed meanwhile)
      if (this.nameOwner() === undefined) this.checking = false;
      this.primaryAction();
    }
    if (this.checkAt !== null && this.clock >= this.checkAt && this.view === 'card') this.checkOwner();

    const before = this.clock;
    this.clock += elapsed / 1000;
    for (const r of this.reveals) {
      const k = Math.min(1, Math.max(0, (this.clock - r.at) / (r.kind === 'stat' ? 0.4 : 0.3)));
      r.el.graphics.opacity = k;
      if (r.kind === 'row') r.el.pos = r.home.add(ex.vec(-14 * (1 - k) ** 2, 0));
      if (r.kind === 'stat') {
        // Lands with a little overshoot, and a chime as each one does
        const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
        const s = 1.5 - 0.5 * back;
        r.el.scale = ex.vec(s, s);
        if (before < r.at && this.clock >= r.at && this.clock < r.at + 0.2) sfx.unlock();
      }
    }
    const done = this.clock > this.doneAt();
    // Once it's landed, the score throbs gently with the music
    const fig = this.scoreFigure;
    if (fig && done) {
      const s = 1 + 0.04 * beatPulse('scorecard').pulse;
      fig.scale = ex.vec(s, s);
    }
    // First time here with nothing posted: the pen's ready as soon as the card has inked in
    const doneAt = this.doneAt();
    if (this.blank && !this.name && before <= doneAt && this.clock > doneAt) this.focusName();
    if (this.caret) this.caret.graphics.isVisible = this.typing && done && this.clock % 1 < 0.6;
  }
}
