import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

const html = '<!doctype html><title>AccessAble</title><div id="root"></div>';
let frontendDirectory;
let app;

beforeAll(async () => {
  frontendDirectory = await mkdtemp(join(tmpdir(), 'accessable-static-test-'));
  await mkdir(join(frontendDirectory, 'assets'));
  await writeFile(join(frontendDirectory, 'index.html'), html);
  await writeFile(
    join(frontendDirectory, 'assets', 'index-testhash.js'),
    'export {};',
  );
  app = createApp({ frontendDirectory });
});

afterAll(async () => {
  if (frontendDirectory)
    await rm(frontendDirectory, { recursive: true, force: true });
});

test('serves the React shell at the root and on direct navigations', async () => {
  for (const path of ['/', '/explore', '/places/000000000000000000000001']) {
    await request(app)
      .get(path)
      .accept('html')
      .expect('Content-Type', /text\/html/)
      .expect('Cache-Control', 'no-cache')
      .expect(200, html);
  }
  await request(app).head('/explore').accept('html').expect(200);
  await request(app)
    .get('/assets/index-testhash.js')
    .expect('Content-Type', /javascript/)
    .expect('Cache-Control', 'public, max-age=31536000, immutable')
    .expect(200, 'export {};');
});

test('keeps the API, missing assets, and non-navigation requests out of the SPA fallback', async () => {
  await request(app)
    .get('/api/v1/health')
    .accept('html')
    .expect('Content-Type', /application\/json/)
    .expect(200, { status: 'ok', service: 'AccessAble' });
  for (const path of [
    '/api/v1/missing',
    '/api/other',
    '/API/MISSING',
    '/assets/missing',
    '/images/missing.jpg',
    '/missing.css',
  ]) {
    await request(app)
      .get(path)
      .accept('html')
      .expect(404, { error: { message: 'Not Found' } });
  }
  await request(app).get('/explore').accept('json').expect(404);
  await request(app).post('/explore').accept('html').expect(404);
});

test('sets production security headers and honors forwarded HTTPS from a configured proxy', async () => {
  const direct = await request(app)
    .get('/')
    .set('X-Forwarded-Proto', 'https')
    .expect('Content-Security-Policy', /frame-ancestors 'none'/)
    .expect('X-Content-Type-Options', 'nosniff')
    .expect('Permissions-Policy', 'geolocation=(self)')
    .expect(200);
  expect(direct.headers).not.toHaveProperty('x-powered-by');
  expect(direct.headers).not.toHaveProperty('strict-transport-security');

  const behindProxy = createApp({ frontendDirectory, trustProxy: 1 });
  await request(behindProxy)
    .get('/')
    .set('X-Forwarded-Proto', 'https')
    .expect('Strict-Transport-Security', 'max-age=31536000')
    .expect(200);
});
