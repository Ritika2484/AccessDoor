import { HttpError } from '../errors/HttpError.js';
import { calculateCompatibility } from '../services/compatibility.js';
import {
  findNearbyPlaces,
  findVerifiedPlaceById,
  searchVerifiedPlaces,
} from '../services/places.js';

const verificationMetadata = { verificationBasis: 'community_moderation' };

export async function getNearbyPlaces(_request, response) {
  const { places, meta } = await findNearbyPlaces(
    response.locals.validated.body,
  );
  response.json({ places, meta: { ...meta, ...verificationMetadata } });
}

export async function getVenueSearch(_request, response) {
  const { places, meta } = await searchVerifiedPlaces(
    response.locals.validated.query,
  );
  response.json({ places, meta: { ...meta, ...verificationMetadata } });
}

async function requireVerifiedPlace(placeId) {
  const place = await findVerifiedPlaceById(placeId);
  if (!place) throw new HttpError(404, 'Place not found.');
  return place;
}

export async function getPlaceDetails(_request, response) {
  const place = await requireVerifiedPlace(
    response.locals.validated.params.placeId,
  );
  response.json({ place, meta: verificationMetadata });
}

export async function getPlaceCompatibility(_request, response) {
  const { user, validated } = response.locals;
  const place = await requireVerifiedPlace(validated.params.placeId);
  response.json(
    calculateCompatibility(user.preferredFeatures, place.accessibility),
  );
}
