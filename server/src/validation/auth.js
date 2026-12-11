import { z } from 'zod';
import { preferredFeatureKeys } from '../../../shared/placeCatalog.js';
import { accessibilityFacilities } from '../config/accessibility.js';
import { bcryptPasswordByteLimit } from '../config/auth.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const registrationSchema = z.object({
  body: z.strictObject({
    name: z.string().trim().min(1).max(100),
    email,
    password: z
      .string()
      .refine(
        (password) => [...password].length >= 12,
        'Password must contain at least 12 characters.',
      )
      .refine(
        (password) =>
          Buffer.byteLength(password, 'utf8') <= bcryptPasswordByteLimit,
        `Password must be at most ${bcryptPasswordByteLimit} UTF-8 bytes.`,
      ),
  }),
});

export const loginSchema = z.object({
  body: z.strictObject({ email, password: z.string().min(1) }),
});

export const preferencesSchema = z.object({
  body: z.strictObject({
    accessibilityPreferences: z
      .array(z.enum(accessibilityFacilities))
      .max(accessibilityFacilities.length)
      .refine(
        (values) => new Set(values).size === values.length,
        'Preferences must be unique.',
      ),
  }),
});

export const preferredFeaturesSchema = z.object({
  query: z.strictObject({}),
  body: z.strictObject({
    preferredFeatures: z
      .array(z.enum(preferredFeatureKeys))
      .transform((features) => [...new Set(features)]),
  }),
});
