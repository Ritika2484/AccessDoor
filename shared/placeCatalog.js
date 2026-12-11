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

export function searchCategory(query) {
  const value = query.trim().toLowerCase();
  if (placeCategories.includes(value)) return value;
  const aliases = {
    cafés: 'cafe',
    café: 'cafe',
    cafes: 'cafe',
    restaurants: 'restaurant',
    parks: 'park',
    libraries: 'library',
    hospital: 'healthcare',
    hospitals: 'healthcare',
    university: 'education',
    universities: 'education',
    mall: 'shopping',
    malls: 'shopping',
    'shopping centre': 'shopping',
    'shopping center': 'shopping',
    'shopping centres': 'shopping',
    'shopping centers': 'shopping',
    'public building': 'public-service',
    'public buildings': 'public-service',
  };
  return Object.hasOwn(aliases, value) ? aliases[value] : '';
}
