import { createServer } from 'node:http';
import { env } from './lib/env.js';
import { createApp } from './app.js';
import { createSocketServer } from './sockets/index.js';
import { prisma } from './lib/prisma.js';

const app = createApp();
const http = createServer(app);
createSocketServer(http);

http.listen(env.PORT, env.DEV_AUTH ? '127.0.0.1' : '0.0.0.0', () => {
  console.log(`API + Socket.IO listening on :${env.PORT} (dev auth ${env.DEV_AUTH ? 'ON' : 'off'})`);
});

const shutdown = async () => {
  http.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
