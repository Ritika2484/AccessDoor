import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getNearbyPlaces,
  getPlaceCompatibility,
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

function privateResponse(_request, response, next) {
  response.locals.sensitiveRequest = true;
  response.set('Cache-Control', 'no-store');
  next();
}

export function createPlacesRouter() {
  const router = Router();
  const limiterOptions = {
    windowMs: 60_000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_request, _response, next) {
      next(new HttpError(429, 'Too many nearby searches. Try again later.'));
    },
  };
  const anonymousLimiter = rateLimit({
    ...limiterOptions,
    limit: 30,
    skip: (_request, response) => Boolean(response.locals.user),
  });
  const accountLimiter = rateLimit({
    ...limiterOptions,
    limit: 90,
    skip: (_request, response) => !response.locals.user,
    keyGenerator: (_request, response) => String(response.locals.user._id),
  });

  router.post(
    '/nearby',
    privateResponse,
    authenticateOptionally,
    anonymousLimiter,
    accountLimiter,
    validateRequest(nearbyPlacesSchema),
    getNearbyPlaces,
  );
  router.post(
    '/',
    authenticate,
    validateRequest(createSubmissionSchema),
    createSubmission,
  );
  router.get(
    '/:placeId/compatibility',
    privateResponse,
    authenticate,
    validateRequest(placeDetailsSchema),
    getPlaceCompatibility,
  );
  router.get('/:placeId', validateRequest(placeDetailsSchema), getPlaceDetails);

  return router;
}
