import { z } from 'zod';
import { reviewCommentMaxLength } from '../../../shared/reviewPolicy.js';
import { offsetPageSchema } from './pagination.js';
import { placeDetailsSchema } from './places.js';

export const listReviewsSchema = placeDetailsSchema.extend({
  query: offsetPageSchema,
});

export const writeReviewSchema = placeDetailsSchema.extend({
  body: z.strictObject({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(reviewCommentMaxLength).default(''),
  }),
});

export const listFavouritesSchema = z.object({ query: offsetPageSchema });
