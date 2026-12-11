import { Router } from 'express';
import {
  decideSubmission,
  getOwnSubmissions,
  getPendingSubmissions,
} from '../controllers/submissionsController.js';
import { authenticate, authorizeRoles } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  listPendingSubmissionsSchema,
  listSubmissionsSchema,
  moderateSubmissionSchema,
} from '../validation/submissions.js';

export function createSubmissionsRouter() {
  const router = Router();
  const adminAccess = [authenticate, authorizeRoles('admin')];

  router.get(
    '/me/submissions',
    authenticate,
    validateRequest(listSubmissionsSchema),
    getOwnSubmissions,
  );
  router.get(
    '/admin/submissions',
    adminAccess,
    validateRequest(listPendingSubmissionsSchema),
    getPendingSubmissions,
  );
  router.patch(
    '/admin/submissions/:placeId',
    adminAccess,
    validateRequest(moderateSubmissionSchema),
    decideSubmission,
  );

  return router;
}
