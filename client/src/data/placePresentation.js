import { categoryOptions } from './places.js';

const kilometres = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

export function categoryLabel(category) {
  return (
    categoryOptions.find(({ value }) => value === category)?.label ?? category
  );
}

export function formatDistance(meters) {
  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${kilometres.format(meters / 1000)} km`;
}
