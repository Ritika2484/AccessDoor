import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';

const apiRouter = Router();

apiRouter.get('/health', getHealth);

export default apiRouter;
