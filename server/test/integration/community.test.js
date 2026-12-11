import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  Favourite,
  initializeModels,
  Place,
  Review,
  User,
} from '../../src/models/index.js';
import { issueAccessToken } from '../../src/services/accessTokens.js';

const dbName = `accessable_community_test_${randomUUID().replaceAll('-', '')}`;
const secret = randomUUID();
const origin = { lat: 12.9716, lng: 77.5946 };
const fixture = {
  name: 'Fictional library',
  address: 'Test address',
  category: 'library',
  location: { type: 'Point', coordinates: [origin.lng, origin.lat] },
  accessibility: { ramp: 'available' },
};
let app;
let member;
let outsider;
let admin;
let verified;
let pending;

function auth(call, user) {
  return call.set(
    'Authorization',
    `Bearer ${issueAccessToken(user._id, secret)}`,
  );
}

beforeAll(async () => {
  if (!process.env.MONGODB_TEST_URI)
    throw new Error('Set MONGODB_TEST_URI for the integration suite.');
  await mongoose.connect(process.env.MONGODB_TEST_URI, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  });
  await initializeModels();
  const passwordHash = await bcrypt.hash(randomUUID(), 4);
  [member, outsider, admin] = await User.create([
    { name: 'Reviewer', email: 'reviewer@example.test', passwordHash },
    { name: 'Another member', email: 'outsider@example.test', passwordHash },
    {
      name: 'Moderator',
      email: 'admin@example.test',
      passwordHash,
      role: 'admin',
    },
  ]);
  [verified, pending] = await Place.create([
    { ...fixture, status: 'verified' },
    { ...fixture, status: 'pending' },
  ]);
});

