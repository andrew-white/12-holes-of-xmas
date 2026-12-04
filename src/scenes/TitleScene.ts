import * as ex from 'excalibur';
import * as art from '../art/draw';
import { ROCKET_TAIL, rocket, rocketFlame, titleLogo, titlePainting } from '../art/titleArt';
import { getAudio } from '../audio/context';
import { beatPulse, music } from '../audio/music';
import { toggleMute, unlock } from '../audio/sfx';
import { FROST, type Label, makeButton, screenText, text } from '../ui';
import { fade } from './HoleScene';

/** The intro, counted in beats of the map song (the title starts it, and it carries on to the map). */
const FADE_FROM = 1; // the painting starts fading in on beat 1...
const FADE_TO = 8; // ...and is fully in by the end of the second bar
const LOGO_AT = 12; // the logo lands on bar 4
const START_AT = 16; // and Start appears as the full beat kicks in

const ROCKET_POS = ex.vec(1085, 262);
const ROCKET_ANGLE = -0.42;
const START = { w: 240, h: 68, x: 920, y: 612 };
/** How long to wait for the browser to let the music play before asking for a click. */
const AUDIO_GRACE = 0.5;

type Stage = 'waiting' | 'gate' | 'intro' | 'logo' | 'ready';

const audioRunning = () => getAudio()?.ctx.state === 'running';

/**
 * The title screen: a painted cover like an old cartridge box. It fades in from black with the
 * map song's intro, then the logo lands and a Start button throbs to the beat. If the browser won't
 * play sound until the player interacts (a plain page load, rather than after itch.io's "Run game"
 * click), it waits on black for a click first, so the intro still plays with its music.
 */
export class TitleScene extends ex.Scene {
  private veil!: ex.ScreenElement;
  private logo!: ex.ScreenElement;
  private startBtn!: ex.ScreenElement;
  private startGlow!: ex.ScreenElement;
  private rocketActor!: ex.Actor;
  private flame!: ex.Actor;
  private elapsed = 0;
  private stage: Stage = 'waiting';
  private waited = 0;
  private prompt!: Label;
  private promptEl!: ex.ScreenElement;
  private logoTime = 0;
  private leaving = false;

  override onInitialize(): void {
    const painting = new ex.Actor({ pos: ex.vec(0, 0), anchor: ex.vec(0, 0), z: 0 });
    painting.graphics.use(titlePainting());
    this.add(painting);

    this.flame = new ex.Actor({ pos: ROCKET_POS, z: 1, rotation: ROCKET_ANGLE, anchor: ex.vec(1, 0.5) });
    this.flame.graphics.use(rocketFlame());
    this.add(this.flame);
    this.rocketActor = new ex.Actor({ pos: ROCKET_POS, z: 2, rotation: ROCKET_ANGLE });
    this.rocketActor.graphics.use(rocket());
    this.add(this.rocketActor);

    const logo = titleLogo();
    this.logo = new ex.ScreenElement({ x: art.VIEW_W / 2, y: 112, z: 20 });
    this.logo.graphics.anchor = ex.vec(0.5, 0.5);
    this.logo.graphics.use(logo);
    this.add(this.logo);

    this.startGlow = new ex.ScreenElement({ x: START.x + START.w / 2, y: START.y + START.h / 2, z: 19 });
    this.startGlow.graphics.anchor = ex.vec(0.5, 0.5);
    this.startGlow.graphics.use(art.softGlow(150, 'rgba(255, 210, 110, 0.55)'));
    this.add(this.startGlow);
    this.startBtn = makeButton('Start', START.x, START.y, START.w, START.h, true, () => this.begin(), 21);
    this.add(this.startBtn);

    this.veil = new ex.ScreenElement({ x: 0, y: 0, z: 100 });
    this.veil.graphics.use(new ex.Rectangle({ width: art.VIEW_W, height: art.VIEW_H, color: ex.Color.fromHex('#05060f') }));
    this.add(this.veil);

    this.prompt = text('Click anywhere to begin', 22, FROST);
    this.promptEl = screenText(this.prompt, art.VIEW_W / 2, art.VIEW_H / 2 - 16, 101);
    this.add(this.promptEl);

    this.input.pointers.primary.on('down', () => {
      unlock();
      if (this.stage === 'waiting' || this.stage === 'gate') this.startIntro();
      else this.skip();
    });
    this.input.keyboard.on('press', (e) => {
      unlock();
      if (this.stage === 'waiting' || this.stage === 'gate') return this.startIntro();
      if (e.key === ex.Keys.M) return void toggleMute();
      if (this.stage === 'ready' && (e.key === ex.Keys.Enter || e.key === ex.Keys.Space)) this.begin();
      else this.skip();
    });
  }

