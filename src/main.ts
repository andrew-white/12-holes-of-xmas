import * as ex from 'excalibur';
import { VIEW_H, VIEW_W } from './art/draw';
import { HOLES } from './holes';
import { HoleScene } from './scenes/HoleScene';
import { MapScene } from './scenes/MapScene';
import { ScorecardScene } from './scenes/ScorecardScene';
import { TitleScene } from './scenes/TitleScene';

const scenes: Record<string, ex.Scene> = { title: new TitleScene(), map: new MapScene(HOLES), scorecard: new ScorecardScene(HOLES) };
HOLES.forEach((hole, i) => {
  const next = HOLES[i + 1];
  scenes[`hole${hole.id}`] = new HoleScene(hole, next ? `hole${next.id}` : null);
});

const game = new ex.Engine({
  canvasElementId: 'game',
  width: VIEW_W,
  height: VIEW_H,
  displayMode: ex.DisplayMode.FitScreen,
  backgroundColor: ex.Color.fromHex('#05060f'),
  suppressPlayButton: true,
  pointerScope: ex.PointerScope.Document, // keep tracking a drag even if released off-canvas
  pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
  scenes,
});

game.start('title');

// Dev-only handle for poking at the game from the browser console.
if (import.meta.env.DEV) (window as unknown as { game: ex.Engine }).game = game;
