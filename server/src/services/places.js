import { Types } from 'mongoose';
import { accessibilityFacilities } from '../config/accessibility.js';
import { HttpError } from '../errors/HttpError.js';
import { Place } from '../models/Place.js';

export const publicPlaceProjection = {
  _id: 0,
  id: { $toString: '$_id' },
  name: 1,
  category: 1,
  address: 1,
  description: 1,
  'location.type': 1,
  'location.coordinates': 1,
  isDemoData: 1,
  accessibility: Object.fromEntries(
    accessibilityFacilities.map((feature) => [
      feature,
      { $ifNull: [`$accessibility.${feature}`, 'unknown'] },
    ]),
  ),
};

function requirePlacesConnection() {
  if (Place.db.readyState !== 1) {
    throw new HttpError(503, 'Place discovery is unavailable.');
  }
}

function geoNearStage({ lat, lng, radiusMeters, query }) {
  return {
    $geoNear: {
      near: { type: 'Point', coordinates: [lng, lat] },
      key: 'location',
      spherical: true,
      distanceField: 'distanceMeters',
      maxDistance: radiusMeters,
      query,
    },
  };
}

export async function findNearbyPlaces({
  lat,
  lng,
  radiusMeters,
  category,
  requiredFeatures,
  limit,
}) {
  requirePlacesConnection();

  const query = {
    status: 'verified',
    ...Object.fromEntries(
      requiredFeatures.map((feature) => [
        `accessibility.${feature}`,
        'available',
      ]),
    ),
  };
  if (category) query.category = category;

  const results = await Place.aggregate([
    geoNearStage({ lat, lng, radiusMeters, query }),
    { $sort: { distanceMeters: 1, _id: 1 } },
    { $limit: limit + 1 },
    { $project: { ...publicPlaceProjection, distanceMeters: 1 } },
  ]);

  return {
    places: results.slice(0, limit),
    meta: { truncated: results.length > limit },
  };
}

function normalizePlaceName(name) {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function bigrams(name) {
  return new Set(
    Array.from({ length: name.length - 1 }, (_, index) =>
      name.slice(index, index + 2),
    ),
  );
}

function similarNames(first, second) {
  if (first === second) return first.length > 0;
  if (first.length < 3 || second.length < 3) return false;

  const firstPairs = bigrams(first);
  const secondPairs = bigrams(second);
  const overlap = [...firstPairs].filter((pair) =>
    secondPairs.has(pair),
  ).length;
  return (2 * overlap) / (firstPairs.size + secondPairs.size) >= 0.8;
}

export async function findDuplicateCandidates({ name, lat, lng }, submittedBy) {
  requirePlacesConnection();

  const candidates = await Place.aggregate([
    geoNearStage({
      lat,
      lng,
      radiusMeters: 100,
      query: {
        $or: [{ status: 'verified' }, { status: 'pending', submittedBy }],
      },
    }),
    { $sort: { distanceMeters: 1, _id: 1 } },
    { $limit: 50 },
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        name: 1,
        distanceMeters: 1,
      },
    },
  ]);

  const normalizedName = normalizePlaceName(name);
  return candidates
    .filter((candidate) =>
      similarNames(normalizedName, normalizePlaceName(candidate.name)),
    )
    .slice(0, 5);
}

export async function findVerifiedPlaceById(placeId) {
  requirePlacesConnection();

  const [place] = await Place.aggregate([
    { $match: { _id: new Types.ObjectId(placeId), status: 'verified' } },
    { $project: { ...publicPlaceProjection, moderatedAt: 1 } },
  ]);
  return place ?? null;
}
