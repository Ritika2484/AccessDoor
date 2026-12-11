import { Router } from 'express';
import {
  authenticate,
  authenticateOptionally,
} from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  deleteReview,
  getFavourite,
  getOwnReview,
  listFavourites,
  listReviews,
  setFavourite,
  writeReview,
} from '../services/placeCommunity.js';
import {
  listFavouritesSchema,
  listReviewsSchema,
  writeReviewSchema,
} from '../validation/community.js';
import { placeDetailsSchema } from '../validation/places.js';

function privateResponse(_request, response, next) {
  response.locals.sensitiveRequest = true;
  response.set('Cache-Control', 'no-store');
  next();
}

export function createCommunityRouter() {
  const router = Router();
  router.get(
    '/places/:placeId/reviews',
    privateResponse,
    authenticateOptionally,
    validateRequest(listReviewsSchema),
    async (_request, response) => {
      const { validated, user } = response.locals;
      response.json(
        await listReviews(validated.params.placeId, user?._id, validated.query),
      );
    },
  );
  router
    .route('/places/:placeId/reviews/me')
    .get(
      privateResponse,
      authenticate,
      validateRequest(placeDetailsSchema),
      async (_request, response) => {
        const { validated, user } = response.locals;
        response.json(await getOwnReview(validated.params.placeId, user._id));
      },
    )
    .put(
      privateResponse,
      authenticate,
      validateRequest(writeReviewSchema),
      async (_request, response) => {
        const { validated, user } = response.locals;
        response.json(
          await writeReview(validated.params.placeId, user, validated.body),
        );
      },
    )
    .delete(
      privateResponse,
      authenticate,
      validateRequest(placeDetailsSchema),
      async (_request, response) => {
        const { validated, user } = response.locals;
        await deleteReview(validated.params.placeId, user._id);
        response.status(204).end();
      },
    );

  router.use('/me/favourites', privateResponse, authenticate);
  router.get(
    '/me/favourites',
    validateRequest(listFavouritesSchema),
    async (_request, response) => {
      const { validated, user } = response.locals;
      response.json(await listFavourites(user._id, validated.query));
    },
  );
  router
    .route('/me/favourites/:placeId')
    .all(validateRequest(placeDetailsSchema))
    .get(async (_request, response) => {
      const { validated, user } = response.locals;
      response.json(await getFavourite(validated.params.placeId, user._id));
    })
    .put(async (_request, response) => {
      const { validated, user } = response.locals;
      response.json(
        await setFavourite(validated.params.placeId, user._id, true),
      );
    })
    .delete(async (_request, response) => {
      const { validated, user } = response.locals;
      response.json(
        await setFavourite(validated.params.placeId, user._id, false),
      );
    });
  return router;
}
