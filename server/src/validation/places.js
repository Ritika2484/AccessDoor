import { z } from 'zod';
import { accessibilityFacilities } from '../config/accessibility.js';
import { placeCategories } from '../config/places.js';
import { offsetPageSchema } from './pagination.js';

export const coordinateFields = {
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};

export const placeIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'Invalid place ID.');

const requiredFeaturesSchema = z
  .array(z.enum(accessibilityFacilities))
  .max(accessibilityFacilities.length)
  .transform((features) => [...new Set(features)]);
const matchMode = z.enum(['all', 'any']).default('all');
const queryText = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/[\p{L}\p{N}]/u);

export const nearbyPlacesSchema = z.object({
  query: z.strictObject({}),
  body: z.strictObject({
    ...coordinateFields,
    radiusMeters: z.number().min(500).max(20_000).default(5000),
    category: z.enum(placeCategories).optional(),
    requiredFeatures: requiredFeaturesSchema,
    matchMode,
    limit: z.number().int().min(1).max(50).default(25),
  }),
});

export const venueSearchSchema = z.object({
  query: offsetPageSchema
    .extend({
      q: queryText.optional(),
      category: z.enum(placeCategories).optional(),
      requiredFeatures: z.preprocess(
        (value) => (typeof value === 'string' ? value.split(',') : value),
        requiredFeaturesSchema.default([]),
      ),
      matchMode,
    })
    .refine(({ q, category }) => q || category, 'Enter a venue or category.'),
});

export const locationSearchSchema = z.object({
  query: z.strictObject({}),
  body: z.strictObject({ q: queryText }),
});

export const placeDetailsSchema = z.object({
  params: z.strictObject({ placeId: placeIdSchema }),
  query: z.strictObject({}),
});
