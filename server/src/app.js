import express from 'express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createApiRouter } from './routes/v1.js';

export function createApp({ jwtSecret, trustProxy } = {}) {
  const app = express();
  app.locals.jwtSecret = jwtSecret;

  if (trustProxy) app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(express.json());
  app.use('/api/v1', createApiRouter());
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
