import { dirname, extname, join } from 'node:path';
import express from 'express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { productionHeaders } from './middleware/productionHeaders.js';
import { createApiRouter } from './routes/v1.js';

export function createApp({
  jwtSecret,
  trustProxy,
  frontendDirectory,
  discoveryConfig,
} = {}) {
  const app = express();
  app.locals.jwtSecret = jwtSecret;

  if (trustProxy) app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');

  if (frontendDirectory) {
    app.set('env', 'production');
    app.use(productionHeaders);
  }

  app.use('/api/v1', express.json(), createApiRouter(discoveryConfig));
  app.use('/api', notFound);

  if (frontendDirectory) {
    const assetsDirectory = join(frontendDirectory, 'assets');
    app.use(
      express.static(frontendDirectory, {
        index: false,
        redirect: false,
        setHeaders(response, filePath) {
          const cacheControl =
            dirname(filePath) === assetsDirectory
              ? 'public, max-age=31536000, immutable'
              : 'no-cache';
          response.setHeader('Cache-Control', cacheControl);
        },
      }),
    );
    app.use(['/assets', '/images'], notFound);
    app.get('/{*page}', (request, response, next) => {
      if (extname(request.path) || !request.accepts('html')) return next();
      response.set('Cache-Control', 'no-cache');
      response.sendFile('index.html', { root: frontendDirectory });
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
