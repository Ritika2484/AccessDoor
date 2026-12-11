import { apiRequest } from './api.js';

export function requestNearbyPlaces(
  { center, category, radiusMeters, requiredFeatures, limit = 50 },
  { request = apiRequest, signal } = {},
) {
  return request('/places/nearby', {
    method: 'POST',
    signal,
    body: {
      lat: center.lat,
      lng: center.lng,
      radiusMeters,
      requiredFeatures,
      ...(category && { category }),
      limit,
    },
  });
}
