import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';
import { requestNearbyPlaces } from './nearbyPlaces.js';
import { useAuth } from './useAuth.js';

export function useNearbyPlaces(search) {
  const { user, request } = useAuth();
  const fetchPlaces = user ? request : apiRequest;
  const [settled, setSettled] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    requestNearbyPlaces(search, {
      request: fetchPlaces,
      signal: controller.signal,
    }).then(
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
