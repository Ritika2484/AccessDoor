import { useEffect, useState } from 'react';
import { demoCollection, demoOrigin } from '../data/places.js';
import { apiRequest } from './api.js';

export function usePlaceSearch({
  feature = '',
  category = '',
  demosOnly = false,
  revision = 0,
} = {}) {
  const [result, setResult] = useState(null);
  const key = `${feature}:${category}:${demosOnly}:${revision}`;

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    const matches = (place) =>
      (!category || place.category === category) &&
      (!feature || place.accessibility?.[feature] === 'available');
    const localPlaces = demoCollection.filter(matches);

    apiRequest('/places/nearby', {
      signal: controller.signal,
      body: {
        ...demoOrigin,
        radiusMeters: 20_000,
        requiredFeatures: feature ? [feature] : [],
        ...(category ? { category } : {}),
        limit: 50,
      },
    })
      .then(({ places }) => {
        if (disposed) return;

        const matchingPlaces = places.filter(
          (place) => (!demosOnly || place.isDemoData) && matches(place),
        );
        if (demosOnly && matchingPlaces.length === 0) {
          setResult({ key, places: localPlaces, source: 'local' });
          return;
        }
        setResult({ key, places: matchingPlaces, source: 'api' });
      })
      .catch(() => {
        if (!disposed) setResult({ key, places: localPlaces, source: 'local' });
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [key, category, demosOnly, feature]);

  return result?.key === key ? result : { places: [], source: 'loading' };
}
