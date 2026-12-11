import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/models/User.js';

const dbName = `accessable_auth_test_${randomUUID().replaceAll('-', '')}`;
const jwtSecret = randomUUID();
const password = 'Disposable-test-passphrase';
let app;

beforeAll(async () => {
  if (!process.env.MONGODB_TEST_URI) {
    throw new Error('Set MONGODB_TEST_URI to a disposable MongoDB instance.');
  }
  await mongoose.connect(process.env.MONGODB_TEST_URI, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  });
  await User.init();
});

beforeEach(() => {
  app = createApp({ jwtSecret });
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

function register(email) {
  return request(app).post('/api/v1/auth/register').send({
    name: 'Integration test member',
    email,
    password,
  });
}

function bearer(call, token) {
  return call.set('Authorization', `Bearer ${token}`);
}

test('registration stores a hash in MongoDB and login authenticates the persisted account', async () => {
  const email = 'registration@example.test';
  const created = await register('  REGISTRATION@example.test  ')
    .expect('Cache-Control', 'no-store')
    .expect(201);
  expect(created.body.user).toMatchObject({ email, role: 'user' });
  expect(created.body.user).not.toHaveProperty('passwordHash');

  const stored = await User.findOne({ email }).select('+passwordHash');
  expect(stored.id).toBe(created.body.user.id);
  expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);

  await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'Incorrect test passphrase' })
    .expect(401);
  const loggedIn = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect('Cache-Control', 'no-store')
    .expect(200);
  expect(loggedIn.body.user).toEqual(created.body.user);
  await bearer(
    request(app).get('/api/v1/me'),
    loggedIn.body.accessToken,
  ).expect(200, { user: created.body.user });
});

test('the real unique email index permits only one concurrent normalized registration', async () => {
  const email = 'duplicate@example.test';
  const responses = await Promise.all([
    register(email),
    register('  DUPLICATE@example.test  '),
  ]);
  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect(await User.countDocuments({ email })).toBe(1);
  expect(responses.find(({ status }) => status === 409).body).toEqual({
    error: { message: 'That email address is already registered.' },
  });
});

test('protected routes reject invalid and expired tokens and use the live account role', async () => {
  const created = await register('role-check@example.test').expect(201);
  const { accessToken, user } = created.body;
  const profile = () => request(app).get('/api/v1/me');
  const queue = () =>
    bearer(request(app).get('/api/v1/admin/submissions'), accessToken);
  const expired = jwt.sign({}, jwtSecret, {
    algorithm: 'HS256',
    issuer: 'accessable-api',
    audience: 'accessable-client',
    subject: user.id,
    expiresIn: -1,
  });

  for (const token of ['invalid-token', expired]) {
    await bearer(profile(), token)
      .expect('WWW-Authenticate', 'Bearer')
      .expect('Cache-Control', 'no-store')
      .expect(401);
  }
  await bearer(profile(), accessToken).expect(200);
  await queue().expect(403);
  await User.updateOne({ _id: user.id }, { $set: { role: 'admin' } });
  await queue().expect(200);
  await User.updateOne({ _id: user.id }, { $set: { role: 'user' } });
  await queue().expect(403);
});
