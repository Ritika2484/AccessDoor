import mongoose from 'mongoose';
import { reviewCommentMaxLength } from '../../../shared/reviewPolicy.js';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    place: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Place',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number.',
      },
    },
    comment: { type: String, trim: true, maxlength: reviewCommentMaxLength },
  },
  { timestamps: true },
);

reviewSchema.index({ user: 1, place: 1 }, { unique: true });
reviewSchema.index({ place: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
