import { randomUUID } from 'node:crypto';
import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Place } from '../../src/models/Place.js';
import { User } from '../../src/models/User.js';
import { issueAccessToken } from '../../src/services/accessTokens.js';

const origin = { lat: 12.9716, lng: 77.5946 };
const denseOrigin = { lat: 13.5, lng: 78.2 };
const bothFeatures = ['ramp', 'accessibleRestroom'];
const jwtSecret = 'test-only-place-discovery-signing-key';
const dbName = `accessable_places_test_${randomUUID().replaceAll('-', '')}`;
const tieLow = new mongoose.Types.ObjectId('000000000000000000000001');
const tieHigh = new mongoose.Types.ObjectId('000000000000000000000002');
let app;
let placesByName;

function fixture(name, longitudeDelta, fields = {}, point = origin) {
  return {
    name,
    category: 'cafe',
    address: 'Fictional integration test address',
    description: 'Fictional integration test venue',
    location: {
      type: 'Point',
      coordinates: [point.lng + longitudeDelta, point.lat],
    },
    status: 'verified',
    ...fields,
  };
}

function search(criteria = {}) {
  return request(app)
    .post('/api/v1/places/nearby')
    .send({ ...origin, requiredFeatures: [], ...criteria });
}

test('supports explicit match-any without counting unknown observations', async () => {
  const strict = await search({
    requiredFeatures: ['ramp', 'wideDoorways'],
  }).expect(200);
  expect(strict.body.places).toHaveLength(0);
  expect(strict.body.meta.hasLocalPlaces).toBe(true);
  const partial = await search({
    requiredFeatures: ['ramp', 'wideDoorways'],
    matchMode: 'any',
  }).expect(200);
  expect(partial.body.places.length).toBeGreaterThan(0);
  expect(
    partial.body.places.every(
      ({ accessibility }) => accessibility.ramp === 'available',
    ),
  ).toBe(true);
});

test('uses indexed case-insensitive venue and address search with global paging and verified-only results', async () => {
  const indexes = await Place.collection.indexes();
  expect(
    indexes.some(
      ({ weights }) => weights?.name === 8 && weights?.address === 2,
    ),
  ).toBe(true);
  const exact = await request(app)
    .get('/api/v1/places/search')
    .query({ q: 'uniquefaraway' })
    .expect(200);
  expect(exact.body.places).toHaveLength(0);
  const distant = await Place.create(
    fixture(
      'Uniquefaraway Healthcare',
      0,
      {
        address: 'Remoteaddress West Cross',
        category: 'healthcare',
      },
      { lat: 37, lng: -122 },
    ),
  );
  const pending = await Place.create(
    fixture('Uniquefaraway hidden', 0, { status: 'pending' }),
  );
  try {
    for (const q of ['UNIQUEFARAWAY', 'remoteaddress']) {
      const response = await request(app)
        .get('/api/v1/places/search')
        .query({ q })
        .expect(200);
      expect(response.body.places.map(({ id }) => id)).toEqual([distant.id]);
    }
    const byCategory = await request(app)
      .get('/api/v1/places/search')
      .query({ q: 'hospitals', limit: 1 })
      .expect(200);
    expect(byCategory.body.places[0].category).toBe('healthcare');
    expect(byCategory.body.meta).toMatchObject({ page: 1, limit: 1 });
    await request(app)
      .get('/api/v1/places/search')
      .query({ q: '??' })
      .expect(400);
    await request(app)
      .get('/api/v1/places/search')
      .query({ q: 'cafe', matchMode: 'invalid' })
      .expect(400);
  } finally {
    await Place.deleteMany({ _id: { $in: [distant._id, pending._id] } });
  }
});

