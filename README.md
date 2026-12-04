# The Twelve Holes of Christmas

Space mini golf for a holiday game jam. You play as an elf putting a glass ornament across twelve tiny
planets. The level select is a Christmas tree drawn in the stars: every ornament on the tree is a planet,
and every planet is a hole. Sink a hole to light its ornament; light all twelve and the star on top shines.

Built with [ExcaliburJS](https://excaliburjs.com/) and TypeScript. The jam's rules: use Excalibur, and be
both **Christmas** and **outer space** themed.

## How to play

- **Drag back** from anywhere on the screen and **release** to putt. The arrow shows direction and power
  (green is gentle, red is full strength).
- Fewest strokes wins. Each hole has a par, and your best score is saved in the browser. **Start over** on
  the map clears it.
- Like a real cup, a slow ball drops in, but a fast one hops off the far lip, which knocks it off line and slows it down.
- Falling off into space, or into the black hole, shatters your ornament: **+1 stroke** and you replay from
  where you last stopped.

| Key | Action |
|---|---|
| Esc | Cancel an aim, or go back to the map |
| R | Restart the hole |
| Enter | Continue after sinking a hole; on the map, play the next hole |
| M | Sound on/off |

## The holes

Each planet brings its own physics, with a Christmas skin on top:

| # | Planet | What's new |
|---|---|---|
| 1 | Up on the Moontop | Walls and peppermint bumpers |
| 2 | Dashing Through the Slow | Ice: almost no friction; deep snow as brakes |
| 3 | Gift Warp | A gravity warp that bends putts and flings them from its eye |
| 4 | The Puttcracker Sweet | Gingerbread walls to smash through |
| 5 | Carol of the Belts | Conveyor belts that run off the edge, and marching toy drums |
| 6 | Over the Hill and Through the Snow | The cup sits on a snowy hilltop inside a village ring; every knock shakes up the snow |
| 7 | We Wish You a 'Mallow Christmas | A giant mug of cocoa full of happy marshmallows that bump about like billiard balls; a huddle of them guards the cup |
| 8 | Deck the Holes | Holly-wreath wormholes between floating holly leaves |
| 9 | Coal in One | A giant knitted stocking with an open, wall-less leg and tumbling lumps of coal |
| 10 | I Saw Three Sleighs | Catch a passing reindeer sleigh across a gap between ice floes |
| 11 | O' Christmas Tee | Blinking light strings, and a cup that hops between the tree's bulbs |
| 12 | Twinkle Twinkle Little Par | The star itself: light all five points to open the cup |

## Running it

Requires Node.js 20.19+ or 22.12+ (a Vite requirement).

```bash
npm install
npm run dev       # dev server at http://localhost:5173
npm run build     # type-check and build to dist/
npm run preview   # serve the production build
npm run package   # build and zip for itch.io -> twelve-holes-of-christmas.zip
```

### Publishing on itch.io

Run `npm run package`, then on the itch project page set **Kind of project** to **HTML**, upload the zip,
tick **This file will be played in the browser**, set the viewport to **1280 × 720**, and enable the
fullscreen button. The build uses relative paths, so it also works on any static host.

## Leaderboard

After the last hole, players can sign the scorecard and post it to a shared leaderboard. There are three
boards: **Clean runs** only takes scorecards with no retries (every hole played once), ranked by strokes;
**All runs** takes every scorecard, ranked by strokes and then retries; **Fastest** ranks by time. Each
device keeps its best entry on each board, so starting over to chase a clean run never costs a better
card. A name appears once on each board, with its best entry from any device, so playing on a second
browser doesn't list you twice. Signing with a name that's already on the board from another browser turns
**Post score** into **Update score**, and asks first: if it's someone else's name, add an initial.

The time is time on the holes: the clock runs from arriving on a hole until the ball drops, over every
attempt, and stops on the map (and while the tab is hidden). It always runs; the map's **Show timer** button
just shows it while you play. Runs saved before timing was added have no time until you start over.

The board is a small API (`api/scores.ts`) on Vercel with a Neon Postgres database. The table is created
on first use. In development, `npm run dev` serves the same API itself from a local Postgres (PGlite, kept in
`node_modules/.cache/scores-dev`), so the whole flow works offline.

To set it up:

1. On Vercel, import this GitHub repo as a new project (it detects Vite) and deploy.
2. In the project's **Storage** tab, create a **Neon** database and connect it to the project. That sets
   `DATABASE_URL`. Redeploy, then check that `https://<your-domain>/api/scores` returns
   every board, empty: `{"clean":{"top":[],...},"all":{...},"fast":{...}}`.
3. Create `.env.production` containing `VITE_SCORES_URL=https://<your-domain>/api/scores`, then run
   `npm run package` and upload the zip to itch.io as usual.

Builds without `VITE_SCORES_URL` have no leaderboard, and the scorecard works on its own. To remove an
entry, use Neon's SQL editor, e.g. `delete from scores where name = 'SOME NAME';`
(that removes it from every board).

## Project layout

```
src/
  main.ts              Engine setup and scene list
  holes/               One file per hole (pure data) + shared types and shape helpers
  course/world.ts      Course simulation: walls, movers, wells, zones, teleporters, rules
  physics.ts           Ball collision and friction math
  scenes/MapScene.ts   The constellation tree (level select)
  scenes/HoleScene.ts  Playing a hole: input, HUD, elf, effects
  starfield.ts         Drifting, twinkling star background
  art/draw.ts          All graphics, drawn in code (no image files)
  art/scenery.ts       Set dressing on and around each hole
  art/lettering.ts     The game's own lettering (stroked paths, no font files)
  audio/sfx.ts         Sound effects, synthesized with Web Audio (no audio files)
  audio/music.ts       Chiptune sequencer: pulse/triangle/noise channels, like an NES
  audio/songs.ts       The soundtrack, written as text (map theme, one loop per hole, clear jingle)
  progress.ts          Best scores and retries in localStorage
  leaderboard.ts       Posting to and fetching the leaderboard
  scenes/ScorecardScene.ts  The final scorecard and the leaderboard
api/
  scores.ts            The leaderboard endpoint on Vercel (GET the board, POST a scorecard)
  _scores.ts           Its logic and SQL, shared with the dev server
shared/leaderboard.ts  Rules both sides agree on: names, limits, validation
docs/DESIGN.md         Design notes and hole lineup
tools/balance-check.js Hole balance checker (see below)
```

### Adding or changing a hole

Holes are plain data. Copy one of the files in `src/holes/`, edit the geometry and features (see
`src/holes/types.ts` for everything available), and add it to `src/holes/index.ts`. The scene, art and
physics are built from the data automatically.

### Music

The soundtrack is generated live by a small chiptune sequencer, with no audio files. Each song in
`src/audio/songs.ts` is a short loop: a melody written as note names (`C5 E5:4 r G5`), a chord per bar, a
bass style and drum patterns. The map and the first five holes are club remixes of public-domain Christmas
songs, split into sections so the arrangement can go from intro to build to drop. The notation is
documented at the top of that file. To try a change, edit a song and reload; to check its levels, run
`(await import('/src/audio/music.ts')).measure('hole3', 10)` in the console.

### Tuning

- Putt power, friction and cup behaviour are constants at the top of `src/course/world.ts`.
- `tools/balance-check.js` fires about 1,400 simulated putts per hole through the real physics and reports
  the fewest strokes found, the hole-in-one rate, how often the ball is lost, and the longest roll. Run the
  dev server, open the game, and paste the file into the browser console.

### Dev shortcuts

Only on the dev server: `window.game` is the Excalibur engine, **U** on the map unlocks every hole,
**N** during a hole skips to the next one, and **P** puts the ornament wherever the pointer is (no stroke
counted), for practising one shot.
