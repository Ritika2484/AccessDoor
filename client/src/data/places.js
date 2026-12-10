import { Accessibility, CircleParking, Ear, Toilet } from 'lucide-react';
import { accessibilityFacilities } from '../../../server/src/config/accessibility.js';
import { placeCategories } from '../../../server/src/config/places.js';
import { demoPlaces } from '../../../server/scripts/demoPlaces.js';

export const featureLabels = {
  stepFreeEntrance: 'Step-free access',
  accessibleRestroom: 'Accessible restrooms',
  accessibleParking: 'Accessible parking',
  ramp: 'Ramp',
  elevator: 'Elevator',
  accessibleSeating: 'Accessible seating',
  brailleSignage: 'Braille signage',
  hearingLoop: 'Hearing support',
};

export const featureOptions = accessibilityFacilities.map((value) => ({
  value,
  label: featureLabels[value],
}));

const categoryLabels = { cafe: 'Café', 'public-service': 'Public service' };
export const categoryOptions = placeCategories.map((value) => ({
  value,
  label: categoryLabels[value] ?? value[0].toUpperCase() + value.slice(1),
}));

export const discoveryCategories = [
  {
    feature: 'stepFreeEntrance',
    Icon: Accessibility,
    description: 'Entrances you can reach without steps.',
  },
  {
    feature: 'accessibleRestroom',
    Icon: Toilet,
    description: 'Restroom access you can plan for.',
  },
  {
    feature: 'accessibleParking',
    Icon: CircleParking,
    description: 'Designated spaces and easier arrivals.',
  },
  {
    feature: 'hearingLoop',
    Icon: Ear,
    description: 'Venues with hearing loop support.',
  },
];

export const demoOrigin = Object.freeze({ lat: 12.9716, lng: 77.5946 });

export const demoCollection = demoPlaces.map(
  ({ demoKey, name, category, area, latitude, longitude, accessibility }) => ({
    id: demoKey,
    name,
    category,
    address: `${area}, Bengaluru`,
    description: 'Fictional venue from the AccessAble demo collection.',
    location: { type: 'Point', coordinates: [longitude, latitude] },
    accessibility,
    isDemoData: true,
  }),
);

const featuredNames = [
  'Fern Orbit Café',
  'Willowbend Garden',
  'Copper Quill Library',
];
const imageRoot = `${import.meta.env.BASE_URL}images/`;

export const heroImage = `${imageRoot}hero-community.webp`;
export const demoImages = {
  cafe: {
    src: `${imageRoot}demo-cafe.webp`,
    alt: 'An illustrative café entrance with outdoor seating and planters',
  },
  park: {
    src: `${imageRoot}demo-park.webp`,
    alt: 'An illustrative paved path winding through a leafy park',
  },
  library: {
    src: `${imageRoot}demo-library.webp`,
    alt: 'An illustrative library with bookshelves and a sunlit reading area',
  },
};

export function placeName(place) {
  return place.isDemoData ? place.name.replace(/^\[Demo\]\s*/, '') : place.name;
}

export function placeAddress(place) {
  return place.isDemoData
    ? place.address.replace(/^Fictional location near\s*/, '')
    : place.address;
}

export function featuredPlaces(places) {
  const preferred = featuredNames
    .map((name) => places.find((place) => placeName(place) === name))
    .filter(Boolean);
  return [
    ...preferred,
    ...places.filter((place) => !preferred.includes(place)),
  ].slice(0, 3);
}