beforeAll(async () => {
  if (!process.env.MONGODB_TEST_URI) {
    throw new Error(
      'Set MONGODB_TEST_URI to a disposable MongoDB instance for integration tests.',
    );
  }

  await mongoose.connect(process.env.MONGODB_TEST_URI, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  });
  await Promise.all([Place.init(), User.init()]);

  const bothAvailable = { ramp: 'available', accessibleRestroom: 'available' };
  const places = await Place.insertMany([
    fixture('Accessible park', 0.023, {
      category: 'park',
      accessibility: bothAvailable,
    }),
    fixture('Unknown ramp cafe', 0.001, {
      accessibility: { ramp: 'unknown', accessibleRestroom: 'available' },
    }),
    fixture('Unavailable ramp cafe', 0.0015, {
      accessibility: { ramp: 'unavailable', accessibleRestroom: 'available' },
    }),
    fixture('Ramp only cafe', 0.002, { accessibility: { ramp: 'available' } }),
    fixture('Accessible library', 0.012, {
      category: 'library',
      accessibility: bothAvailable,
      createdBy: new mongoose.Types.ObjectId(),
    }),
    fixture('Equal distance high ID', 0.033, { _id: tieHigh }),
    fixture('Equal distance low ID', 0.033, { _id: tieLow }),
    fixture('Outside default radius', 0.1),
    fixture('Pending place', 0.0001, {
      status: undefined,
      accessibility: bothAvailable,
    }),
    fixture('Rejected place', 0.0002, { status: 'rejected' }),
    ...Array.from({ length: 51 }, (_, index) =>
      fixture(`Dense venue ${index + 1}`, 0, {}, denseOrigin),
    ),
  ]);
  placesByName = new Map(places.map((place) => [place.name, place]));

  const legacy = fixture('Place without a verification status', 0.0003);
  delete legacy.status;
  const { insertedId } = await Place.collection.insertOne(legacy);
  placesByName.set(legacy.name, { _id: insertedId });

  await Place.collection.updateOne(
    { _id: placesByName.get('Accessible library')._id },
    {
      $set: {
        internalNotes: 'private notes',
        'accessibility.internalNotes': 'private accessibility notes',
      },
    },
  );
}, 15_000);

