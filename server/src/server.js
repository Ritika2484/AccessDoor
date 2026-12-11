import { once } from 'node:events';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createApp } from './app.js';
import { readEnvironment } from './config/env.js';
import { initializeModels } from './models/index.js';
import { connectDatabase, disconnectDatabase } from './services/database.js';

async function start() {
  const {
    NODE_ENV,
    HOST,
    PORT,
    MONGODB_URI,
    JWT_SECRET,
    TRUST_PROXY,
    NOMINATIM_SEARCH_URL,
    PHOTON_SEARCH_URL,
    OVERPASS_URL,
    OVERPASS_MAX_RADIUS_METERS,
    DISCOVERY_USER_AGENT,
  } = readEnvironment();
  const frontendDirectory =
    NODE_ENV === 'production'
      ? fileURLToPath(new URL('../../client/dist', import.meta.url))
      : undefined;

  if (frontendDirectory) {
    const index = await stat(join(frontendDirectory, 'index.html')).catch(
      () => null,
    );
    if (!index?.isFile()) {
      throw new Error(
        'Build the frontend with npm run build before starting in production.',
      );
    }
  }

  if (MONGODB_URI) {
    await connectDatabase(MONGODB_URI).catch(() => {
      throw new Error(
        'MongoDB connection failed. Check the database credentials and network access.',
      );
    });
    await initializeModels().catch(() => {
      throw new Error(
        'MongoDB index initialization failed. Check database permissions and existing data.',
      );
    });
    console.info('Connected to MongoDB. AccessAble indexes are ready.');
  } else {
    console.info(
      'MongoDB is unconfigured. Starting the AccessAble API with liveness checks.',
    );
  }

  const app = createApp({
    jwtSecret: MONGODB_URI ? JWT_SECRET : undefined,
    trustProxy: TRUST_PROXY,
    frontendDirectory,
    discoveryConfig: {
      nominatimUrl: NOMINATIM_SEARCH_URL,
      photonUrl: PHOTON_SEARCH_URL,
      overpassUrl: OVERPASS_URL,
      overpassMaxRadiusMeters: OVERPASS_MAX_RADIUS_METERS,
      userAgent: DISCOVERY_USER_AGENT,
    },
  });
  const server = createServer(app);
  server.listen(PORT, HOST);
  await once(server, 'listening');
  console.info(`AccessAble listening at http://${HOST}:${PORT}`);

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
