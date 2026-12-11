import mongoose from 'mongoose';
import { accessibilityFacilities } from '../config/accessibility.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
      match: [
        /^(?:\$2[ab]\$\d{2}\$[./A-Za-z0-9]{53}$|\$argon2id\$)/,
        'Invalid password hash.',
      ],
    },
    role: {
      type: String,
      required: true,
      enum: ['user', 'admin'],
      default: 'user',
    },
    accessibilityPreferences: {
      type: [{ type: String, enum: accessibilityFacilities, required: true }],
      alias: 'preferredFeatures',
      castNonArrays: false,
      required: true,
      default: [],
      validate: {
        validator: (preferences) =>
          new Set(preferences).size === preferences.length,
        message: 'Accessibility preferences must be unique.',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, result) {
        delete result.passwordHash;
      },
    },
  },
);

userSchema.index({ email: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);
