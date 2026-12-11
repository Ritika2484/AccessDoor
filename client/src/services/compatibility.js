import { accessibilityFacilities } from '../../../shared/placeCatalog.js';

export function placeCompatibility(preferences, observations) {
  const required = accessibilityFacilities.filter((feature) =>
    preferences?.includes(feature),
  );
  if (!required.length) return null;

  const available = [];
  const unavailable = [];
  const unknown = [];
  for (const feature of required) {
    const status = observations?.[feature];
    if (status === 'available') available.push(feature);
    else if (status === 'unavailable') unavailable.push(feature);
    else unknown.push(feature);
  }
  return {
    available,
    unavailable,
    unknown,
    total: required.length,
    score: Math.round((available.length / required.length) * 100),
  };
}
