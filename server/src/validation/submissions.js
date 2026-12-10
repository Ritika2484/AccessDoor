import { z } from 'zod';
import {
  accessibilityFacilities,
  accessibilityStates,
} from '../config/accessibility.js';
import { placeCategories } from '../config/places.js';
import { coordinateFields, placeIdSchema } from './places.js';

const observation = z.enum(accessibilityStates).optional();

export const createSubmissionSchema = z.object({
  query: z.strictObject({}),
  body: z.strictObject({
    name: z.string().trim().min(1).max(150),
    category: z.enum(placeCategories),
    address: z.string().trim().min(1).max(300),
    description: z.string().trim().min(1).max(2000),
    ...coordinateFields,
    accessibility: z.strictObject(
      Object.fromEntries(
        accessibilityFacilities.map((facility) => [facility, observation]),
      ),
    ),
    resubmissionOf: placeIdSchema.optional(),
  }),
});

const positiveInteger = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number);

export const listSubmissionsSchema = z.object({
  query: z.strictObject({
    page: positiveInteger
      .pipe(
        z
          .number()
          .int()
          .max(Math.floor(Number.MAX_SAFE_INTEGER / 50)),
      )
      .default(1),
    limit: positiveInteger.pipe(z.number().int().max(50)).default(20),
  }),
});

const rejectionReason = z
  .string()
  .trim()
  .min(12, 'Provide a rejection reason with at least 12 characters.')
  .max(1000)
  .refine(
    (reason) => new Set(reason.toLowerCase().match(/\p{L}/gu)).size >= 3,
    'Explain why the submission was rejected.',
  );

export const moderateSubmissionSchema = z.object({
  params: z.strictObject({ placeId: placeIdSchema }),
  query: z.strictObject({}),
  body: z.discriminatedUnion('decision', [
    z.strictObject({ decision: z.literal('approve') }),
    z.strictObject({ decision: z.literal('reject'), rejectionReason }),
  ]),
});
