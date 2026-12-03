# The Twelve Holes of Christmas — Design

Holiday game jam entry (3 weeks, Dec 2026). Requirements: built with **ExcaliburJS**, **Christmas** themed, **outer space** themed.

## Pitch

Space mini golf. You play as an elf putting a glass ornament across twelve tiny planets. The level select is a
Christmas-tree constellation: each ornament on the tree is a planet/hole. Sink a hole and its ornament lights up;
light all twelve and the star on top shines.

## Design rules

- **Mechanic first, Christmas skin second.** Every planet introduces (or remixes) one physics idea, and the
  Christmas theme lives in how it looks.
- **Roughly one new idea per hole**, building toward a finale that mixes several.
- **Holes sharing a mechanic are never back to back.**
- Holes are pure data (`src/holes/holeNN-*.ts`). One generic `HoleScene` builds any of them.

## Hole lineup (first pass)

| # | Planet | Mechanic | Par |
|---|---|---|---|
| 1 | Up on the Moontop | Walls and bumpers (tutorial) | 3 |
| 2 | Dashing Through the Slow (ice planet) | Low friction luge run; deep snow brakes, and the last drift guards the cup | 3 |
| 3 | Gift Warp | A strong gravity warp whose eye flings the ball in a turning direction; ribbon and gift obstacles | 4 |
| 4 | The Puttcracker Sweet (gingerbread house) | Breakable walls: hard hits smash through, soft ones crack | 3 |
| 5 | Carol of the Belts (toy workshop) | Conveyor belts that carry the ball off the edge; offset walls of toy blocks; a marching drum | 4 |
| 6 | Over the Hill and Through the Snow | King of the hill: the cup tops a snowy hill ringed by cottages and fences whose gates face away from the tee. Ride the glass to a gate, then putt up with the right speed. Putts and wall hits shake up the globe's snow | 3 |
| 7 | We Wish You a 'Mallow Christmas (a mug of cocoa) | Bumper cars: loose, springy marshmallows float in calm cocoa. The ornament knocks them like billiard balls (head-on, it bounces back); they slide, bounce off the mug, the spoon, the candy-cane stirrer and each other, and drift to a stop. A huddle of six rings the cup | 3 |
| 8 | Deck the Holes | Holly-wreath wormholes between giant holly leaves; the ball comes out the far wreath's bow side | 4 |
| 9 | Coal in One (a giant knitted stocking) | **Open space**: tee off from the fur cuff down a long leg with no walls (off the edge is lost in space) while lumps of coal tumble across it; the cup is up in the toe | 3 |
| 10 | I Saw Three Sleighs (two North Pole ice floes) | **Catch a ride**: an uncrossable gap with three reindeer sleighs shuttling across it; roll into the open back of a docked sleigh and it tips you out on the far floe | 3 |
| 11 | O' Christmas Tee (the top of the tree) | Branches joined by light strings that blink on and off; the cup rides in four big bulbs that light one at a time, and a bulb that goes dark drops anything on it | 3 |
| 12 | Twinkle Twinkle Little Par (the tree's star) | Finale: light the star in each of five points to open the cup; circling comets | 7 |

★ Hole 12 *is* the tree-topper star.

## Core rules

- Drag back anywhere and release to putt. Esc cancels an aim.
- Falling into space (or the black hole's core) shatters the ornament: **+1 stroke**, replay from the last resting spot.
- The cup is a tiny wormhole with a slight pull; fast balls lip out.
- Best score per hole is saved locally. Holes unlock in order; finished holes can be replayed.

## Systems (code map)

| System | Where |
|---|---|
| Hole data model | `src/holes/types.ts` |
| Physics (ball vs walls, circles, capsules, forces) | `src/physics.ts`, `src/course/world.ts` |
| Procedural art | `src/art/draw.ts`; scenery in `src/art/scenery.ts`; lettering in `src/art/lettering.ts`; labels and buttons in `src/ui.ts` |
| Hole gameplay, HUD, elf | `src/scenes/HoleScene.ts` |
| Constellation map | `src/scenes/MapScene.ts` |
| Drifting, twinkling star background | `src/starfield.ts` |
| Save data | `src/progress.ts` |
| Sound effects (synthesized) | `src/audio/sfx.ts` |
| Music: chiptune sequencer + songs | `src/audio/music.ts`, `src/audio/songs.ts` |

## Tuning tools

- `tools/balance-check.js`: paste into the browser console on the dev server to see, per hole, the fewest strokes a solver finds, the hole-in-one rate, the fall-off rate and the longest roll.
- Putt power (`puttSpeed`), friction, cup and stopping rules live at the top of `src/course/world.ts`; drag distance for full power (`MAX_DRAG`) is in `src/scenes/HoleScene.ts`.

## Dev shortcuts (dev server only)

- `window.game` is the Excalibur engine.
- Map: **U** unlocks every hole.
- Hole: **N** skips to the next hole.
- Hole: **P** puts the ornament at the pointer (no stroke counted), for practising a shot.

## Open questions / later

- Elf golfer art pass, hole names from the naming session, mobile/touch tuning, a 13th star hole.
