import { calculateCompatibility } from '../src/services/compatibility.js';

test('returns a full match when all selected features are available', () => {
  const features = { ramp: 'available', wideDoorways: 'available' };
  expect(calculateCompatibility(Object.keys(features), features)).toEqual({
    scorePercent: 100,
    matchedCount: 2,
    unavailableCount: 0,
    unknownCount: 0,
    totalSelected: 2,
    features,
  });
});

test('returns zero for known unavailable features', () => {
  expect(calculateCompatibility(['ramp'], { ramp: 'unavailable' })).toEqual({
    scorePercent: 0,
    matchedCount: 0,
    unavailableCount: 1,
    unknownCount: 0,
    totalSelected: 1,
    features: { ramp: 'unavailable' },
  });
});

test('uses all selected features as the denominator for a known match', () => {
  expect(
    calculateCompatibility(['ramp', 'elevator', 'wideDoorways'], {
      ramp: 'available',
      elevator: 'unavailable',
      wideDoorways: 'unknown',
    }),
  ).toEqual({
    scorePercent: 33,
    matchedCount: 1,
    unavailableCount: 1,
    unknownCount: 1,
    totalSelected: 3,
    features: {
      ramp: 'available',
      elevator: 'unavailable',
      wideDoorways: 'unknown',
    },
  });
});

test('returns no score or breakdown without selections', () => {
  expect(calculateCompatibility([], { ramp: 'available' })).toEqual({
    scorePercent: null,
    matchedCount: 0,
    unavailableCount: 0,
    unknownCount: 0,
    totalSelected: 0,
    features: {},
  });
});

test('returns no score when all selected observations are unknown or missing', () => {
  expect(
    calculateCompatibility(['ramp', 'wideDoorways'], { ramp: 'unknown' }),
  ).toEqual({
    scorePercent: null,
    matchedCount: 0,
    unavailableCount: 0,
    unknownCount: 2,
    totalSelected: 2,
    features: { ramp: 'unknown', wideDoorways: 'unknown' },
  });
});

test('counts duplicate preferences only once', () => {
  expect(
    calculateCompatibility(['ramp', 'ramp', 'elevator'], {
      ramp: 'available',
      elevator: 'unavailable',
    }),
  ).toMatchObject({ scorePercent: 50, matchedCount: 1, totalSelected: 2 });
});

test('excludes invalid keys and legacy seating preferences', () => {
  expect(
    calculateCompatibility(['ramp', 'invalid', 'accessibleSeating'], {
      ramp: 'available',
      invalid: 'unavailable',
      accessibleSeating: 'unavailable',
    }),
  ).toEqual({
    scorePercent: 100,
    matchedCount: 1,
    unavailableCount: 0,
    unknownCount: 0,
    totalSelected: 1,
    features: { ramp: 'available' },
  });
});
