import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';
import { useAuth } from './useAuth.js';

export function useNearbyPlaces(search) {
  const { user, request } = useAuth();
  const fetchPlaces = user ? request : apiRequest;
  const [settled, setSettled] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { center, category, radiusMeters, requiredFeatures } = search;
    const body = {
      lat: center.lat,
      lng: center.lng,
      radiusMeters,
      requiredFeatures,
      ...(category && { category }),
      limit: 50,
    };

    fetchPlaces('/places/nearby', { body, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ search, data });
      },
      (error) => {
        if (!controller.signal.aborted) setSettled({ search, error });
      },
    );

    return () => controller.abort();
  }, [fetchPlaces, search]);

  return settled?.search === search ? settled : null;
}
