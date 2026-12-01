// Hole balance checker. Run `npm run dev`, open the game, then paste this into the browser console.
// For every hole it fires 1,440 putts from the tee (180 angles x 8 powers) through the real physics and reports:
//   best   = fewest strokes a beam search found (should be <= par)
//   HIO    = share of random putts that are holes-in-one (aim for under ~2%)
//   lost   = share that fall into space / the black hole
//   longest roll = how long the slowest-settling putt took (keep it short)
// The search guides itself by straight-line distance to the cup, so it can miss routes that wind away first.
const W = await import('/src/course/world.ts');
const { HOLES } = await import('/src/holes/index.ts');
const V = W.v([0, 0]).constructor;
function sim(hole, start, vel, t0) {
  const w = new W.CourseWorld(hole); w.time = t0; w.advance(0); w.startRoll();
  const ball = { pos: start.clone(), vel, radius: W.BALL_RADIUS };
  for (let i = 0; i < 60 * 14; i++) {
    w.advance(1 / 60);
    for (const e of w.step(ball, 1 / 60)) {
      if (e.type === 'sink') return { r: 'sink' };
      if (e.type === 'lost' || e.type === 'glitch') return { r: 'lost' };
      if (e.type === 'stopped') return { r: 'stop', pos: ball.pos, t: w.time };
    }
  }
  return { r: 'timeout', pos: ball.pos, t: w.time };
}
function solve(hole, maxDepth) {
  const cup = W.v(hole.cup);
  let frontier = [{ pos: W.v(hole.tee), t: 0 }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = new Map();
    for (const node of frontier) for (let a = 0; a < 40; a++) for (const p of [0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
      const ang = (a / 40) * Math.PI * 2, sp = W.puttSpeed(p);
      const s = sim(hole, node.pos, new V(Math.cos(ang) * sp, Math.sin(ang) * sp), node.t + 1);
      if (s.r === 'sink') return depth;
      if (s.r === 'lost') continue;
      const key = Math.round(s.pos.x / 50) + ',' + Math.round(s.pos.y / 50);
      const d = s.pos.distance(cup);
      if (!next.has(key) || next.get(key).d > d) next.set(key, { pos: s.pos, t: s.t, d });
    }
    frontier = [...next.values()].sort((x, y) => x.d - y.d).slice(0, 14);
  }
  return null;
}
const out = [];
for (const h of HOLES) {
  let sink = 0, lost = 0, n = 0, maxT = 0;
  for (let a = 0; a < 180; a++) for (const p of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
    const ang = (a / 180) * Math.PI * 2, sp = W.puttSpeed(p);
    const s = sim(h, W.v(h.tee), new V(Math.cos(ang) * sp, Math.sin(ang) * sp), 1); n++;
    if (s.r === 'sink') sink++; if (s.r === 'lost') lost++;
    if (s.r === 'stop') maxT = Math.max(maxT, s.t - 1);
  }
  out.push(`${h.id} ${h.name.padEnd(22)} par ${h.par} | best ${solve(h, h.par + 1) ?? 'none found'} | HIO ${(100 * sink / n).toFixed(1)}% | lost ${(100 * lost / n).toFixed(0)}% | longest roll ${maxT.toFixed(1)}s`);
}
console.log(out.join('\n'));