  override onActivate(): void {
    // Start the music straight away if the browser allows it. If it doesn't, the song sits at its
    // first note until the player's click lets it play.
    unlock();
    music.play('map');
    this.leaving = false;
    this.waited = 0;
    this.setStage('waiting');
  }

  private startIntro() {
    this.elapsed = 0;
    this.setStage('intro');
  }

  private setStage(stage: Stage) {
    this.stage = stage;
    this.promptEl.graphics.isVisible = stage === 'gate';
    this.logo.graphics.isVisible = stage === 'logo' || stage === 'ready';
    this.startBtn.graphics.isVisible = stage === 'ready';
    this.startGlow.graphics.isVisible = stage === 'ready';
    if (stage === 'logo') this.logoTime = 0;
  }

  /** A click or key during the intro jumps straight to the finished cover. */
  private skip() {
    if (this.stage === 'ready') return;
    this.elapsed = Number.POSITIVE_INFINITY;
    this.setStage('ready');
    this.logoTime = 10;
  }

  private begin() {
    if (this.stage !== 'ready' || this.leaving) return;
    this.leaving = true;
    void this.engine.goToScene('map', { sourceOut: fade('out'), destinationIn: fade('in') });
  }

  /** Beats since the intro began: the music's own count if it's playing, else the song's tempo. */
  private beats(): number {
    return music.beat() ?? (this.elapsed * music.bpm('map')) / 60;
  }

  override onPreUpdate(_engine: ex.Engine, elapsed: number): void {
    const dt = elapsed / 1000;
    const t = performance.now() / 1000;

    // Before the intro: give the browser a moment to start the audio, then ask for a click
    if (this.stage === 'waiting' || this.stage === 'gate') {
      this.waited += dt;
      if (audioRunning()) return this.startIntro();
      if (this.stage === 'waiting' && this.waited > AUDIO_GRACE) this.setStage('gate');
      this.veil.graphics.opacity = 1;
      this.promptEl.graphics.opacity = 0.55 + 0.35 * Math.sin(t * 2.2);
      return;
    }

    this.elapsed += dt;
    const beat = Number.isFinite(this.elapsed) ? this.beats() : Number.POSITIVE_INFINITY;

    // Fade in from black, then a slow drift back as if the camera's settling on the cover
    const fadeIn = Math.min(1, Math.max(0, (beat - FADE_FROM) / (FADE_TO - FADE_FROM)));
    this.veil.graphics.opacity = 1 - fadeIn * fadeIn * (3 - 2 * fadeIn);
    const settle = Math.min(1, Math.max(0, beat / LOGO_AT));
    this.camera.zoom = 1 + 0.06 * (1 - settle) ** 2;
    this.camera.pos = ex.vec(art.VIEW_W / 2, art.VIEW_H / 2);

    if (this.stage === 'intro' && beat >= LOGO_AT) this.setStage('logo');
    if (this.stage === 'logo' && beat >= START_AT) this.setStage('ready');

    // The logo slams in and settles
    if (this.stage !== 'intro') {
      this.logoTime += dt;
      const k = Math.min(1, this.logoTime / 0.45);
      const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // ease out with a little overshoot
      const s = 1.6 - 0.6 * back;
      this.logo.graphics.opacity = Math.min(1, k * 2.5);
      // A gentle bob once it's landed
      const bob = k >= 1 ? Math.sin(t * 1.3) * 3 : 0;
      this.logo.scale = ex.vec(s, s);
      this.logo.pos = ex.vec(art.VIEW_W / 2, 112 + bob);
    }

    // Start throbs with the beat
    if (this.stage === 'ready') {
      const { pulse } = beatPulse('map');
      const s = 1 + 0.07 * pulse;
      this.startBtn.scale = ex.vec(s, s);
      this.startBtn.pos = ex.vec(START.x + (START.w * (1 - s)) / 2, START.y + (START.h * (1 - s)) / 2);
      this.startGlow.scale = ex.vec(0.85 + 0.35 * pulse, 0.5 + 0.2 * pulse);
      this.startGlow.graphics.opacity = 0.35 + 0.65 * pulse;
    }

    // The rocket bobs along on its flame, which flickers gently
    const bob = ex.vec(Math.sin(t * 0.9) * 5, Math.sin(t * 1.3) * 6);
    this.rocketActor.pos = ROCKET_POS.add(bob);
    const tail = ex.vec(ROCKET_TAIL, 0).rotate(ROCKET_ANGLE);
    this.flame.pos = this.rocketActor.pos.add(tail);
    const flicker = 0.92 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23);
    this.flame.scale = ex.vec(flicker, 0.96 + 0.04 * Math.sin(t * 13));
  }
}
