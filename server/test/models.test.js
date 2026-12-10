import mongoose from 'mongoose';
import { Favourite, Place, Review, User } from '../src/models/index.js';

const placeFields = {
  name: 'Fictional Test Café',
  category: 'cafe',
  address: 'Fictional test address',
  location: { type: 'Point', coordinates: [-122.5, 37.7] },
};

test('stores GeoJSON coordinates in longitude–latitude order and defaults unreported facilities', async () => {
  const place = new Place({
    ...placeFields,
    accessibility: { ramp: 'unavailable' },
  });

  await expect(place.validate()).resolves.toBeUndefined();
  expect(place.location.coordinates).toEqual([-122.5, 37.7]);
  expect(place.accessibility.ramp).toBe('unavailable');
  expect(place.accessibility.stepFreeEntrance).toBe('unknown');
});

test.each([
  { reason: 'out-of-range longitude', coordinates: [181, 37.7] },
  { reason: 'out-of-range latitude', coordinates: [37.7, -122.5] },
  { reason: 'too many coordinates', coordinates: [-122.5, 37.7, 0] },
  { reason: 'a missing value', coordinates: [-122.5] },
  { reason: 'a null value', coordinates: [-122.5, null] },
])('rejects a GeoJSON point with $reason', async ({ coordinates }) => {
  const place = new Place({
    ...placeFields,
    location: { type: 'Point', coordinates },
  });

  await expect(place.validate()).rejects.toMatchObject({
    errors: { 'location.coordinates': expect.any(Error) },
  });
});

test('requires valid accessibility states and a key for a demonstration place', async () => {
  const place = new Place({
    ...placeFields,
    accessibility: { ramp: true },
    isDemoData: true,
  });

  await expect(place.validate()).rejects.toMatchObject({
    errors: {
      'accessibility.ramp': expect.any(Error),
      demoKey: expect.any(Error),
    },
  });
});

test('normalizes email and omits the password hash from JSON output', async () => {
  const user = new User({
    name: 'Test User',
    email: '  TEST@EXAMPLE.COM  ',
    passwordHash: '$argon2id$test-placeholder',
  });

  await expect(user.validate()).resolves.toBeUndefined();
  expect(user.email).toBe('test@example.com');
  expect(user.toJSON()).not.toHaveProperty('passwordHash');
});

test('requires references for favourites and a whole-number review rating', async () => {
  const user = new mongoose.Types.ObjectId();
  const place = new mongoose.Types.ObjectId();

  await expect(new Favourite({ user }).validate()).rejects.toMatchObject({
    errors: { place: expect.any(Error) },
  });
  await expect(
    new Review({ user, place, rating: 4.5 }).validate(),
  ).rejects.toMatchObject({
    errors: { rating: expect.any(Error) },
  });
  await expect(
    new Review({ user, place, rating: 5 }).validate(),
  ).resolves.toBeUndefined();
});
