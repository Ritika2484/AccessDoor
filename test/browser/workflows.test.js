import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { chromium } from 'playwright-core';
import { createApp } from '../../server/src/app.js';
import {
  Favourite,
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
let geocoder;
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
  geocoder = createServer((_request, response) => {
    response.end(
      JSON.stringify([
        {
          lat: '13.0716',
          lon: '77.5946',
          display_name: 'Example district, Bengaluru, Karnataka, India',
          address: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
        },
      ]),
    );
  }).listen(0, '127.0.0.1');
  await once(geocoder, 'listening');
  api = createApp({
    jwtSecret: randomUUID(),
    frontendDirectory: fileURLToPath(
      new URL('../../client/dist', import.meta.url),
    ),
    discoveryConfig: {
      nominatimUrl: `http://127.0.0.1:${geocoder.address().port}/`,
      userAgent: 'AccessAble browser test',
    },
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  origin = `http://127.0.0.1:${api.address().port}`;
  const ready = await fetch(`${origin}/api/v1/ready`);
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), {
    status: 'ready',
    service: 'AccessAble',
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_EXECUTABLE,
  });
});

after(async () => {
  try {
    await browser?.close();
    if (api) await promisify(api.close).call(api);
    if (geocoder) await promisify(geocoder.close).call(geocoder);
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

async function openPage(t, path, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    ...options,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /Content Security Policy/i.test(message.text())
    ) {
      pageErrors.push(message.text().replace(/data:[^'"]+/g, 'embedded asset'));
    }
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(pageErrors, [], 'no uncaught application errors');
  });
  page.setDefaultTimeout(10_000);
  // The application and API stay real. Keep third-party tile traffic out of tests.
  await page.route(
    (url) => url.origin !== origin && /^https?:$/.test(url.protocol),
    (route) => route.abort(),
  );
  if (path) await page.goto(origin + path);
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
  const registered = await response;
  assert.equal(registered.status(), 201);
  await heading(page, 'Your profile').waitFor();
  assert.equal(readProfile, false);
  return (await registered.json()).user;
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
  const direct = await page.reload({ waitUntil: 'domcontentloaded' });
  assert.equal(direct.status(), 200);
  assert.match(direct.headers()['content-type'], /text\/html/);
  await heading(page, venueName).waitFor();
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
  assert.equal(
    await page
      .locator('html')
      .evaluate((root) => root.ownerDocument.activeElement.id),
    'venue-reviews-title',
    'focus returns to the reviews heading after the removal dialog closes',
  );
});

test(
  'Explore reports a pending search, retries a network failure, and shows real empty filter results',
  { timeout: 30_000 },
  async (t) => {
    const page = await openPage(t);
    let release;
    let notifySearch;
    let holdSearches = true;
    const interceptedSearch = new Promise((resolve) => {
      notifySearch = resolve;
    });
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(
      (url) => url.href === origin + '/api/v1/places/nearby',
      async (route) => {
        if (!holdSearches) return route.continue();
        notifySearch();
        await pending;
        return route.abort('failed');
      },
    );

    const results = page.getByRole('region', { name: 'Nearby place results' });
    try {
      await page.goto(origin + '/explore');
      await interceptedSearch;
      await results.waitFor();
      const status = page
        .getByRole('region', { name: 'Places nearby', exact: true })
        .getByRole('status');
      assert.equal(await status.textContent(), 'Searching…');
      assert.equal(await results.getAttribute('aria-busy'), 'true');
    } finally {
      holdSearches = false;
      release();
    }
    await page
      .getByRole('alert')
      .filter({ hasText: 'Nearby places could not be loaded.' })
      .waitFor();

    const retry = apiResponse(page, 'POST', '/places/nearby');
    await page
      .getByRole('button', { name: 'Try again', exact: true })
      .press('Enter');
    assert.equal((await retry).status(), 200);
    const venue = page.getByRole('link', {
      name: `View details for ${venueName}`,
      exact: true,
    });
    await venue.waitFor();

    await page
      .getByRole('tab', { name: 'Location', exact: true })
      .press('ArrowRight');
    const filtersTab = page.getByRole('tab', { name: 'Filters', exact: true });
    assert.equal(await filtersTab.getAttribute('aria-selected'), 'true');
    assert.equal(
      await filtersTab.evaluate(
        (tab) => tab === tab.ownerDocument.activeElement,
      ),
      true,
    );
    const filters = page.getByRole('tabpanel', { name: 'Filters' });
    await filters
      .getByLabel('Place category', { exact: true })
      .selectOption('library');
    await filters
      .getByRole('checkbox', { name: 'Wide doorways', exact: true })
      .press('Space');
    const filtered = apiResponse(page, 'POST', '/places/nearby');
    await filters
      .getByRole('button', { name: 'Apply filters', exact: true })
      .press('Enter');
    const response = await filtered;
    assert.equal(response.status(), 200);
    assert.equal(response.request().postDataJSON().category, 'library');
    assert.deepEqual(response.request().postDataJSON().requiredFeatures, [
      'wideDoorways',
    ]);
    assert.deepEqual((await response.json()).places, []);
    await page
      .getByRole('heading', {
        name: 'No places match all your selected accessibility requirements.',
        exact: true,
      })
      .waitFor();
    assert.equal(await venue.count(), 0);
  },
);

test('Explore remains usable with denied geolocation and failed tiles on mobile, tablet and desktop', async (t) => {
  const page = await openPage(t, undefined, {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.send('Browser.setPermission', {
    permission: { name: 'geolocation' },
    setting: 'denied',
    origin,
    browserContextId: targetInfo.browserContextId,
  });

  let searches = 0;
  page.on('request', (request) => {
    if (request.url() === origin + '/api/v1/places/nearby') searches += 1;
  });
  await page.goto(origin + '/explore');
  const venue = page
    .getByRole('region', { name: 'Nearby place results' })
    .getByRole('link', {
      name: `View details for ${venueName}`,
      exact: true,
    });
  const map = page.getByRole('region', { name: 'Map', exact: true });
  await venue.waitFor();
  assert.equal(await map.isVisible(), false);
  assert.equal(searches, 1, 'production startup sends one nearby request');
  await page
    .getByRole('button', { name: 'Use my location', exact: true })
    .press('Enter');
  await page.getByText(/Location permission was denied/).waitFor();
  assert.equal(searches, 1, 'location denial leaves the current search intact');
  assert.equal(await venue.isVisible(), true);

  await page
    .getByRole('button', { name: `Show ${venueName} on map`, exact: true })
    .press('Enter');
  await map.waitFor();
  const mapToggle = page.getByRole('button', { name: 'Map', exact: true });
  const listToggle = page.getByRole('button', { name: 'List', exact: true });
  assert.equal(await mapToggle.getAttribute('aria-pressed'), 'true');
  assert.equal(
    await mapToggle.evaluate(
      (button) => button.ownerDocument.activeElement === button,
    ),
    true,
  );
  await map.getByText(/Some map tiles could not load/).waitFor();
  await map.getByRole('link', { name: 'OpenStreetMap', exact: true }).waitFor();
  await listToggle.press('Enter');
  await venue.waitFor();
  assert.equal(
    await page.locator('html').evaluate((root) => root.scrollWidth),
    390,
  );
  await page.getByRole('tab', { name: 'Filters', exact: true }).tap();
  await page.getByRole('tabpanel', { name: 'Filters' }).waitFor();
  assert.equal(
    await page.locator('html').evaluate((root) => root.scrollWidth),
    390,
  );
  await page.getByRole('tab', { name: 'Location', exact: true }).tap();

  await page.setViewportSize({ width: 768, height: 1024 });
  assert.equal(
    await page.locator('html').evaluate((root) => root.scrollWidth),
    768,
  );
  assert.equal(await venue.isVisible(), true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await map.waitFor();
  await venue.waitFor();
  assert.equal(await mapToggle.isVisible(), false);
  assert.equal(
    await page.locator('html').evaluate((root) => root.scrollWidth),
    1280,
  );
});

test('Location and Filters work in sequence, with separate global venue search and no geolocation access', async (t) => {
  const areaPlace = await Place.create({
    name: 'Example district browser venue',
    category: 'cafe',
    address: 'Fictional browser test address',
    location: { type: 'Point', coordinates: [77.5946, 13.0716] },
    status: 'verified',
  });
  t.after(() => Place.deleteOne({ _id: areaPlace._id }));
  const page = await openPage(t);
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.send('Browser.setPermission', {
    permission: { name: 'geolocation' },
    setting: 'denied',
    origin,
    browserContextId: targetInfo.browserContextId,
  });
  await page.goto(origin + '/explore');
  const locationPanel = page.getByRole('tabpanel', { name: 'Location' });
  const filtersPanel = page.getByRole('tabpanel', { name: 'Filters' });
  const locationResponse = apiResponse(page, 'POST', '/places/locations');
  let globalSearches = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/places/search')
      globalSearches += 1;
  });
  await locationPanel.waitFor();
  assert.equal(await filtersPanel.isVisible(), false);
  const input = page.getByRole('searchbox', {
    name: 'Search for a city, locality or address',
  });
  await input.fill('Example district');
  await input.press('Enter');
  assert.equal((await locationResponse).status(), 200);
  assert.equal(globalSearches, 0);
  const nearby = apiResponse(
    page,
    'POST',
    '/places/nearby',
    (request) => request.postDataJSON().lat === 13.0716,
  );
  await page
    .getByRole('button', {
      name: /Example district, Bengaluru, Karnataka, India/,
    })
    .click();
  assert.equal((await nearby).status(), 200);
  await filtersPanel.waitFor();
  assert.equal(await locationPanel.isVisible(), false);
  await page
    .getByRole('region', { name: 'Nearby place results' })
    .getByRole('link', {
      name: 'View details for Example district browser venue',
    })
    .waitFor();
  const map = page.getByRole('region', { name: 'Map', exact: true });
  const marker = map.locator(
    '.leaflet-marker-icon[title="Example district browser venue"]',
  );
  await marker.waitFor();
  const markerBounds = await marker.boundingBox();
  const mapBounds = await map.locator('.leaflet-container').boundingBox();
  assert(
    Math.abs(
      markerBounds.x +
        markerBounds.width / 2 -
        (mapBounds.x + mapBounds.width / 2),
    ) < 45,
  );
  assert(
    Math.abs(
      markerBounds.y +
        markerBounds.height -
        (mapBounds.y + mapBounds.height / 2),
    ) < 45,
  );
  assert.equal(
    await page.getByText(/Location permission was denied/).count(),
    0,
  );
  await filtersPanel
    .getByLabel('Place category', { exact: true })
    .selectOption('cafe');
  const radius = filtersPanel.getByRole('slider', { name: 'Search radius' });
  await radius.press('Home');
  await radius.press('ArrowRight');
  const filtered = apiResponse(
    page,
    'POST',
    '/places/nearby',
    (request) => request.postDataJSON().category === 'cafe',
  );
  await filtersPanel
    .getByRole('button', { name: 'Apply filters', exact: true })
    .click();
  const response = await filtered;
  assert.equal(response.status(), 200);
  assert.deepEqual(response.request().postDataJSON(), {
    lat: 13.0716,
    lng: 77.5946,
    radiusMeters: 1000,
    requiredFeatures: [],
    category: 'cafe',
    limit: 50,
  });
  assert.equal(globalSearches, 0);

  await filtersPanel
    .getByText('Search venues across all areas', { exact: true })
    .click();
  const venueInput = filtersPanel.getByRole('searchbox', {
    name: 'Venue name or address',
  });
  await venueInput.fill('Example district');
  await venueInput.press('Enter');
  await page
    .getByRole('region', { name: 'Venue search results' })
    .getByRole('link', {
      name: 'View details for Example district browser venue',
    })
    .waitFor();
  assert.equal(globalSearches, 1);
});

test('a failed hero image keeps an accessible fallback and a keyboard-operable Explore link', async (t) => {
  const page = await openPage(t);
  await page.route('**/images/hero-atrium.webp', (route) =>
    route.abort('failed'),
  );
  await page.goto(origin);
  await page
    .locator('.hero-image')
    .getByRole('img', { name: 'Image unavailable', exact: true })
    .waitFor();
  await page
    .getByRole('link', { name: 'Explore Accessible Places', exact: true })
    .press('Enter');
  await heading(page, 'Explore accessible places').waitFor();
  await page
    .getByRole('link', { name: `View details for ${venueName}`, exact: true })
    .waitFor();
});

test('keyboard focus stays in Saved Places after paging and removing the last entry on a page', async (t) => {
  const page = await openPage(t, '/register');
  const member = await register(page, 'Browser saver', 'saver@example.test');
  const places = await Place.insertMany(
    Array.from({ length: 21 }, (_, index) => ({
      name: `Fictional saved venue ${index + 1}`,
      category: 'library',
      address: 'Fictional saved place test address',
      location: { type: 'Point', coordinates: [139.6917, 35.6895] },
      status: 'verified',
    })),
  );
  await Favourite.insertMany(
    places.map((place, index) => ({
      user: member.id,
      place: place._id,
      createdAt: new Date(Date.UTC(2025, 0, index + 1)),
    })),
  );
  await page.getByRole('link', { name: 'Saved places', exact: true }).click();
  await heading(page, 'Saved places').waitFor();

  const nextPage = apiResponse(page, 'GET', '/me/favourites?page=2');
  await page
    .getByRole('button', { name: 'Next page', exact: true })
    .press('Enter');
  assert.equal((await nextPage).status(), 200);
  const remove = page.getByRole('button', {
    name: 'Remove Fictional saved venue 1 from saved places',
    exact: true,
  });
  await remove.waitFor();
  assert.equal(
    await page
      .locator('html')
      .evaluate((root) => root.ownerDocument.activeElement.id),
    'saved-places-title',
  );

  const firstPage = apiResponse(page, 'GET', '/me/favourites?page=1');
  await remove.press('Enter');
  assert.equal((await firstPage).status(), 200);
  await page
    .getByText('Fictional saved venue 1 was removed from saved places.', {
      exact: true,
    })
    .waitFor();
  assert.equal(await remove.count(), 0);
  assert.equal(
    await page
      .locator('html')
      .evaluate((root) => root.ownerDocument.activeElement.id),
    'saved-places-title',
  );
});
