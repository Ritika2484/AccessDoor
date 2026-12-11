import {
  accessibilityStates,
  preferredFeatureKeys,
} from '../../../shared/placeCatalog.js';

export function calculateCompatibility(preferences, observations) {
  const selected = new Set(Array.isArray(preferences) ? preferences : []);
  const counts = { available: 0, unavailable: 0, unknown: 0 };
  const features = {};

  for (const feature of preferredFeatureKeys) {
    if (!selected.has(feature)) continue;
    const observation = observations?.[feature];
    const status = accessibilityStates.includes(observation)
      ? observation
      : 'unknown';
    features[feature] = status;
    counts[status] += 1;
  }

  const totalSelected = counts.available + counts.unavailable + counts.unknown;
  return {
    scorePercent:
      totalSelected > counts.unknown
        ? Math.round((100 * counts.available) / totalSelected)
        : null,
    matchedCount: counts.available,
    unavailableCount: counts.unavailable,
    unknownCount: counts.unknown,
    totalSelected,
    features,
  };
}
