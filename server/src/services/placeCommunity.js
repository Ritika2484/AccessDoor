import { HttpError } from '../errors/HttpError.js';
import { Favourite } from '../models/Favourite.js';
import { Place } from '../models/Place.js';
import { Review } from '../models/Review.js';
import { publicPlaceProjection } from './places.js';

async function requireVerifiedPlace(placeId) {
  if (Place.db.readyState !== 1) {
    throw new HttpError(503, 'Place information is unavailable.');
  }
  if (!(await Place.exists({ _id: placeId, status: 'verified' }))) {
    throw new HttpError(404, 'Place not found.');
  }
}

function reviewView(review, author) {
  return {
    id: String(review._id),
    author: author ?? 'Community member',
    rating: review.rating,
    comment: review.comment ?? '',
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

async function findOwnReview(placeId, userId) {
  const review = await Review.findOne({ place: placeId, user: userId })
    .populate('user', 'name')
    .lean();
  return review ? reviewView(review, review.user?.name) : null;
}

export async function getOwnReview(placeId, userId) {
  await requireVerifiedPlace(placeId);
  return { review: await findOwnReview(placeId, userId) };
}

export async function listReviews(placeId, userId, { page, limit }) {
  await requireVerifiedPlace(placeId);
  const [reviews, ownReview] = await Promise.all([
    Review.find({ place: placeId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .populate('user', 'name')
      .lean(),
    userId ? findOwnReview(placeId, userId) : null,
  ]);

  return {
    reviews: reviews
      .slice(0, limit)
      .map((review) => reviewView(review, review.user?.name)),
    ownReview,
    meta: { page, limit, hasNextPage: reviews.length > limit },
  };
}

// A concurrent first write can race on the existing compound unique index.
async function retryDuplicateWrite(write) {
  try {
    return await write();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return write();
  }
}

export async function writeReview(placeId, user, body) {
  await requireVerifiedPlace(placeId);
  const review = await retryDuplicateWrite(() =>
    Review.findOneAndUpdate(
      { place: placeId, user: user._id },
      { $set: body },
      { upsert: true, returnDocument: 'after', runValidators: true },
    ),
  );
  return { review: reviewView(review, user.name) };
}

export async function deleteReview(placeId, userId) {
  await requireVerifiedPlace(placeId);
  await Review.deleteOne({ place: placeId, user: userId });
}

export async function listFavourites(userId, { page, limit }) {
  const entries = await Favourite.aggregate([
    { $match: { user: userId } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: Place.collection.name,
        localField: 'place',
        foreignField: '_id',
        as: 'place',
        pipeline: [
          { $match: { status: 'verified' } },
          { $project: publicPlaceProjection },
        ],
      },
    },
    { $unwind: '$place' },
    { $skip: (page - 1) * limit },
    { $limit: limit + 1 },
    { $project: { _id: 0, place: 1, savedAt: '$createdAt' } },
  ]);
  return {
    favourites: entries.slice(0, limit),
    meta: { page, limit, hasNextPage: entries.length > limit },
  };
}

export async function getFavourite(placeId, userId) {
  await requireVerifiedPlace(placeId);
  return {
    saved: Boolean(await Favourite.exists({ place: placeId, user: userId })),
  };
}

export async function setFavourite(placeId, userId, saved) {
  const filter = { place: placeId, user: userId };
  if (saved) {
    await requireVerifiedPlace(placeId);
    await retryDuplicateWrite(() =>
      Favourite.updateOne(filter, { $setOnInsert: filter }, { upsert: true }),
    );
  } else {
    await Favourite.deleteOne(filter);
  }
  return { saved };
}
