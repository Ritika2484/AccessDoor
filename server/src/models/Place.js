import mongoose from 'mongoose';
import {
  accessibilityFacilities,
  accessibilityStates,
} from '../config/accessibility.js';
import { placeCategories } from '../config/places.js';

const { Schema } = mongoose;

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: {
      type: [Number],
      required: true,
      default: undefined,
      castNonArrays: false,
      validate: {
        validator(coordinates) {
          const [longitude, latitude] = coordinates;
          return (
            coordinates.length === 2 &&
            Number.isFinite(longitude) &&
            longitude >= -180 &&
            longitude <= 180 &&
            Number.isFinite(latitude) &&
            latitude >= -90 &&
            latitude <= 90
          );
        },
        message:
          'Coordinates must contain a valid longitude followed by latitude.',
      },
    },
  },
  { _id: false },
);

const facilityState = {
  type: String,
  enum: accessibilityStates,
  required: true,
  default: 'unknown',
};

const accessibilitySchema = new Schema(
  Object.fromEntries(
    accessibilityFacilities.map((facility) => [facility, facilityState]),
  ),
  { _id: false },
);

const placeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    category: { type: String, required: true, enum: placeCategories },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 2000 },
    location: { type: pointSchema, required: true },
    accessibility: {
      type: accessibilitySchema,
      required: true,
      default: () => ({}),
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', immutable: true },
    resubmissionOf: {
      type: Schema.Types.ObjectId,
      ref: 'Place',
      immutable: true,
    },
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      required: true,
      default: 'pending',
    },
    rejectionReason: { type: String, trim: true, maxlength: 1000 },
    moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    moderatedAt: { type: Date },
    isDemoData: {
      type: Boolean,
      required: true,
      default: false,
      immutable: true,
    },
    demoKey: {
      type: String,
      trim: true,
      immutable: true,
      required() {
        return this.isDemoData;
      },
    },
  },
  { timestamps: true },
);

placeSchema.index({ location: '2dsphere' });
placeSchema.index({ category: 1 });
placeSchema.index(
  { name: 'text', address: 'text' },
  { weights: { name: 8, address: 2 }, default_language: 'none' },
);
placeSchema.index({ submittedBy: 1, createdAt: -1, _id: -1 });
placeSchema.index({ createdBy: 1 }, { sparse: true });
placeSchema.index({ status: 1, createdAt: 1, _id: 1 });
placeSchema.index(
  { isDemoData: 1, demoKey: 1 },
  { unique: true, partialFilterExpression: { isDemoData: true } },
);

export const Place = mongoose.model('Place', placeSchema);
