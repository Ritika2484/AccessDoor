import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import {
  getCurrentUser,
  login,
  register,
  updatePreferredFeatures,
  updatePreferences,
} from '../controllers/authController.js';
import { HttpError } from '../errors/HttpError.js';
import { authenticate, authorizeRoles } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  loginSchema,
  preferredFeaturesSchema,
  preferencesSchema,
  registrationSchema,
} from '../validation/auth.js';

const profileAccess = [authenticate, authorizeRoles('user', 'admin')];

function requireAuthConfiguration(request, response, next) {
  response.locals.sensitiveRequest = true;
  response.set('Cache-Control', 'no-store');
  if (!request.app.locals.jwtSecret)
    throw new HttpError(503, 'Authentication is unavailable.');
  next();
}

export const currentUserRoute = [
  requireAuthConfiguration,
  profileAccess,
  getCurrentUser,
];

export const preferredFeaturesRoute = [
  requireAuthConfiguration,
  profileAccess,
  validateRequest(preferredFeaturesSchema),
  updatePreferredFeatures,
];

export function createAuthRouter() {
  const router = Router();
  const credentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_request, _response, next) {
      next(
        new HttpError(
          429,
          'Too many authentication attempts. Try again later.',
        ),
      );
    },
  });
  router.use(requireAuthConfiguration);

  router.post(
    '/register',
    credentialLimiter,
    validateRequest(registrationSchema),
    register,
  );
  router.post('/login', credentialLimiter, validateRequest(loginSchema), login);
  router.get('/me', profileAccess, getCurrentUser);
  router.patch(
    '/me/preferences',
    profileAccess,
    validateRequest(preferencesSchema),
    updatePreferences,
  );

  return router;
}
