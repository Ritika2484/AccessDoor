import { z } from 'zod';
import { accessibilityFacilities } from '../config/accessibility.js';
import { placeCategories } from '../config/places.js';

export const coordinateFields = {
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};

export const placeIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'Invalid place ID.');

export const nearbyPlacesSchema = z.object({
  query: z.strictObject({}),
  body: z.strictObject({
    ...coordinateFields,
    radiusMeters: z.number().min(500).max(20_000).default(5000),
    category: z.enum(placeCategories).optional(),
    requiredFeatures: z
      .array(z.enum(accessibilityFacilities))
      .max(accessibilityFacilities.length)
      .transform((features) => [...new Set(features)]),
    limit: z.number().int().min(1).max(50).default(25),
  }),
});

export const placeDetailsSchema = z.object({
  params: z.strictObject({ placeId: placeIdSchema }),
  query: z.strictObject({}),
});
