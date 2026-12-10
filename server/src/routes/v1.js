import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { createAuthRouter } from './auth.js';

export function createApiRouter() {
  const apiRouter = Router();
  apiRouter.get('/health', getHealth);
  apiRouter.use('/auth', createAuthRouter());

  return apiRouter;
}
