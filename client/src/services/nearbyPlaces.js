import { apiRequest } from './api.js';

export function requestNearbyPlaces(
  {
    center,
    category,
    radiusMeters,
    requiredFeatures,
    limit = 50,
    matchMode,
    external,
  },
  { request = apiRequest, signal } = {},
) {
  return request(external ? '/places/external' : '/places/nearby', {
    method: 'POST',
    signal,
    body: {
      lat: center.lat,
      lng: center.lng,
      radiusMeters,
      requiredFeatures,
      ...(category && { category }),
      ...(matchMode === 'any' && { matchMode }),
      limit,
    },
  });
}

export function requestExplorePlaces(search, options) {
  if (!search.query) return requestNearbyPlaces(search, options);

  const params = new URLSearchParams({
    q: search.query,
    page: search.page,
    limit: 20,
  });
  if (search.category) params.set('category', search.category);
  if (search.requiredFeatures.length)
    params.set('requiredFeatures', search.requiredFeatures.join(','));
  if (search.matchMode === 'any') params.set('matchMode', 'any');
  return options.request(`/places/search?${params}`, {
    signal: options.signal,
  });
}
