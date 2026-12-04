import { neon } from '@neondatabase/serverless';
import { scoreHandlers } from './_scores.js';

/**
 * The leaderboard endpoint on Vercel: /api/scores. It needs DATABASE_URL, which Vercel's Neon
 * integration sets. The table is created on first use.
 */

declare const process: { env: Record<string, string | undefined> };

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
const sql = url ? neon(url) : null;

const handlers = scoreHandlers(async (text, params) => {
  if (!sql) throw new Error('DATABASE_URL is not set');
  return (await sql.query(text, params)) as Record<string, unknown>[];
});

export function GET(request: Request) {
  return handlers.GET(request);
}

export function POST(request: Request) {
  return handlers.POST(request);
}

export function OPTIONS() {
  return handlers.OPTIONS();
}
