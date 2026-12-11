import { once } from 'node:events';
import { createServer } from 'node:http';
import request from 'supertest';
import { createApp } from '../src/app.js';

const query = {
  lat: 12.9716123,
  lng: 77.5946123,
  radiusMeters: 20_000,
  requiredFeatures: [],
};
let upstream;
let origin;
let geocodingRequests = 0;
let overpassBody;
let overpassStartedAt;

beforeAll(async () => {
  upstream = createServer(async (incoming, response) => {
    const url = new URL(incoming.url, 'http://localhost');
    if (url.pathname === '/unavailable') {
      response.writeHead(502).end();
      return;
    }
    if (url.pathname === '/photon') {
      response.end(
        JSON.stringify({
          features: [
            {
              properties: {
                name: 'Gorakhpur',
                state: 'Uttar Pradesh',
                country: 'India',
                type: 'county',
              },
              geometry: {
                type: 'Point',
                coordinates: [83.3642334, 26.6677977],
              },
            },
            {
              properties: {
                name: 'Gorakhpur',
                state: 'Uttar Pradesh',
                country: 'India',
                type: 'city',
              },
              geometry: {
                type: 'Point',
                coordinates: [83.3668129, 26.7600217],
              },
            },
            { properties: { name: 'Missing point' }, geometry: null },
            {
              properties: {
                name: 'Gorakhpur',
                state: 'Uttar Pradesh',
                country: 'India',
                type: 'city',
              },
              geometry: { type: 'Point', coordinates: [83.36, 26.76] },
            },
          ],
        }),
      );
      return;
    }
    if (url.pathname === '/overpass') {
      overpassStartedAt = Date.now();
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      overpassBody = new URLSearchParams(Buffer.concat(chunks).toString()).get(
        'data',
      );
      response.end(
        JSON.stringify({
          elements: [
            {
              type: 'node',
              id: 1,
              lat: 12.972,
              lon: 77.594,
              tags: {
                amenity: 'hospital',
                name: 'Example test hospital',
                wheelchair: 'limited',
                'toilets:wheelchair': 'yes',
                'parking:wheelchair': 'no',
              },
            },
            {
              type: 'way',
              id: 2,
              center: { lat: 12.97201, lon: 77.594 },
              tags: {
                amenity: 'hospital',
                name: 'Example Test Hospital',
                wheelchair: 'yes',
              },
            },
            {
              type: 'node',
              id: 3,
              lat: 12.974,
              lon: 77.594,
              tags: {
                amenity: 'hospital',
                name: 'Second test hospital',
                wheelchair: 'yes',
              },
            },
          ],
        }),
      );
      return;
    }
    geocodingRequests += 1;
    const city = {
      lat: '12.9716',
      lon: '77.5946',
      display_name: 'Bengaluru, Karnataka, India',
      address: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
    };
    response.end(
      JSON.stringify(
        url.searchParams.get('q') === 'Basavanagudi'
          ? [
              {
                ...city,
                lat: '12.9417',
                display_name: 'Basavanagudi, Bengaluru, India',
              },
            ]
          : url.searchParams.get('q') === 'Bengaluru'
            ? [
                city,
                {
                  ...city,
                  lat: '13.1',
                  display_name: 'Bengaluru Rural, Karnataka, India',
                },
              ]
            : [],
      ),
    );
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  origin = `http://127.0.0.1:${upstream.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => upstream.close(resolve));
});

function appWith(providers) {
  return request(
    createApp({
      discoveryConfig: {
        userAgent: 'AccessAble integration test',
        ...providers,
      },
    }),
  );
}

test('returns ambiguous city suggestions and caches repeat lookups', async () => {
  const api = appWith({ nominatimUrl: origin });
  const before = geocodingRequests;
  await api.post('/api/v1/places/locations').send({ q: '   ' }).expect(400);
  const city = await api
    .post('/api/v1/places/locations')
    .send({ q: 'Bengaluru' })
    .expect(200);
  expect(city.body.locations).toHaveLength(2);
  expect(city.body.locations[0]).toMatchObject({
    center: { lat: 12.9716, lng: 77.5946 },
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
  });
  await api
    .post('/api/v1/places/locations')
    .send({ q: 'bengaluru' })
    .expect(200, city.body);
  expect(geocodingRequests - before).toBe(1);
});

test('lists the Photon city before its same-named county and keeps the two centres distinct', async () => {
  const api = appWith({ photonUrl: origin + '/photon' });
  const result = await api
    .post('/api/v1/places/locations')
    .send({ q: 'Gorakhpur' })
    .expect(200);
  expect(result.body.locations).toEqual([
    {
      center: { lat: 26.7600217, lng: 83.3668129 },
      description: 'Gorakhpur, Uttar Pradesh, India',
      city: '',
      state: 'Uttar Pradesh',
      country: 'India',
      kind: 'city',
    },
    {
      center: { lat: 26.6677977, lng: 83.3642334 },
      description: 'Gorakhpur, Uttar Pradesh, India',
      city: '',
      state: 'Uttar Pradesh',
      country: 'India',
      kind: 'county',
    },
  ]);
});

test('looks up a locality and distinguishes an empty result from provider failure', async () => {
  const api = appWith({ nominatimUrl: origin });
  const area = await api
    .post('/api/v1/places/locations')
    .send({ q: 'Basavanagudi' })
    .expect(200);
  expect(area.body.locations[0]).toMatchObject({
    description: 'Basavanagudi, Bengaluru, India',
    center: { lat: 12.9417, lng: 77.5946 },
  });
  await appWith({ nominatimUrl: origin })
    .post('/api/v1/places/locations')
    .send({ q: 'missing city' })
    .expect(200, { locations: [] });
  await appWith({ nominatimUrl: origin + '/unavailable' })
    .post('/api/v1/places/locations')
    .send({ q: 'Bengaluru' })
    .expect(503, {
      error: {
        message:
          'Place discovery is temporarily unavailable. Please try again.',
      },
    });
  await appWith({ overpassUrl: origin + '/unavailable' })
    .post('/api/v1/places/external')
    .send(query)
    .expect(503);
});

test('bounds and deduplicates external venues without assigning unobserved accessibility', async () => {
  const api = appWith({ overpassUrl: origin + '/overpass' });
  const response = await api
    .post('/api/v1/places/external')
    .send(query)
    .expect(200);
  expect(overpassBody).toContain('around:5000,12.972,77.595');
  expect(overpassBody).toContain('out center 100;');
  expect(response.body.places).toHaveLength(2);
  expect(response.body.places[0]).toMatchObject({
    source: 'openstreetmap',
    wheelchair: 'limited',
    accessibility: {
      stepFreeEntrance: 'unknown',
      accessibleRestroom: 'available',
      accessibleParking: 'unavailable',
    },
  });
  expect(response.body.places[1].accessibility.wideDoorways).toBe('unknown');
  expect(response.body.places[0]).not.toHaveProperty('status');
  const strict = await api
    .post('/api/v1/places/external')
    .send({
      ...query,
      requiredFeatures: ['accessibleRestroom', 'wideDoorways'],
    })
    .expect(200);
  expect(strict.body.places).toHaveLength(0);
  const partial = await api
    .post('/api/v1/places/external')
    .send({
      ...query,
      requiredFeatures: ['accessibleRestroom', 'wideDoorways'],
      matchMode: 'any',
    })
    .expect(200);
  expect(partial.body.places.map(({ id }) => id)).toEqual(['osm-node-1']);
});

test('applies and reports the configured Overpass radius cap', async () => {
  const api = appWith({
    overpassUrl: origin + '/overpass',
    overpassMaxRadiusMeters: 1000,
  });
  const response = await api
    .post('/api/v1/places/external')
    .send(query)
    .expect(200);
  expect(overpassBody).toContain('around:1000,12.972,77.595');
  expect(response.body.meta.radiusMeters).toBe(1000);
});

test('accepts a city-centre lookup immediately after a county lookup while spacing provider calls', async () => {
  const api = appWith({ overpassUrl: origin + '/overpass' });
  const county = {
    lat: 26.6677977,
    lng: 83.3642334,
    category: 'cafe',
    radiusMeters: 1000,
    requiredFeatures: [],
  };
  await api.post('/api/v1/places/external').send(county).expect(200);
  const countyStartedAt = overpassStartedAt;
  await api
    .post('/api/v1/places/external')
    .send({ ...county, lat: 26.7600217, lng: 83.3668129 })
    .expect(200);
  expect(overpassStartedAt - countyStartedAt).toBeGreaterThanOrEqual(2000);
  expect(overpassBody).toContain('around:1000,26.76,83.367');
});
