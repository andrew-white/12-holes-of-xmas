import { BOARD_IDS, type BoardEntry, type BoardId, type Boards, type NameOwner, TOP_COUNT, checkSubmission, cleanName, isPlayerId } from '../shared/leaderboard.js';

/**
 * The score API: GET the boards (or check a name), or POST your scorecard and get the boards back. The database
 * is passed in, so the same code runs on Vercel (Neon) and in the Vite dev server (PGlite).
 *
 * (Files in api/ starting with an underscore aren't deployed as endpoints of their own.)
 */

/** Runs one SQL statement with $1-style parameters and returns its rows. */
export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/**
 * The table, created on first use, then brought up to date: time_ms came with the Fastest board,
 * and the board check that only allowed the first two boards goes (the API picks the board).
 * Every statement is safe to run again.
 */
const SCHEMA = [
  `create table if not exists scores (
    player uuid not null,
    board text not null,
    name text not null,
    strokes integer not null,
    retries integer not null,
    holes jsonb not null,
    scored_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (player, board)
  )`,
  `alter table scores add column if not exists time_ms integer`,
  `alter table scores drop constraint if exists scores_board_check`,
];

/**
 * Each device keeps its best entry on each board: a new scorecard only replaces it if it ranks
 * higher (fewer strokes, or as many with fewer retries; or on Fastest, a quicker time). So
 * starting over to chase a clean run can't knock a better card off the board. scored_at, the
 * tiebreak between equal scores, is when the entry's score was set.
 */
const postBest = (better: string) => `
  insert into scores (player, board, name, strokes, retries, holes, time_ms)
  values ($1::uuid, $2, $3, $4, $5, $6::jsonb, $7)
  on conflict (player, board) do update set
    strokes = excluded.strokes,
    retries = excluded.retries,
    holes = excluded.holes,
    time_ms = excluded.time_ms,
    scored_at = now(),
    updated_at = now()
  where ${better}`;
const POST_BEST = postBest('(excluded.strokes, excluded.retries) < (scores.strokes, scores.retries)');
const POST_FASTEST = postBest('excluded.time_ms < scores.time_ms');

/** The name is the device's, so a new one shows on all its entries. */
const RENAME = `update scores set name = $2, updated_at = now() where player = $1::uuid and name <> $2`;

/**
 * Every board: each one's top entries, plus the asking player's own wherever it ranks. Fastest
 * ranks by time first; on the others `fast` is null throughout, so they rank by strokes.
 *
 * A name appears once per board. Entries are kept per device, but the same person on a second
 * browser (or a different window on itch) is a new device, so the board shows each name's best
 * entry from any of them. "You" is anyone with the asking device's name.
 */
const BOARDS = `
  with entries as (
    select *, case when board = 'fast' then time_ms end as fast from scores
  ),
  best as (
    select distinct on (board, name) board, name, strokes, retries, fast, scored_at
    from entries
    order by board, name, fast, strokes, retries, scored_at
  ),
  mine as (
    select distinct name from scores where player = $1::uuid
  ),
  ranked as (
    select board, name, strokes, retries, fast,
      (rank() over (partition by board order by fast, strokes, retries))::int as rank,
      (row_number() over (partition by board order by fast, strokes, retries, scored_at))::int as place,
      (count(*) over (partition by board))::int as players,
      name in (select name from mine) as you
    from best
  )
  select board, rank, name, strokes, retries, fast as time, players, you
  from ranked
  where place <= $2 or you
  order by board, place`;

/** Whether a name is on the board, and whether the asking device has posted under it. */
const NAME_OWNER = `
  select count(*)::int as entries, coalesce(bool_or(player = $1::uuid), false) as mine
  from scores where name = $2`;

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
  const migrate = async () => {
    for (const statement of SCHEMA) await query(statement);
  };
  const ensureTable = () => (ready ??= migrate().catch((e) => ((ready = null), Promise.reject(e))));

  async function boards(player: string | null): Promise<Boards> {
    await ensureTable();
    const rows = await query(BOARDS, [player, TOP_COUNT]);
    const result = Object.fromEntries(BOARD_IDS.map((id) => [id, { top: [], you: null, players: 0 }])) as unknown as Boards;
    for (const r of rows) {
      const board = result[r.board as BoardId];
      if (!board) continue;
      const entry: BoardEntry = {
        rank: Number(r.rank),
        name: String(r.name),
        strokes: Number(r.strokes),
        retries: Number(r.retries),
        time: r.time === null || r.time === undefined ? null : Number(r.time),
        you: r.you === true,
      };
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
    /** The boards, or with ?check=NAME, who that name belongs to: { name, owner }. */
    GET(request: Request): Promise<Response> {
      const params = new URL(request.url).searchParams;
      const raw = params.get('player');
      const player = isPlayerId(raw) ? raw.toLowerCase() : null;
      const check = params.get('check');
      if (check !== null) {
        return guarded(async () => {
          const name = cleanName(check);
          let owner: NameOwner = 'none';
          if (name) {
            await ensureTable();
            const [row] = await query(NAME_OWNER, [player, name]);
            owner = row?.mine === true ? 'you' : Number(row?.entries) > 0 ? 'other' : 'none';
          }
          return json({ name, owner });
        });
      }
      return guarded(async () => json(await boards(player)));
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
        const time = sub.holes.every((h) => h.time !== undefined) ? sub.holes.reduce((s, h) => s + (h.time ?? 0), 0) : null;
        await ensureTable();
        const entry = [sub.name, strokes, retries, JSON.stringify(sub.holes), time];
        await query(POST_BEST, [sub.player, 'all', ...entry]);
        if (retries === 0) await query(POST_BEST, [sub.player, 'clean', ...entry]);
        if (time !== null) await query(POST_FASTEST, [sub.player, 'fast', ...entry]);
        await query(RENAME, [sub.player, sub.name]);
        return json(await boards(sub.player));
      });
    },

    OPTIONS(): Response {
      return new Response(null, { status: 204, headers: HEADERS });
    },
  };
}
