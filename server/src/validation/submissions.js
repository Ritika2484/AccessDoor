import { z } from 'zod';
import {
  accessibilityFacilities,
  accessibilityStates,
} from '../config/accessibility.js';
import { placeCategories } from '../config/places.js';
import { coordinateFields, placeIdSchema } from './places.js';
import { offsetPageSchema, pageSizeSchema } from './pagination.js';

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

export const listSubmissionsSchema = z.object({
  query: offsetPageSchema,
});

const cursorSchema = z
  .string()
  .regex(/^\d{1,15}\.[a-f0-9]{24}$/i, 'Invalid moderation cursor.')
  .transform((cursor) => {
    const [milliseconds, id] = cursor.split('.');
    return { createdAt: new Date(Number(milliseconds)), id };
  });

export const listPendingSubmissionsSchema = z.object({
  query: z.union([
    z.strictObject({
      cursor: z.union([z.literal('start').transform(() => null), cursorSchema]),
      limit: pageSizeSchema,
    }),
    offsetPageSchema,
  ]),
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
