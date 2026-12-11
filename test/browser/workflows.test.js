import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { createApp } from '../../server/src/app.js';
import {
  initializeModels,
  Place,
  User,
} from '../../server/src/models/index.js';
import { registerUser } from '../../server/src/services/authService.js';
import { demoOrigin } from '../../shared/placeCatalog.js';

const dbName = `accessable_browser_test_${randomUUID().replaceAll('-', '')}`;
const venueName = 'Fictional browser test library';
const contributorVenue = 'Fictional browser test park';
const password = randomUUID();
let api;
let web;
let browser;
let origin;
let reviewer;
let fixture;

before(async () => {
  assert(
    process.env.MONGODB_TEST_URI,
    'Set MONGODB_TEST_URI to a disposable MongoDB instance.',
  );
  await mongoose.connect(process.env.MONGODB_TEST_URI, {
    dbName,
    serverSelectionTimeoutMS: 5000,
  });
  await initializeModels();
  fixture = await Place.create({
    name: venueName,
    category: 'library',
    address: 'Fictional browser test address',
    location: { type: 'Point', coordinates: [demoOrigin.lng, demoOrigin.lat] },
    accessibility: { ramp: 'available', accessibleParking: 'unavailable' },
    status: 'verified',
  });
  await Place.collection.updateOne(
    { _id: fixture._id },
    { $unset: { 'accessibility.wideDoorways': '' } },
  );
  reviewer = await registerUser({
    name: 'Browser reviewer',
    email: 'reviewer@example.test',
    password,
  });
  await User.updateOne({ _id: reviewer._id }, { $set: { role: 'admin' } });
  api = createApp({ jwtSecret: randomUUID() }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  web = await preview({
    root: fileURLToPath(new URL('../../client/', import.meta.url)),
    logLevel: 'error',
    preview: {
      port: 0,
      host: '127.0.0.1',
      proxy: { '/api': { target: `http://127.0.0.1:${api.address().port}` } },
    },
  });
  origin = `http://127.0.0.1:${web.httpServer.address().port}`;
  browser = await chromium.launch({
    executablePath: process.env.CHROME_EXECUTABLE,
  });
});

after(async () => {
  try {
    await browser?.close();
    if (web) await promisify(web.httpServer.close).call(web.httpServer);
    if (api) await promisify(api.close).call(api);
  } finally {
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
  }
});

async function openPage(t, path) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  // Keep the tests independent of the external tile server.
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  );
  await page.goto(origin + path);
  return page;
}

function heading(page, name) {
  return page.getByRole('heading', { name, exact: true, level: 1 });
}

function apiResponse(page, method, path, matches = () => true) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      response.url() === origin + '/api/v1' + path &&
      matches(response.request()),
  );
}

async function register(page, name, email) {
  let readProfile = false;
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.url() === origin + '/api/v1/me')
      readProfile = true;
  });
  const response = apiResponse(page, 'POST', '/auth/register');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  assert.equal((await response).status(), 201);
  await heading(page, 'Your profile').waitFor();
  assert.equal(readProfile, false);
}

async function viewVenue(page, name) {
  await page
    .getByRole('link', { name: `View details for ${name}`, exact: true })
    .click();
  await heading(page, name).waitFor();
}

test('Explore uses the canonical nearby POST and opens verified place details', async (t) => {
  const page = await openPage(t, '/');
  const response = apiResponse(
    page,
    'POST',
    '/places/nearby',
    (request) => request.postDataJSON().radiusMeters === 5000,
  );
  await page
    .getByRole('link', { name: 'Explore Accessible Places', exact: true })
    .click();
  const nearby = await response;
  assert.equal(nearby.status(), 200);
  assert.deepEqual(nearby.request().postDataJSON(), {
    ...demoOrigin,
    radiusMeters: 5000,
    limit: 50,
    requiredFeatures: [],
  });
  await viewVenue(page, venueName);
  await page
    .locator('.place-status-list > div')
    .filter({ hasText: 'Wide doorways' })
    .getByText('Unknown', { exact: true })
    .waitFor();
  await page.getByText('No community reviews yet.', { exact: true }).waitFor();
});

test('a private submission becomes discoverable once approved from the moderation queue', async (t) => {
  const contributor = await openPage(t, '/register');
  await register(
    contributor,
    'Browser contributor',
    'contributor@example.test',
  );
  await contributor
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contribute', exact: true })
    .click();
  await contributor
    .getByLabel('Place name', { exact: true })
    .fill(contributorVenue);
  await contributor
    .getByLabel('Category', { exact: true })
    .selectOption('park');
  await contributor
    .getByLabel('Address', { exact: true })
    .fill('Fictional browser test address');
  await contributor
    .getByLabel('What did you observe?', { exact: true })
    .fill('The main entrance has a ramp.');
  await contributor
    .getByLabel('Latitude', { exact: true })
    .fill(String(demoOrigin.lat));
  await contributor
    .getByLabel('Longitude', { exact: true })
    .fill(String(demoOrigin.lng));
  const submissionResponse = apiResponse(contributor, 'POST', '/places');
  await contributor
    .getByRole('button', { name: 'Submit for review', exact: true })
    .click();
  const submitted = await submissionResponse;
  assert.equal(submitted.status(), 201);
  const { submission } = await submitted.json();
  assert.equal(submission.status, 'pending');
  assert.equal(
    (await fetch(`${origin}/api/v1/places/${submission.id}`)).status,
    404,
  );

  const admin = await openPage(t, '/admin/submissions');
  const queue = apiResponse(admin, 'GET', '/admin/submissions?cursor=start');
  await admin.getByLabel('Email', { exact: true }).fill(reviewer.email);
  await admin.getByLabel('Password', { exact: true }).fill(password);
  await admin.getByRole('button', { name: 'Sign In', exact: true }).click();
  assert.equal((await queue).status(), 200);
  await admin
    .getByRole('button', { name: `Approve ${contributorVenue}`, exact: true })
    .click();
  const approval = apiResponse(
    admin,
    'PATCH',
    `/admin/submissions/${submission.id}`,
  );
  await admin
    .getByRole('dialog', { name: 'Approve submission' })
    .getByRole('button', { name: 'Approve submission', exact: true })
    .click();
  assert.equal((await approval).status(), 200);

  const visitor = await openPage(t, '/explore');
  await viewVenue(visitor, contributorVenue);
  await visitor.locator('main time').first().waitFor();
});

