import { HttpError } from '../errors/HttpError.js';
import { findNearbyPlaces, findVerifiedPlaceById } from '../services/places.js';

export async function getNearbyPlaces(_request, response) {
  const result = await findNearbyPlaces(response.locals.validated.body);
  response.json(result);
}

export async function getPlaceDetails(_request, response) {
  const place = await findVerifiedPlaceById(
    response.locals.validated.params.placeId,
  );
  if (!place) throw new HttpError(404, 'Place not found.');
  response.json({ place });
}
