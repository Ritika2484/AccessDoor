import { useEffect, useState } from 'react';
import { demoCollection, demoOrigin } from '../data/places.js';
import { requestNearbyPlaces } from './nearbyPlaces.js';

export function useFeaturedPlaces() {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    const fallback = { places: demoCollection, source: 'local' };

    requestNearbyPlaces(
      { center: demoOrigin, radiusMeters: 20_000, requiredFeatures: [] },
      { signal: controller.signal },
    )
      .then(({ places }) => {
        if (disposed) return;
        const demos = places.filter((place) => place.isDemoData);
        setResult(demos.length ? { places: demos, source: 'api' } : fallback);
      })
      .catch(() => {
        if (!disposed) setResult(fallback);
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return result ?? { places: [], source: 'loading' };
}