beforeEach(() => {
  app = createApp({ jwtSecret: secret });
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

test('reviews require verified places and retain one editable review per owner', async () => {
  const path = `/api/v1/places/${verified.id}/reviews`;
  await request(app).get(`/api/v1/places/${pending.id}/reviews`).expect(404);
  await auth(
    request(app).put(`/api/v1/places/${pending.id}/reviews/me`),
    member,
  )
    .send({ rating: 5 })
    .expect(404);
  await request(app).put(`${path}/me`).send({ rating: 5 }).expect(401);
  await auth(request(app).put(`${path}/me`), member)
    .send({ rating: 3.5 })
    .expect(400);

  await Promise.all(
    [4, 5].map((rating) =>
      auth(request(app).put(`${path}/me`), member)
        .send({ rating })
        .expect(200),
    ),
  );
  expect(
    await Review.countDocuments({ user: member._id, place: verified._id }),
  ).toBe(1);
  await auth(request(app).put(`${path}/me`), member)
    .send({ rating: 3, comment: 'Level approach' })
    .expect(200);

  const anonymous = (await request(app).get(path).expect(200)).body;
  expect(anonymous.ownReview).toBeNull();
  expect(anonymous.reviews).toEqual([
    {
      id: expect.any(String),
      author: 'Reviewer',
      rating: 3,
      comment: 'Level approach',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    },
  ]);
  const signedIn = (await auth(request(app).get(path), member).expect(200))
    .body;
  expect(signedIn.ownReview).toEqual(anonymous.reviews[0]);
  await auth(request(app).delete(`${path}/me`), outsider).expect(204);
  expect(await Review.countDocuments({ place: verified._id })).toBe(1);
  await auth(request(app).delete(`${path}/me`), member).expect(204);
  expect(await Review.countDocuments({ place: verified._id })).toBe(0);
});

test('saved places are idempotent, private and limited to verified listings', async () => {
  const path = `/api/v1/me/favourites/${verified.id}`;
  await request(app).get('/api/v1/me/favourites').expect(401);
  await auth(request(app).get(path), member).expect(200, { saved: false });
  await auth(
    request(app).put(`/api/v1/me/favourites/${pending.id}`),
    member,
  ).expect(404);
  await Promise.all(
    Array.from({ length: 2 }, () =>
      auth(request(app).put(path), member).expect(200, { saved: true }),
    ),
  );
  expect(
    await Favourite.countDocuments({ user: member._id, place: verified._id }),
  ).toBe(1);
  const list = (
    await auth(request(app).get('/api/v1/me/favourites'), member).expect(200)
  ).body;
  expect(list.favourites).toHaveLength(1);
  expect(list.favourites[0]).toEqual({
    place: expect.objectContaining({ id: verified.id }),
    savedAt: expect.any(String),
  });
  expect(list.favourites[0].place).not.toHaveProperty('submittedBy');
  await auth(request(app).get(path), outsider).expect(200, { saved: false });
  await auth(request(app).delete(path), outsider).expect(200, { saved: false });
  await auth(request(app).get(path), member).expect(200, { saved: true });
  await auth(request(app).delete(path), member).expect(200, { saved: false });
  await auth(request(app).delete(path), member).expect(200, { saved: false });
});

test('own review reads require authentication and return only the caller’s review', async () => {
  const [place, rejected] = await Place.create([
    { ...fixture, status: 'verified' },
    { ...fixture, status: 'rejected' },
  ]);
  const ownReviewPath = (placeId) => `/api/v1/places/${placeId}/reviews/me`;
  const path = ownReviewPath(place.id);

  await request(app).get(path).expect('Cache-Control', 'no-store').expect(401);
  for (const hiddenId of [
    pending.id,
    rejected.id,
    new mongoose.Types.ObjectId(),
  ]) {
    await auth(request(app).get(ownReviewPath(hiddenId)), member).expect(404);
  }
  await auth(request(app).get(ownReviewPath('invalid-id')), member).expect(400);
  const firstReview = (
    await auth(request(app).put(path), member)
      .send({ rating: 4, comment: 'Ramp at the main entrance.' })
      .expect(200)
  ).body;

  await auth(request(app).get(path), outsider)
    .expect('Cache-Control', 'no-store')
    .expect(200, { review: null });
  const secondReview = (
    await auth(request(app).put(path), outsider).send({ rating: 5 }).expect(200)
  ).body;
  await auth(request(app).get(path), member)
    .expect('Cache-Control', 'no-store')
    .expect(200, firstReview);
  await auth(request(app).get(path), outsider).expect(200, secondReview);
});

test('review saves enforce 500 trimmed characters and preserve older long comments on reads', async () => {
  const place = await Place.create({ ...fixture, status: 'verified' });
  const path = `/api/v1/places/${place.id}/reviews/me`;
  const comment = 'A'.repeat(500);
  const longer = comment + 'B';
  const createdAt = new Date('2025-01-01T00:00:00.000Z');
  const fields = {
    user: member._id,
    place: place._id,
    rating: 4,
    comment: longer,
    createdAt,
    updatedAt: createdAt,
  };
  const legacyCheck = new Review(fields);
  await expect(legacyCheck.validate()).rejects.toHaveProperty(
    'errors.comment.kind',
    'maxlength',
  );
  await Review.collection.insertOne(fields);
  const before = await auth(request(app).get(path), member).expect(200);
  expect(before.body.review.comment).toBe(longer);

  await auth(request(app).put(path), member)
    .send({ rating: 5, comment: longer })
    .expect(400);
  await auth(request(app).get(path), member).expect(200, before.body);

  const saved = await auth(request(app).put(path), member)
    .send({ rating: 5, comment: `  ${comment}\n` })
    .expect(200);
  expect(saved.body.review.comment).toBe(comment);
  await auth(request(app).get(path), member).expect(200, saved.body);
});

test('review pages have a stable ID tie-break and bounded page metadata', async () => {
  const place = await Place.create({ ...fixture, status: 'verified' });
  const createdAt = new Date('2025-01-01T00:00:00.000Z');
  const entries = await Review.insertMany(
    [member, outsider, admin].map((user) => ({
      user: user._id,
      place: place._id,
      rating: 4,
      createdAt,
    })),
  );
  const [first, middle, last] = entries
    .map(({ id }) => id)
    .sort()
    .reverse();
  const path = `/api/v1/places/${place.id}/reviews`;
  await request(app).get(`${path}?limit=51`).expect(400);
  const page = (await request(app).get(`${path}?limit=2`).expect(200)).body;
  expect(page.reviews.map(({ id }) => id)).toEqual([first, middle]);
  expect(page.meta).toEqual({ page: 1, limit: 2, hasNextPage: true });
  const next = (
    await auth(request(app).get(`${path}?page=2&limit=2`), admin).expect(200)
  ).body;
  expect(next.reviews.map(({ id }) => id)).toEqual([last]);
  expect(next.ownReview.id).toBe(entries[2].id);
  expect(next.meta).toEqual({ page: 2, limit: 2, hasNextPage: false });
  const empty = (await request(app).get(`${path}?page=3&limit=2`).expect(200))
    .body;
  expect(empty.reviews).toEqual([]);
  expect(empty.meta).toEqual({ page: 3, limit: 2, hasNextPage: false });
});

test('saved place pages exclude hidden venues before applying stable page boundaries', async () => {
  const places = await Place.create(
    [
      'First fictional venue',
      'Second fictional venue',
      'Third fictional venue',
    ].map((name) => ({ ...fixture, name, status: 'verified' })),
  );
  const createdAt = new Date('2025-01-01T00:00:00.000Z');
  const entries = await Favourite.insertMany(
    [...places, pending].map((place) => ({
      user: admin._id,
      place: place._id,
      createdAt,
    })),
  );
  const [first, middle, last] = entries
    .slice(0, places.length)
    .sort((left, right) => right.id.localeCompare(left.id))
    .map((entry) => String(entry.place));
  const path = '/api/v1/me/favourites';
  await auth(request(app).get(`${path}?limit=51`), admin).expect(400);
  const page = (
    await auth(request(app).get(`${path}?limit=2`), admin).expect(200)
  ).body;
  expect(page.favourites.map(({ place }) => place.id)).toEqual([first, middle]);
  expect(page.meta).toEqual({ page: 1, limit: 2, hasNextPage: true });
  const next = (
    await auth(request(app).get(`${path}?page=2&limit=2`), admin).expect(200)
  ).body;
  expect(next.favourites.map(({ place }) => place.id)).toEqual([last]);
  expect(next.meta).toEqual({ page: 2, limit: 2, hasNextPage: false });
  const empty = (
    await auth(request(app).get(`${path}?page=3&limit=2`), admin).expect(200)
  ).body;
  expect(empty.favourites).toEqual([]);
  expect(empty.meta).toEqual({ page: 3, limit: 2, hasNextPage: false });
});

test('nearby accepts the canonical keys, deduplicates filters and bounds the raw input', async () => {
  const search = (requiredFeatures) =>
    request(app)
      .post('/api/v1/places/nearby')
      .send({ ...origin, requiredFeatures });
  const result = (await search(['ramp', 'ramp']).expect(200)).body;
  expect(result.places.map(({ id }) => id)).toContain(verified.id);
  expect((await search(['wideDoorways']).expect(200)).body.places).toEqual([]);
  await search(Array(10).fill('ramp')).expect(400);
});

test('an account has its own nearby quota separate from other accounts and visitors', async () => {
  const search = () =>
    request(app)
      .post('/api/v1/places/nearby')
      .send({ ...origin, requiredFeatures: [] });
  for (let count = 0; count < 90; count += 1) {
    await auth(search(), member).expect(200);
  }
  await auth(search(), member).expect(429);
  await auth(search(), outsider).expect(200);
  await search().expect(200);
}, 15_000);

test('moderation cursor survives removal of its boundary row and orders equal timestamps by ID', async () => {
  const createdAt = new Date('2020-01-01T00:00:00.000Z');
  const [first, next] = await Place.insertMany([
    { ...fixture, name: 'First pending venue', status: 'pending', createdAt },
    { ...fixture, name: 'Next pending venue', status: 'pending', createdAt },
  ]);
  const queue = '/api/v1/admin/submissions';
  const page = (
    await auth(request(app).get(`${queue}?cursor=start&limit=1`), admin).expect(
      200,
    )
  ).body;
  expect(page.submissions.map(({ id }) => id)).toEqual([first.id]);
  expect(page.meta.nextCursor).toEqual(expect.any(String));
  await auth(request(app).patch(`${queue}/${first.id}`), admin)
    .send({ decision: 'approve' })
    .expect(200);
  const second = (
    await auth(
      request(app).get(
        `${queue}?cursor=${encodeURIComponent(page.meta.nextCursor)}&limit=1`,
      ),
      admin,
    ).expect(200)
  ).body;
  expect(second.submissions.map(({ id }) => id)).toEqual([next.id]);
  await auth(request(app).get(`${queue}?cursor=invalid`), admin).expect(400);
});
