import { HttpError } from '../errors/HttpError.js';
import { findNearbyPlaces, findVerifiedPlaceById } from '../services/places.js';

const verificationMetadata = { verificationBasis: 'community_moderation' };

export async function getNearbyPlaces(_request, response) {
  const { places, meta } = await findNearbyPlaces(
    response.locals.validated.body,
  );
  response.json({ places, meta: { ...meta, ...verificationMetadata } });
}

export async function getPlaceDetails(_request, response) {
  const place = await findVerifiedPlaceById(
    response.locals.validated.params.placeId,
  );
  if (!place) throw new HttpError(404, 'Place not found.');
  response.json({ place, meta: verificationMetadata });
}
