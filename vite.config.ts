import { mkdirSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { type Plugin, defineConfig } from 'vite';

const DEV_DB = './node_modules/.cache/scores-dev';

/**
 * In dev, serve the leaderboard API (api/scores.ts on Vercel) from Vite itself, backed by PGlite:
 * a real Postgres running in-process, kept in node_modules/.cache so it survives restarts.
 */
function devScores(): Plugin {
  return {
    name: 'dev-scores',
    apply: 'serve',
    configureServer(server) {
      let db: Promise<{ query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }> | null = null;
      server.middlewares.use('/api/scores', async (req, res) => {
        try {
          db ??= import('@electric-sql/pglite').then(async ({ PGlite }) => {
            mkdirSync(DEV_DB, { recursive: true });
            const pg = new PGlite(DEV_DB);
            await pg.waitReady;
            return pg;
          });
          db.catch(() => (db = null));
          const pg = await db;
          const { scoreHandlers } = (await server.ssrLoadModule('/api/_scores.ts')) as typeof import('./api/_scores');
          const handlers = scoreHandlers(async (text, params) => (await pg.query(text, params)).rows as Record<string, unknown>[]);
          const method = req.method ?? 'GET';
          const request = new Request(`http://localhost${req.originalUrl ?? req.url}`, {
            method,
            headers: { 'content-type': String(req.headers['content-type'] ?? '') },
            body: method === 'POST' ? await readBody(req) : undefined,
          });
          const response =
            method === 'GET' ? await handlers.GET(request) : method === 'POST' ? await handlers.POST(request) : method === 'OPTIONS' ? handlers.OPTIONS() : new Response(null, { status: 405 });
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (e) {
          server.config.logger.error(`dev-scores: ${String(e)}`);
          res.statusCode = 500;
          res.end();
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

export default defineConfig({
  base: './', // relative paths so the build works on itch.io or any subfolder
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 1500 }, // Excalibur alone is ~550 kB
  plugins: [devScores()],
});
