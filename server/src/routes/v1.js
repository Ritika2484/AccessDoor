import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { createAuthRouter } from './auth.js';
import { createPlacesRouter } from './places.js';
import { createSubmissionsRouter } from './submissions.js';

export function createApiRouter() {
  const apiRouter = Router();
  apiRouter.get('/health', getHealth);
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/places', createPlacesRouter());
  apiRouter.use(createSubmissionsRouter());

  return apiRouter;
}
