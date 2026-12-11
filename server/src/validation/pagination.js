import { z } from 'zod';

const positiveInteger = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number);

export const pageSizeSchema = positiveInteger
  .pipe(z.number().int().max(50))
  .default(20);

export const offsetPageSchema = z.strictObject({
  page: positiveInteger.pipe(z.number().int().max(10_000)).default(1),
  limit: pageSizeSchema,
});
