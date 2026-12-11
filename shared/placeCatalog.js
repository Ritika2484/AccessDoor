export const accessibilityStates = Object.freeze([
  'available',
  'unavailable',
  'unknown',
]);

export const accessibilityFacilities = Object.freeze([
  'stepFreeEntrance',
  'accessibleRestroom',
  'accessibleParking',
  'ramp',
  'elevator',
  'accessibleSeating',
  'brailleSignage',
  'hearingLoop',
  'wideDoorways',
]);

export const preferredFeatureKeys = Object.freeze(
  accessibilityFacilities.filter((feature) => feature !== 'accessibleSeating'),
);

export const placeCategories = Object.freeze([
  'cafe',
  'restaurant',
  'park',
  'library',
  'healthcare',
  'shopping',
  'transport',
  'education',
  'entertainment',
  'public-service',
  'other',
]);

export const demoOrigin = Object.freeze({ lat: 12.9716, lng: 77.5946 });