beforeEach(() => {
  app = createApp({ jwtSecret });
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  try {
    if (
      mongoose.connection.readyState === 1 &&
      mongoose.connection.name === dbName
    ) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
});

test('uses the 2dsphere index and returns in-radius verified places with distances in metres', async () => {
  const indexes = await Place.collection.indexes();
  expect(indexes.some(({ key }) => key.location === '2dsphere')).toBe(true);

  const { body } = await search()
    .expect('Cache-Control', 'no-store')
    .expect(200);
  expect(body.places.map(({ name }) => name)).toEqual([
    'Unknown ramp cafe',
    'Unavailable ramp cafe',
    'Ramp only cafe',
    'Accessible library',
    'Accessible park',
    'Equal distance low ID',
    'Equal distance high ID',
  ]);
  expect(body.places[0].distanceMeters).toBeGreaterThan(100);
  expect(body.places[0].distanceMeters).toBeLessThan(120);
  expect(body.meta).toEqual({
    truncated: false,
    verificationBasis: 'community_moderation',
  });

  const narrow = await search({ radiusMeters: 500 }).expect(200);
  expect(narrow.body.places).toHaveLength(3);
  const wide = await search({ radiusMeters: 20_000 }).expect(200);
  expect(wide.body.places.map(({ name }) => name)).toContain(
    'Outside default radius',
  );
});

test('uses longitude first for a radius search at an east longitude beyond the latitude range', async () => {
  const center = { lat: 35.6895, lng: 139.6917 };
  const [near] = await Place.create([
    fixture('Fictional near eastern venue', 0.003, {}, center),
    fixture('Fictional outside eastern venue', 0.025, {}, center),
  ]);

  const { body } = await search({ ...center, radiusMeters: 500 }).expect(200);
  expect(body.places).toEqual([
    expect.objectContaining({
      id: near.id,
      location: {
        type: 'Point',
        coordinates: [center.lng + 0.003, center.lat],
      },
    }),
  ]);
  expect(body.places[0].distanceMeters).toBeGreaterThan(250);
  expect(body.places[0].distanceMeters).toBeLessThan(300);
});

test('filters by category before limiting and does not truncate an exact fit', async () => {
  const { body } = await search({ category: 'library', limit: 1 }).expect(200);
  expect(body.places.map(({ name }) => name)).toEqual(['Accessible library']);
  expect(body.meta).toMatchObject({ truncated: false });
});

test('requires every requested facility to be available before the limit', async () => {
  const { body } = await search({
    requiredFeatures: bothFeatures,
    limit: 1,
  }).expect(200);
  expect(body.places.map(({ name }) => name)).toEqual(['Accessible library']);
  expect(body.meta).toMatchObject({ truncated: true });

  const rampOnly = await search({ requiredFeatures: ['ramp'] }).expect(200);
  expect(rampOnly.body.places.map(({ name }) => name)).toEqual([
    'Ramp only cafe',
    'Accessible library',
    'Accessible park',
  ]);
  const combined = await search({
    category: 'park',
    requiredFeatures: bothFeatures,
  }).expect(200);
  expect(combined.body.places.map(({ name }) => name)).toEqual([
    'Accessible park',
  ]);
});

test('orders by distance and breaks equal-distance ties by place ID', async () => {
  const { body } = await search().expect(200);
  const distances = body.places.map(({ distanceMeters }) => distanceMeters);
  expect(distances).toEqual(distances.toSorted((left, right) => left - right));
  expect(distances.at(-1)).toBe(distances.at(-2));
  expect(body.places.slice(-2).map(({ id }) => id)).toEqual([
    String(tieLow),
    String(tieHigh),
  ]);
});

test('defaults to 25 results, accepts 50 and detects one extra matching place', async () => {
  const defaultLimit = await search(denseOrigin).expect(200);
  expect(defaultLimit.body.places).toHaveLength(25);
  expect(defaultLimit.body.meta).toMatchObject({ truncated: true });
  const maxLimit = await search({ ...denseOrigin, limit: 50 }).expect(200);
  expect(maxLimit.body.places).toHaveLength(50);
  expect(maxLimit.body.meta).toMatchObject({ truncated: true });
  expect(defaultLimit.body.places.map(({ id }) => id)).toEqual(
    maxLimit.body.places.slice(0, 25).map(({ id }) => id),
  );
});

test('returns only approved public fields in search and detail responses', async () => {
  const place = placesByName.get('Accessible library');
  const detail = await request(app)
    .get(`/api/v1/places/${place._id}`)
    .expect(200);
  const expected = {
    id: String(place._id),
    name: place.name,
    category: place.category,
    address: place.address,
    description: place.description,
    location: place.location.toObject(),
    accessibility: place.accessibility.toObject(),
    isDemoData: false,
  };
  expect(detail.body).toEqual({
    place: expected,
    meta: { verificationBasis: 'community_moderation' },
  });
  const nearby = await search({ category: 'library' }).expect(200);
  expect(nearby.body.places).toEqual([
    { ...expected, distanceMeters: expect.any(Number) },
  ]);
});

test('returns 404 for pending, rejected, statusless and nonexistent places', async () => {
  expect(placesByName.get('Pending place').status).toBe('pending');
  const ids = [
    placesByName.get('Pending place')._id,
    placesByName.get('Rejected place')._id,
    placesByName.get('Place without a verification status')._id,
    new mongoose.Types.ObjectId(),
  ];
  for (const id of ids) {
    await request(app)
      .get(`/api/v1/places/${id}`)
      .expect(404, { error: { message: 'Place not found.' } });
  }
  await request(app).get('/api/v1/places/invalid-id').expect(400);
});

test('compatibility is private, uses saved preferences and requires a verified place', async () => {
  const place = placesByName.get('Accessible library');
  const publicPath = `/api/v1/places/${place.id}`;
  const compatibilityPath = `${publicPath}/compatibility`;
  const passwordHash = await bcrypt.hash('disposable-account-password', 4);
  const [owner, other] = await User.create([
    {
      name: 'Compatibility owner',
      email: 'compatibility-owner@example.test',
      passwordHash,
      accessibilityPreferences: ['ramp', 'wideDoorways', 'accessibleSeating'],
    },
    {
      name: 'Other visitor',
      email: 'compatibility-other@example.test',
      passwordHash,
      accessibilityPreferences: ['brailleSignage'],
    },
  ]);
  const asUser = (call, user) =>
    call.set(
      'Authorization',
      `Bearer ${issueAccessToken(user._id, jwtSecret)}`,
    );
  const match = (user) => asUser(request(app).get(compatibilityPath), user);
  const replace = () =>
    asUser(request(app).put('/api/v1/me/preferences'), owner);

  await request(app)
    .get(compatibilityPath)
    .expect('Cache-Control', 'no-store')
    .expect(401);
  await match(owner)
    .expect('Cache-Control', 'no-store')
    .expect(200, {
      scorePercent: 50,
      matchedCount: 1,
      unavailableCount: 0,
      unknownCount: 1,
      totalSelected: 2,
      features: { ramp: 'available', wideDoorways: 'unknown' },
    });
  const otherMatch = {
    scorePercent: null,
    matchedCount: 0,
    unavailableCount: 0,
    unknownCount: 1,
    totalSelected: 1,
    features: { brailleSignage: 'unknown' },
  };
  await match(other)
    .expect('Cache-Control', 'no-store')
    .expect(200, otherMatch);
  await match(owner).query({ preferredFeatures: 'elevator' }).expect(400);

  const publicDetail = await request(app).get(publicPath).expect(200);
  await asUser(request(app).get(publicPath), owner).expect(
    200,
    publicDetail.body,
  );
  expect(publicDetail.body.place).not.toHaveProperty('preferredFeatures');
  expect(publicDetail.body.place).not.toHaveProperty(
    'accessibilityPreferences',
  );

  for (const id of [
    placesByName.get('Pending place')._id,
    placesByName.get('Rejected place')._id,
    placesByName.get('Place without a verification status')._id,
    new mongoose.Types.ObjectId(),
  ]) {
    await asUser(request(app).get(`/api/v1/places/${id}/compatibility`), owner)
      .expect('Cache-Control', 'no-store')
      .expect(404);
  }
  await asUser(
    request(app).get('/api/v1/places/invalid-id/compatibility'),
    owner,
  ).expect(400);

  await replace()
    .send({ preferredFeatures: ['accessibleSeating'] })
    .expect(400);
  await replace()
    .send({ preferredFeatures: ['ramp'], userId: other.id })
    .expect(400);
  const updated = await replace()
    .send({ preferredFeatures: ['ramp', 'ramp'] })
    .expect('Cache-Control', 'no-store')
    .expect(200);
  expect(updated.body.user).toMatchObject({
    id: owner.id,
    preferredFeatures: ['ramp'],
    accessibilityPreferences: ['ramp'],
  });
  const stored = await User.findById(owner._id).lean();
  expect(stored.accessibilityPreferences).toEqual(['ramp']);
  expect(stored).not.toHaveProperty('preferredFeatures');
  await match(owner).expect(200, {
    scorePercent: 100,
    matchedCount: 1,
    unavailableCount: 0,
    unknownCount: 0,
    totalSelected: 1,
    features: { ramp: 'available' },
  });
  await match(other).expect(200, otherMatch);
  await replace().send({ preferredFeatures: [] }).expect(200);
  await match(owner).expect(200, {
    scorePercent: null,
    matchedCount: 0,
    unavailableCount: 0,
    unknownCount: 0,
    totalSelected: 0,
    features: {},
  });
});

test('rejects non-finite coordinates, out-of-range coordinates and invalid filters', async () => {
  for (const invalid of [
    { lat: 90.01 },
    { lng: -180.01 },
    { lat: '12.9716' },
    { lng: null },
    { radiusMeters: 499 },
    { radiusMeters: 20_001 },
    { category: 'invalid-category' },
    { requiredFeatures: ['not-a-facility'] },
    { requiredFeatures: undefined },
    { limit: 51 },
    { limit: 1.5 },
  ]) {
    await search(invalid).expect(400);
  }
  await request(app)
    .post('/api/v1/places/nearby')
    .type('json')
    .send('{"lat":1e309,"lng":77.59,"requiredFeatures":[]}')
    .expect(400);
  await request(app)
    .post('/api/v1/places/nearby?lat=12&lng=77')
    .send({ ...origin, requiredFeatures: [] })
    .expect(400);
});

test('limits anonymous searches and honors only a valid signed-in user', async () => {
  for (let attempt = 0; attempt < 30; attempt++) {
    await search({ limit: 1 }).expect(200);
  }
  await search()
    .set('Authorization', 'Bearer invalid-token')
    .expect('Retry-After', /^\d+$/)
    .expect(429);

  const user = await User.create({
    name: 'Discovery Test User',
    email: 'discovery@example.invalid',
    passwordHash: await bcrypt.hash('test-only-discovery-password', 4),
  });
  await search()
    .set('Authorization', `Bearer ${issueAccessToken(user._id, jwtSecret)}`)
    .expect(200);
});

test('redacts coordinates and preferences from logged search failures', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest
    .spyOn(Place, 'aggregate')
    .mockRejectedValueOnce(
      new Error('Query failed with location 77.5946 and ramp preference'),
    );
  await search({ requiredFeatures: ['ramp'] }).expect(500, {
    error: { message: 'Internal server error' },
  });
  expect(log.mock.calls).toEqual([
    ['A sensitive request failed.', { status: 500 }],
  ]);
});
