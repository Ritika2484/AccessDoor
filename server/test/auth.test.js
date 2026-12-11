import { jest } from '@jest/globals';
import argon2 from 'argon2';
import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  authenticate,
  authorizeRoles,
} from '../src/middleware/authenticate.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { User } from '../src/models/User.js';
import { issueAccessToken } from '../src/services/accessTokens.js';

const jwtSecret = 'AccessAble-tests-only-secret-for-signing';
const authPath = '/api/v1/auth';
const account = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'Test-passphrase-123',
};
let app;

beforeEach(() => {
  app = createApp({ jwtSecret });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function loginLookup(user) {
  const select = jest.fn().mockResolvedValue(user);
  jest.spyOn(User, 'findOne').mockReturnValue({ select });
  return select;
}

test('registers a normalized user, hashes the password and returns a usable token', async () => {
  const create = jest
    .spyOn(User, 'create')
    .mockImplementation(async (fields) => {
      const user = new User(fields);
      await user.validate();
      return user;
    });

  const response = await request(app)
    .post(`${authPath}/register`)
    .send({ ...account, email: '  TEST@EXAMPLE.COM  ' })
    .expect('Cache-Control', 'no-store')
    .expect(201);

  expect(response.body.user).toMatchObject({
    email: account.email,
    role: 'user',
    accessibilityPreferences: [],
  });
  expect(response.body.user).not.toHaveProperty('passwordHash');
  const [{ passwordHash }] = create.mock.calls[0];
  expect(bcrypt.getRounds(passwordHash)).toBe(12);
  expect(await bcrypt.compare(account.password, passwordHash)).toBe(true);

  jest
    .spyOn(User, 'findById')
    .mockResolvedValue(await create.mock.results[0].value);
  await request(app)
    .get(`${authPath}/me`)
    .set('Authorization', `Bearer ${response.body.accessToken}`)
    .expect(200, { user: response.body.user });
  await request(app)
    .get('/api/v1/me')
    .set('Authorization', `Bearer ${response.body.accessToken}`)
    .expect('Cache-Control', 'no-store')
    .expect(200, { user: response.body.user });
});

test('maps MongoDB duplicate emails to a conflict', async () => {
  jest.spyOn(User, 'create').mockRejectedValue(
    Object.assign(new Error('duplicate'), {
      code: 11000,
      keyPattern: { email: 1 },
    }),
  );

  await request(app)
    .post(`${authPath}/register`)
    .send(account)
    .expect(409, {
      error: { message: 'That email address is already registered.' },
    });
});

test.each([
  { reason: 'an administrator role', input: { role: 'admin' } },
  {
    reason: 'a password over 72 UTF-8 bytes',
    input: { password: 'é'.repeat(37) },
  },
])(
  'rejects registration with $reason before writing the account',
  async ({ input }) => {
    const create = jest.spyOn(User, 'create');
    await request(app)
      .post(`${authPath}/register`)
      .send({ ...account, ...input })
      .expect(400);
    expect(create).not.toHaveBeenCalled();
  },
);

test('returns the same error for an incorrect password and a missing account', async () => {
  const passwordHash = await bcrypt.hash(account.password, 4);
  const select = loginLookup(new User({ ...account, passwordHash }));

  const body = { email: account.email, password: 'incorrect password' };
  const expected = { error: { message: 'Invalid email or password.' } };
  await request(app).post(`${authPath}/login`).send(body).expect(401, expected);
  select.mockResolvedValue(null);
  await request(app).post(`${authPath}/login`).send(body).expect(401, expected);
  expect(select).toHaveBeenCalledWith('+passwordHash');
});

test('rejects a bcrypt password with extra bytes past the bcrypt comparison limit', async () => {
  const password = 'a'.repeat(72);
  const passwordHash = await bcrypt.hash(password, 4);
  loginLookup(new User({ ...account, passwordHash }));

  await request(app)
    .post(`${authPath}/login`)
    .send({ email: account.email, password: `${password}b` })
    .expect(401);
});

test('logs in with a bcrypt password and only returns public user fields', async () => {
  const passwordHash = await bcrypt.hash(account.password, 4);
  loginLookup(new User({ ...account, passwordHash }));

  const response = await request(app)
    .post(`${authPath}/login`)
    .send({ email: account.email, password: account.password })
    .expect(200);
  expect(response.body.accessToken).toEqual(expect.any(String));
  expect(response.body.user).not.toHaveProperty('passwordHash');
});

test.each([false, true])(
  'keeps legacy accounts usable with a long password set to %s',
  async (longPassword) => {
    const password = longPassword ? 'a'.repeat(73) : account.password;
    const passwordHash = await argon2.hash(password);
    const user = new User({ ...account, passwordHash });
    loginLookup(user);
    const updateOne = jest
      .spyOn(User, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 });

    await request(app)
      .post(`${authPath}/login`)
      .send({ email: account.email, password })
      .expect(200);
    if (longPassword) {
      expect(updateOne).not.toHaveBeenCalled();
    } else {
      const [filter, update] = updateOne.mock.calls[0];
      expect(filter).toEqual({ _id: user._id, passwordHash });
      expect(await bcrypt.compare(password, update.$set.passwordHash)).toBe(
        true,
      );
    }
  },
);

test('requires authentication for both profile routes', async () => {
  await request(app)
    .get(`${authPath}/me`)
    .expect('WWW-Authenticate', 'Bearer')
    .expect(401);
  await request(app)
    .patch(`${authPath}/me/preferences`)
    .send({ accessibilityPreferences: [] })
    .expect(401);
});

test('rejects malformed, expired, and wrong-audience tokens before querying MongoDB', async () => {
  const lookup = jest.spyOn(User, 'findById');
  const sign = (options) =>
    jwt.sign({}, jwtSecret, {
      subject: '000000000000000000000001',
      issuer: 'accessable-api',
      audience: 'accessable-client',
      expiresIn: '15m',
      ...options,
    });

  for (const token of [
    'invalid-token',
    sign({ expiresIn: -1 }),
    sign({ audience: 'other-app' }),
  ]) {
    await request(app)
      .get(`${authPath}/me`)
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  }
  expect(lookup).not.toHaveBeenCalled();
});

test('uses the current database role for an administrator-only route', async () => {
  const user = new User(account);
  const token = issueAccessToken(user._id, jwtSecret);
  const lookup = jest.spyOn(User, 'findById').mockResolvedValue(user);
  const adminApp = express();
  adminApp.locals.jwtSecret = jwtSecret;
  adminApp.get(
    '/admin',
    authenticate,
    authorizeRoles('admin'),
    (_request, response) => response.sendStatus(204),
  );
  adminApp.use(errorHandler);

  const adminRequest = () =>
    request(adminApp).get('/admin').set('Authorization', `Bearer ${token}`);
  await adminRequest().expect(403);
  user.role = 'admin';
  await adminRequest().expect(204);
  lookup.mockResolvedValue(null);
  await adminRequest().expect(401);
});

test('validates and updates only the signed-in user’s accessibility preferences', async () => {
  const user = new User(account);
  const token = issueAccessToken(user._id, jwtSecret);
  jest.spyOn(User, 'findById').mockResolvedValue(user);
  const update = jest
    .spyOn(User, 'findByIdAndUpdate')
    .mockImplementation(async (_id, fields) => {
      user.accessibilityPreferences = fields.$set.accessibilityPreferences;
      return user;
    });
  const patch = () =>
    request(app)
      .patch(`${authPath}/me/preferences`)
      .set('Authorization', `Bearer ${token}`);

  await patch()
    .send({ accessibilityPreferences: ['ramp', 'ramp'] })
    .expect(400);
  await patch()
    .send({ accessibilityPreferences: ['ramp'], role: 'admin' })
    .expect(400);
  const preferences = ['ramp', 'accessibleRestroom'];
  const response = await patch()
    .send({ accessibilityPreferences: preferences })
    .expect(200);
  expect(response.body.user.accessibilityPreferences).toEqual(preferences);
  expect(response.body.user).not.toHaveProperty('preferredFeatures');
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith(
    user._id,
    { $set: { accessibilityPreferences: preferences } },
    { returnDocument: 'after', runValidators: true },
  );
});

test('replaces the caller’s preferred features and exposes the same stored values through the alias', async () => {
  const user = new User({
    ...account,
    accessibilityPreferences: ['accessibleSeating'],
  });
  expect(user.preferredFeatures).toEqual(['accessibleSeating']);
  jest.spyOn(User, 'findById').mockResolvedValue(user);
  const update = jest
    .spyOn(User, 'findByIdAndUpdate')
    .mockImplementation(async (_id, fields) => {
      user.preferredFeatures = fields.$set.accessibilityPreferences;
      return user;
    });
  const path = '/api/v1/me/preferences';
  const token = issueAccessToken(user._id, jwtSecret);
  const put = () =>
    request(app).put(path).set('Authorization', `Bearer ${token}`);

  await request(app)
    .put(path)
    .send({ preferredFeatures: [] })
    .expect('Cache-Control', 'no-store')
    .expect(401);
  for (const body of [
    { preferredFeatures: ['invalid'] },
    { preferredFeatures: ['accessibleSeating'] },
    { preferredFeatures: ['ramp'], userId: String(new User()._id) },
    { accessibilityPreferences: ['ramp'] },
  ]) {
    await put().send(body).expect('Cache-Control', 'no-store').expect(400);
  }
  expect(update).not.toHaveBeenCalled();

  const result = await put()
    .send({ preferredFeatures: ['ramp', 'ramp', 'hearingLoop'] })
    .expect('Cache-Control', 'no-store')
    .expect(200);
  expect(result.body.user).toMatchObject({
    id: String(user._id),
    preferredFeatures: ['ramp', 'hearingLoop'],
    accessibilityPreferences: ['ramp', 'hearingLoop'],
  });
  expect(result.body.user).not.toHaveProperty('passwordHash');
  expect(update).toHaveBeenCalledWith(
    user._id,
    { $set: { accessibilityPreferences: ['ramp', 'hearingLoop'] } },
    { returnDocument: 'after', runValidators: true },
  );
  expect(user.toObject()).not.toHaveProperty('preferredFeatures');

  const cleared = await put().send({ preferredFeatures: [] }).expect(200);
  expect(cleared.body.user.preferredFeatures).toEqual([]);
  expect(user.accessibilityPreferences).toEqual([]);
});

test('rate limits registration and login together', async () => {
  for (let attempt = 0; attempt < 10; attempt++) {
    await request(app).post(`${authPath}/register`).send({}).expect(400);
  }
  await request(app)
    .post(`${authPath}/login`)
    .send({})
    .expect('Retry-After', /^\d+$/)
    .expect(429, {
      error: { message: 'Too many authentication attempts. Try again later.' },
    });
});

test('keeps the health endpoint available without authentication configuration', async () => {
  const unconfiguredApp = createApp();
  await request(unconfiguredApp).get('/api/v1/health').expect(200);
  await request(unconfiguredApp)
    .post(`${authPath}/register`)
    .send(account)
    .expect(503);
});
