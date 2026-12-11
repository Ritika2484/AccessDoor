import { Router } from 'express';
import { getHealth, getReadiness } from '../controllers/healthController.js';
import {
  createAuthRouter,
  currentUserRoute,
  preferredFeaturesRoute,
} from './auth.js';
import { createCommunityRouter } from './community.js';
import { createPlacesRouter } from './places.js';
import { createSubmissionsRouter } from './submissions.js';

export function createApiRouter(discoveryConfig) {
  const apiRouter = Router();
  apiRouter.get('/health', getHealth);
  apiRouter.get('/ready', getReadiness);
  apiRouter.get('/me', currentUserRoute);
  apiRouter.put('/me/preferences', preferredFeaturesRoute);
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/places', createPlacesRouter(discoveryConfig));
  apiRouter.use(createSubmissionsRouter());
  apiRouter.use(createCommunityRouter());

  return apiRouter;
}
