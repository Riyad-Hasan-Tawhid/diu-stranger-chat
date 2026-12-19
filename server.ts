import { createServer } from 'node:http';
import next from 'next';
import { config } from './server/config.js';
import { attachSocketServer } from './socket/index.js';
import { connectDb, closeDb } from './lib/db.js';
import { loadPersistedBlocks } from './services/blockService.js';
import { refreshSettings } from './services/settingsService.js';
import { currentOnline } from './services/statsService.js';
import { log } from './utils/logger.js';

const app = next({ dev: !config.isProd, hostname: config.hostname, port: config.port });
const handle = app.getRequestHandler();

await app.prepare();
await connectDb();
await loadPersistedBlocks();
await refreshSettings();

const httpServer = createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, online: currentOnline() }));
  }
  handle(req, res);
});

const { close: closeSockets } = attachSocketServer(httpServer);

httpServer.listen(config.port, config.hostname, () => {
  log.info('server.listening', { port: config.port, env: config.nodeEnv });
  if (config.ipHashSecretIsEphemeral) {
    log.warn('config.ip_hash_secret_ephemeral', {
      hint: 'Set IP_HASH_SECRET (16+ chars) so persisted blocks remain valid across restarts.',
    });
  }
});

let shuttingDown = false;
async function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info('server.shutdown', { signal });
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  await closeSockets();
  httpServer.close();
  await closeDb();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err: unknown) =>
  log.error('unhandled_rejection', { error: err instanceof Error ? err.message : String(err) })
);
