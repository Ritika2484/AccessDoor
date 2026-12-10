import mongoose from 'mongoose';

const favouriteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    place: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Place',
      required: true,
    },
  },
  { timestamps: true },
);

favouriteSchema.index({ user: 1, place: 1 }, { unique: true });
favouriteSchema.index({ user: 1, createdAt: -1 });

export const Favourite = mongoose.model('Favourite', favouriteSchema);
