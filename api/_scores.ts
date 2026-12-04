import { type BoardEntry, type BoardId, type Boards, TOP_COUNT, checkSubmission, isPlayerId } from '../shared/leaderboard.js';

/**
 * The score API: GET both boards, or POST your scorecard and get the boards back. The database
 * is passed in, so the same code runs on Vercel (Neon) and in the Vite dev server (PGlite).
 *
 * (Files in api/ starting with an underscore aren't deployed as endpoints of their own.)
 */

/** Runs one SQL statement with $1-style parameters and returns its rows. */
export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

const SCHEMA = `
  create table if not exists scores (
    player uuid not null,
    board text not null check (board in ('clean', 'all')),
    name text not null,
    strokes integer not null,
    retries integer not null,
    holes jsonb not null,
    scored_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (player, board)
  )`;

/**
 * Each device keeps its best entry on each board: a new scorecard only replaces it if it ranks
 * higher (fewer strokes, or as many with fewer retries). So starting over to chase a clean run
 * can't knock a better card off the board. scored_at, the tiebreak between equal scores, is
 * when the entry's score was set.
 */
const POST_BEST = `
  insert into scores (player, board, name, strokes, retries, holes)
  values ($1::uuid, $2, $3, $4, $5, $6::jsonb)
  on conflict (player, board) do update set
    strokes = excluded.strokes,
    retries = excluded.retries,
    holes = excluded.holes,
    scored_at = now(),
    updated_at = now()
  where (excluded.strokes, excluded.retries) < (scores.strokes, scores.retries)`;

/** The name is the device's, so a new one shows on all its entries. */
const RENAME = `update scores set name = $2, updated_at = now() where player = $1::uuid and name <> $2`;

/** Both boards: each one's top entries, plus the asking player's own wherever it ranks. */
const BOARDS = `
  with ranked as (
    select board, player, name, strokes, retries,
      (rank() over (partition by board order by strokes, retries))::int as rank,
      (row_number() over (partition by board order by strokes, retries, scored_at))::int as place,
      (count(*) over (partition by board))::int as players
    from scores
  )
  select board, rank, name, strokes, retries, players, coalesce(player = $1::uuid, false) as you
  from ranked
  where place <= $2 or player = $1::uuid
  order by board, place`;

const HEADERS = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
  // The game runs on itch.io (or anywhere), so any page may read and post scores.
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

const MAX_BODY = 4000; // bytes; a real scorecard is a few hundred

export function scoreHandlers(query: Query) {
  let ready: Promise<unknown> | null = null;
  const ensureTable = () => (ready ??= query(SCHEMA).catch((e) => ((ready = null), Promise.reject(e))));

  async function boards(player: string | null): Promise<Boards> {
    await ensureTable();
    const rows = await query(BOARDS, [player, TOP_COUNT]);
    const result: Boards = { clean: { top: [], you: null, players: 0 }, all: { top: [], you: null, players: 0 } };
    for (const r of rows) {
      const board = result[r.board as BoardId];
      if (!board) continue;
      const entry: BoardEntry = { rank: Number(r.rank), name: String(r.name), strokes: Number(r.strokes), retries: Number(r.retries), you: r.you === true };
      board.players = Number(r.players);
      // The query also returns your own row when you're below the top, so set it aside.
      if (board.top.length < TOP_COUNT) board.top.push(entry);
      if (entry.you) board.you = entry;
    }
    return result;
  }

  /** Database trouble shouldn't leak details to the page. */
  async function guarded(work: () => Promise<Response>): Promise<Response> {
    try {
      return await work();
    } catch (e) {
      console.error('scores:', e);
      return json({ error: 'the leaderboard is unavailable' }, 503);
    }
  }

  return {
    GET(request: Request): Promise<Response> {
      const player = new URL(request.url).searchParams.get('player');
      return guarded(async () => json(await boards(isPlayerId(player) ? player.toLowerCase() : null)));
    },

    POST(request: Request): Promise<Response> {
      return guarded(async () => {
        const text = await request.text();
        if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return json({ error: 'expected JSON' }, 400);
        }
        const sub = checkSubmission(body);
        if (typeof sub === 'string') return json({ error: sub }, 400);
        const strokes = sub.holes.reduce((s, h) => s + h.strokes, 0);
        const retries = sub.holes.reduce((s, h) => s + h.retries, 0);
        await ensureTable();
        const entry = [sub.name, strokes, retries, JSON.stringify(sub.holes)];
        await query(POST_BEST, [sub.player, 'all', ...entry]);
        if (retries === 0) await query(POST_BEST, [sub.player, 'clean', ...entry]);
        await query(RENAME, [sub.player, sub.name]);
        return json(await boards(sub.player));
      });
    },

    OPTIONS(): Response {
      return new Response(null, { status: 204, headers: HEADERS });
    },
  };
}
