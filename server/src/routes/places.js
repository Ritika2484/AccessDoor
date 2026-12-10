import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getNearbyPlaces,
  getPlaceDetails,
} from '../controllers/placesController.js';
import { createSubmission } from '../controllers/submissionsController.js';
import { HttpError } from '../errors/HttpError.js';
import {
  authenticate,
  authenticateOptionally,
} from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  nearbyPlacesSchema,
  placeDetailsSchema,
} from '../validation/places.js';
import { createSubmissionSchema } from '../validation/submissions.js';

export function createPlacesRouter() {
  const router = Router();
  const anonymousLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (_request, response) => Boolean(response.locals.user),
    handler(_request, _response, next) {
      next(new HttpError(429, 'Too many nearby searches. Try again later.'));
    },
  });

  router.post(
    '/nearby',
    (_request, response, next) => {
      response.locals.sensitiveRequest = true;
      response.set('Cache-Control', 'no-store');
      next();
    },
    authenticateOptionally,
    anonymousLimiter,
    validateRequest(nearbyPlacesSchema),
    getNearbyPlaces,
  );
  router.post(
    '/',
    authenticate,
    validateRequest(createSubmissionSchema),
    createSubmission,
  );
  router.get('/:placeId', validateRequest(placeDetailsSchema), getPlaceDetails);

  return router;
}
