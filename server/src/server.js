import { once } from 'node:events';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import app from './app.js';
import { readEnvironment } from './config/env.js';
import { initializeModels } from './models/index.js';
import { connectDatabase, disconnectDatabase } from './services/database.js';

async function start() {
  const { HOST, PORT, MONGODB_URI } = readEnvironment();

  if (MONGODB_URI) {
    await connectDatabase(MONGODB_URI);
    await initializeModels();
    console.info('Connected to MongoDB. AccessAble indexes are ready.');
  } else {
    console.info(
      'MongoDB is unconfigured. Starting the AccessAble API with liveness checks.',
    );
  }

  const server = createServer(app);
  server.listen(PORT, HOST);
  await once(server, 'listening');
  console.info(`AccessAble API listening at http://${HOST}:${PORT}`);

  async function shutdown() {
    process.off('SIGINT', shutdown);
    process.off('SIGTERM', shutdown);

    try {
      await promisify(server.close).call(server);
    } finally {
      await disconnectDatabase();
    }
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

try {
  await start();
} catch (error) {
  console.error('AccessAble API failed to start.', error.message);
  await disconnectDatabase();
  process.exitCode = 1;
}
