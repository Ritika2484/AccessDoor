import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Place } from '../../src/models/Place.js';
import { User } from '../../src/models/User.js';
import { issueAccessToken } from '../../src/services/accessTokens.js';

const dbName = `accessable_submissions_test_${randomUUID().replaceAll('-', '')}`;
const jwtSecret = 'test-only-submission-moderation-signing-key';
const api = '/api/v1';
const app = createApp({ jwtSecret });
const observations = {
  name: 'Harbor Hall Cafe',
  category: 'cafe',
  address: 'Fictional test address, Bengaluru',
  description: 'The north entrance has a permanent ramp.',
  lat: 12.9716,
  lng: 77.5946,
  accessibility: { ramp: 'available', accessibleRestroom: 'unknown' },
};
const rejectionReason =
  'Please identify the entrance where the ramp is located.';
let contributor;
let otherContributor;
let admin;
let secondAdmin;

function bearer(user) {
  return `Bearer ${issueAccessToken(user._id, jwtSecret)}`;
}

function submit(user, body = observations) {
  return request(app)
    .post(`${api}/places`)
    .set('Authorization', bearer(user))
    .send(body);
}

function history(user, query = '') {
  return request(app)
    .get(`${api}/me/submissions${query}`)
    .set('Authorization', bearer(user));
}

function queue(user, query = '') {
  return request(app)
    .get(`${api}/admin/submissions${query}`)
    .set('Authorization', bearer(user));
}

function decide(user, placeId, body) {
  return request(app)
    .patch(`${api}/admin/submissions/${placeId}`)
    .set('Authorization', bearer(user))
    .send(body);
}

function nearby() {
  return request(app)
    .post(`${api}/places/nearby`)
    .send({
      lat: observations.lat,
      lng: observations.lng,
      requiredFeatures: ['ramp'],
    });
}

function storedPlace(fields = {}) {
  return {
    name: observations.name,
    category: observations.category,
    address: observations.address,
    location: {
      type: 'Point',
      coordinates: [observations.lng, observations.lat],
    },
    ...fields,
  };
}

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
  const passwordHash = await bcrypt.hash('disposable-test-account-password', 4);
  [contributor, otherContributor, admin, secondAdmin] = await User.create([
    { name: 'First Contributor', email: 'first@example.invalid', passwordHash },
    { name: 'Other Contributor', email: 'other@example.invalid', passwordHash },
    {
      name: 'First Moderator',
      email: 'moderator@example.invalid',
      passwordHash,
      role: 'admin',
    },
    {
      name: 'Second Moderator',
      email: 'another@example.invalid',
      passwordHash,
      role: 'admin',
    },
  ]);
}, 15_000);