test('preferences, review edits and private saved places work through the UI', async (t) => {
  const page = await openPage(t, '/register');
  await register(page, 'Browser member', 'member@example.test');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const match = page.getByRole('region', {
    name: 'Accessibility match',
    exact: true,
  });

  async function openCompatibility() {
    const serverMatch = apiResponse(
      page,
      'GET',
      `/places/${fixture._id}/compatibility`,
    );
    await navigation
      .getByRole('link', { name: 'Explore', exact: true })
      .click();
    await viewVenue(page, venueName);
    const response = await serverMatch;
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['cache-control'], 'no-store');
    return response.json();
  }

  async function savePreferences(preferredFeatures) {
    const updated = apiResponse(page, 'PUT', '/me/preferences');
    await page
      .getByRole('button', { name: 'Save preferences', exact: true })
      .click();
    const response = await updated;
    assert.equal(response.status(), 200);
    assert.deepEqual(response.request().postDataJSON(), { preferredFeatures });
    assert.deepEqual(
      (await response.json()).user.preferredFeatures,
      preferredFeatures,
    );
    await page
      .getByText('Accessibility preferences saved.', { exact: true })
      .waitFor();
  }

  const noSelections = await openCompatibility();
  assert.equal(noSelections.totalSelected, 0);
  assert.equal(noSelections.scorePercent, null);
  await match
    .getByText('You haven’t set any accessibility preferences.', {
      exact: true,
    })
    .waitFor();
  await match
    .getByRole('link', { name: 'Set preferences', exact: true })
    .click();
  const options = page.getByRole('group', {
    name: 'Preferred accessibility features',
  });
  await options
    .getByRole('checkbox', { name: 'Wide doorways', exact: true })
    .check();
  assert.equal(await options.getByRole('checkbox').count(), 8);
  await savePreferences(['wideDoorways']);

  const unknown = await openCompatibility();
  assert.equal(unknown.totalSelected, 1);
  assert.equal(unknown.unknownCount, 1);
  assert.equal(unknown.scorePercent, null);
  await match
    .getByText(
      'All your selected features are currently unknown at this place.',
      { exact: true },
    )
    .waitFor();
  assert.equal(await match.getByText(/% confirmed match/).count(), 0);

  await navigation.getByRole('link', { name: 'Profile', exact: true }).click();
  for (const label of ['Ramp', 'Accessible parking']) {
    await page.getByRole('checkbox', { name: label, exact: true }).check();
  }
  await savePreferences(['wideDoorways', 'ramp', 'accessibleParking']);
  assert.equal((await openCompatibility()).scorePercent, 33);
  await match.getByText('33% confirmed match.', { exact: true }).waitFor();
  for (const [label, status] of [
    ['Ramp', 'Available'],
    ['Accessible parking', 'Unavailable'],
    ['Wide doorways', 'Unknown'],
  ]) {
    await match
      .locator('dl > div')
      .filter({ hasText: label })
      .getByText(status, { exact: true })
      .waitFor();
  }

  await page
    .getByRole('button', { name: 'Save this place', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'View saved places', exact: true })
    .click();
  await heading(page, 'Saved places').waitFor();
  await viewVenue(page, venueName);
  await page
    .getByRole('button', { name: 'Remove from saved places', exact: true })
    .click();
  await page
    .getByText('Place removed from saved places.', { exact: true })
    .waitFor();

  await page.getByLabel('Rating', { exact: true }).selectOption('5');
  const comment = page.getByLabel('Comment (optional)', { exact: true });
  assert.equal(await comment.getAttribute('maxlength'), '500');
  await page.getByText('Up to 500 characters.', { exact: true }).waitFor();
  await comment.fill('Ramp at the main entrance.');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await page
    .getByRole('heading', { name: 'Edit your review', exact: true })
    .waitFor();
  await page.getByLabel('Rating', { exact: true }).selectOption('4');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await page
    .locator('.community-review')
    .getByText('4 out of 5', { exact: true })
    .waitFor();
  await page
    .getByRole('button', { name: 'Delete my review', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Delete your review?' })
    .getByRole('button', { name: 'Delete review', exact: true })
    .click();
  await page.getByText('No community reviews yet.', { exact: true }).waitFor();
});
