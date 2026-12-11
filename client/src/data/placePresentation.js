import { categoryOptions } from './places.js';

const kilometres = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function locationPoint({ coordinates: [lng, lat] }) {
  return { lat, lng };
}

export function formatDate(date) {
  return dateFormat.format(new Date(date));
}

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
