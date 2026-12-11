import { z } from 'zod';

const providerUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.literal('')])
  .transform((value) => value || undefined)
  .optional();

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .union([z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/), z.literal('')])
      .transform((value) => value || undefined)
      .optional(),
    JWT_SECRET: z
      .union([
        z.string().refine((secret) => secret.trim().length >= 32),
        z.literal(''),
      ])
      .transform((value) => value || undefined)
      .optional(),
    NOMINATIM_SEARCH_URL: providerUrl,
    PHOTON_SEARCH_URL: providerUrl,
    OVERPASS_URL: providerUrl,
    OVERPASS_MAX_RADIUS_METERS: z.coerce
      .number()
      .int()
      .min(500)
      .max(5000)
      .default(5000),
    DISCOVERY_USER_AGENT: z
      .string()
      .trim()
      .max(200)
      .regex(/^[\x20-\x7e]*$/)
      .optional(),
    TRUST_PROXY: z
      .string()
      .trim()
      .optional()
      .transform((value) => {
        if (/^\d+$/.test(value ?? '')) return Number(value);
        return value || undefined;
      })
      .pipe(z.union([z.number().int().nonnegative(), z.string()]).optional()),
  })
  .refine(
    (env) => env.NODE_ENV !== 'production' || env.MONGODB_URI !== undefined,
    {
      path: ['MONGODB_URI'],
      message: 'Provide a MongoDB connection string in production.',
    },
  )
  .refine(
    (env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== undefined,
    {
      path: ['JWT_SECRET'],
      message: 'Provide a JWT secret in production.',
    },
  );

export function readEnvironment() {
  const result = environmentSchema.safeParse(process.env);

  if (!result.success) {
    const issues = result.error.issues.map(
      ({ path, message }) => `${path.join('.')}: ${message}`,
    );
    throw new Error(`Invalid environment configuration\n${issues.join('\n')}`);
  }

  return result.data;
}
