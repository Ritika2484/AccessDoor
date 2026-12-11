import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { createAuthRouter, currentUserRoute } from './auth.js';
import { createCommunityRouter } from './community.js';
import { createPlacesRouter } from './places.js';
import { createSubmissionsRouter } from './submissions.js';

export function createApiRouter() {
  const apiRouter = Router();
  apiRouter.get('/health', getHealth);
  apiRouter.get('/me', currentUserRoute);
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/places', createPlacesRouter());
  apiRouter.use(createSubmissionsRouter());
  apiRouter.use(createCommunityRouter());

  return apiRouter;
}
