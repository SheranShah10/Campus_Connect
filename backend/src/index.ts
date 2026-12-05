import http from 'http';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { initSocketServer } from './socket/index.js';
import { ensureSeedData } from './seed/seed.js';

async function bootstrap() {
  await connectDB();
  await ensureSeedData(false);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[CampusConnect API] Listening on http://localhost:${env.port}`);
    console.log(`[CampusConnect API] OpenAPI Docs at http://localhost:${env.port}/api/docs`);
  });
}

if (!process.env.VERCEL) {
  bootstrap().catch((err) => {
    console.error('[CampusConnect API] Fatal startup error:', err);
    process.exit(1);
  });
}

export default createApp();