beforeEach(async () => {
  await Place.deleteMany({});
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

test('derives ownership and pending status, rejecting forged submission fields and invalid observations', async () => {
  await request(app).post(`${api}/places`).send(observations).expect(401);
  const invalidFields = [
    { role: 'admin' },
    { status: 'verified' },
    { submittedBy: String(otherContributor._id) },
    { moderatedBy: String(admin._id) },
    { moderatedAt: new Date().toISOString() },
    { rejectionReason },
    { lat: 91 },
    { accessibility: { ramp: true } },
  ];
  for (const input of invalidFields) {
    await submit(contributor, { ...observations, ...input }).expect(400);
  }
  expect(await Place.countDocuments()).toBe(0);

  const { body } = await submit(contributor)
    .expect('Cache-Control', 'no-store')
    .expect(201);
  const { submission } = body;
  expect(submission).toMatchObject({
    submittedBy: String(contributor._id),
    status: 'pending',
    rejectionReason: null,
    moderatedBy: null,
    moderatedAt: null,
    location: {
      type: 'Point',
      coordinates: [observations.lng, observations.lat],
    },
    accessibility: {
      ramp: 'available',
      accessibleRestroom: 'unknown',
      hearingLoop: 'unknown',
    },
  });
  const stored = await Place.findById(submission.id).lean();
  expect(stored.submittedBy).toEqual(contributor._id);
  expect(stored.status).toBe('pending');
});

test('limits history to the signed-in contributor and preserves legacy ownership', async () => {
  await request(app).get(`${api}/me/submissions`).expect(401);
  const mine = (await submit(contributor).expect(201)).body.submission;
  const other = (await submit(otherContributor).expect(201)).body.submission;
  const legacy = await Place.create(
    storedPlace({
      createdBy: contributor._id,
      status: 'rejected',
      rejectionReason,
    }),
  );
  const differentOwner = await Place.create(
    storedPlace({
      submittedBy: otherContributor._id,
      createdBy: contributor._id,
    }),
  );

  const own = (
    await history(contributor).expect('Cache-Control', 'no-store').expect(200)
  ).body.submissions;
  expect(own.map(({ id }) => id).sort()).toEqual(
    [mine.id, String(legacy._id)].sort(),
  );
  expect(own.find(({ id }) => id === String(legacy._id))).toMatchObject({
    submittedBy: String(contributor._id),
    status: 'rejected',
    rejectionReason,
  });
  const theirs = (await history(otherContributor).expect(200)).body.submissions;
  expect(theirs.map(({ id }) => id).sort()).toEqual(
    [other.id, String(differentOwner._id)].sort(),
  );
  await history(contributor, `?submittedBy=${otherContributor._id}`).expect(
    400,
  );
});

test('requires administrator privileges on both moderation routes', async () => {
  const { id } = (await submit(contributor).expect(201)).body.submission;
  await request(app).get(`${api}/admin/submissions`).expect(401);
  await request(app)
    .patch(`${api}/admin/submissions/${id}`)
    .send({ decision: 'approve' })
    .expect(401);
  await queue(contributor).expect(403);
  await decide(contributor, id, { decision: 'approve' }).expect(403);
  expect((await Place.findById(id)).status).toBe('pending');
});

test('pages the pending-only queue in submission order', async () => {
  const first = (await submit(contributor).expect(201)).body.submission;
  const second = (await submit(otherContributor).expect(201)).body.submission;
  await Place.create(storedPlace({ status: 'verified' }));
  await Place.create(storedPlace({ status: 'rejected' }));

  const pageOne = (await queue(admin, '?page=1&limit=1').expect(200)).body;
  const pageTwo = (await queue(admin, '?page=2&limit=1').expect(200)).body;
  expect(pageOne.submissions.map(({ id }) => id)).toEqual([first.id]);
  expect(pageOne.meta).toEqual({ page: 1, limit: 1, hasNextPage: true });
  expect(pageTwo.submissions.map(({ id }) => id)).toEqual([second.id]);
  expect(pageTwo.meta).toEqual({ page: 2, limit: 1, hasNextPage: false });
  await queue(admin, '?page=0').expect(400);
  await queue(admin, '?limit=51').expect(400);
});

test('keeps pending places private and publishes an approved submission with community verification metadata', async () => {
  const { id } = (await submit(contributor).expect(201)).body.submission;
  await request(app).get(`${api}/places/${id}`).expect(404);
  expect((await nearby().expect(200)).body.places).toEqual([]);
  expect((await queue(admin).expect(200)).body.submissions[0].id).toBe(id);

  const { submission } = (
    await decide(admin, id, { decision: 'approve' }).expect(200)
  ).body;
  expect(submission).toMatchObject({
    id,
    status: 'verified',
    moderatedBy: String(admin._id),
    moderatedAt: expect.any(String),
    rejectionReason: null,
  });
  expect((await queue(admin).expect(200)).body.submissions).toEqual([]);
  expect(
    (await history(contributor).expect(200)).body.submissions[0].status,
  ).toBe('verified');

  const detail = (await request(app).get(`${api}/places/${id}`).expect(200))
    .body;
  expect(detail.meta.verificationBasis).toBe('community_moderation');
  expect(detail.place).toMatchObject({
    id,
    name: observations.name,
    accessibility: { ramp: 'available' },
  });
  const nearResult = (await nearby().expect(200)).body;
  expect(nearResult.meta.verificationBasis).toBe('community_moderation');
  const { moderatedAt, ...publicFields } = detail.place;
  expect(moderatedAt).toBe(submission.moderatedAt);
  expect(nearResult.places).toEqual([{ ...publicFields, distanceMeters: 0 }]);
  for (const publicPlace of [detail.place, nearResult.places[0]]) {
    for (const field of [
      'submittedBy',
      'createdBy',
      'moderatedBy',
      'rejectionReason',
      'email',
      'resubmissionOf',
    ]) {
      expect(publicPlace).not.toHaveProperty(field);
    }
  }
});

test('requires a meaningful rejection reason and permits an owned correction as a new pending submission', async () => {
  const { id } = (await submit(contributor).expect(201)).body.submission;
  for (const reason of [undefined, '   ', 'Too short', '!!!!!!!!!!!!!!']) {
    await decide(admin, id, {
      decision: 'reject',
      rejectionReason: reason,
    }).expect(400);
  }

  const { submission } = (
    await decide(admin, id, { decision: 'reject', rejectionReason }).expect(200)
  ).body;
  expect(submission).toMatchObject({
    status: 'rejected',
    rejectionReason,
    moderatedBy: String(admin._id),
    moderatedAt: expect.any(String),
  });
  await request(app).get(`${api}/places/${id}`).expect(404);
  expect((await nearby().expect(200)).body.places).toEqual([]);
  expect(
    (await history(contributor).expect(200)).body.submissions[0],
  ).toMatchObject({ id, status: 'rejected', rejectionReason });

  await submit(otherContributor, {
    ...observations,
    resubmissionOf: id,
  }).expect(404);
  const corrected = (
    await submit(contributor, {
      ...observations,
      description:
        'The permanent ramp is at the signed north entrance off the side street.',
      resubmissionOf: id,
    }).expect(201)
  ).body.submission;
  expect(corrected.id).not.toBe(id);
  expect(corrected).toMatchObject({
    status: 'pending',
    resubmissionOf: id,
    rejectionReason: null,
  });
  const original = await Place.findById(id).lean();
  expect(original).toMatchObject({ status: 'rejected', rejectionReason });
  expect(
    (await queue(admin).expect(200)).body.submissions.map(
      ({ id: queuedId }) => queuedId,
    ),
  ).toEqual([corrected.id]);
});

test('warns about nearby similar names without blocking submissions or exposing other private entries', async () => {
  const verified = await Place.create(storedPlace({ status: 'verified' }));
  await Place.create(
    storedPlace({ name: 'Metro Bus Interchange', status: 'verified' }),
  );
  await Place.create(
    storedPlace({
      location: {
        type: 'Point',
        coordinates: [observations.lng + 0.05, observations.lat],
      },
      status: 'verified',
    }),
  );
  await Place.create(
    storedPlace({ submittedBy: otherContributor._id, status: 'pending' }),
  );
  await Place.create(
    storedPlace({ submittedBy: otherContributor._id, status: 'rejected' }),
  );

  const similar = { ...observations, name: 'Harbour Hall Cafe' };
  const first = (await submit(contributor, similar).expect(201)).body;
  expect(first.submission.status).toBe('pending');
  expect(first.duplicateWarnings).toEqual([
    { id: String(verified._id), name: observations.name, distanceMeters: 0 },
  ]);
  const second = (await submit(contributor, similar).expect(201)).body;
  expect(second.duplicateWarnings.map(({ id }) => id).sort()).toEqual(
    [String(verified._id), first.submission.id].sort(),
  );
});

test('records one concurrent decision and returns 409 to the other moderator', async () => {
  const { id } = (await submit(contributor).expect(201)).body.submission;
  const [approval, rejection] = await Promise.all([
    decide(admin, id, { decision: 'approve' }),
    decide(secondAdmin, id, { decision: 'reject', rejectionReason }),
  ]);
  expect([approval.status, rejection.status].sort()).toEqual([200, 409]);

  const approved = approval.status === 200;
  const winner = approved ? approval : rejection;
  const loser = approved ? rejection : approval;
  expect(loser.body.error.message).toBe(
    'Submission has already been moderated.',
  );
  expect(winner.body.submission).toMatchObject({
    status: approved ? 'verified' : 'rejected',
    moderatedBy: String(approved ? admin._id : secondAdmin._id),
    rejectionReason: approved ? null : rejectionReason,
  });
  await decide(admin, id, { decision: 'approve' }).expect(409);
  const stored = await Place.findById(id).lean();
  expect(stored.status).toBe(winner.body.submission.status);
  expect(String(stored.moderatedBy)).toBe(winner.body.submission.moderatedBy);
  expect(stored.moderatedAt.toISOString()).toBe(
    winner.body.submission.moderatedAt,
  );
  expect(stored.rejectionReason ?? null).toBe(
    winner.body.submission.rejectionReason,
  );
});

test('rejects invalid moderation payloads and distinguishes a missing submission', async () => {
  const { id } = (await submit(contributor).expect(201)).body.submission;
  await decide(admin, id, {
    decision: 'approve',
    moderatedBy: String(secondAdmin._id),
  }).expect(400);
  await decide(admin, id, { decision: 'verified' }).expect(400);
  await decide(admin, 'invalid-id', { decision: 'approve' }).expect(400);
  await decide(admin, String(new mongoose.Types.ObjectId()), {
    decision: 'approve',
  }).expect(404);
});
