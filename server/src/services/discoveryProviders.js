import { setTimeout } from 'node:timers/promises';
import { accessibilityFacilities } from '../config/accessibility.js';
import { HttpError } from '../errors/HttpError.js';

const unavailable =
  'Place discovery is temporarily unavailable. Please try again.';
const categories = [
  ['amenity', 'hospital', 'healthcare'],
  ['amenity', 'restaurant', 'restaurant'],
  ['amenity', 'cafe', 'cafe'],
  ['amenity', 'university', 'education'],
  ['shop', 'mall', 'shopping'],
  ['leisure', 'park', 'park'],
  ['amenity', 'townhall', 'public-service'],
  ['amenity', 'courthouse', 'public-service'],
  ['building', 'public', 'public-service'],
];

function boundedProvider(minInterval, ttl) {
  const cache = new Map();
  let pending;
  let nextRequestAt = 0;
  return async (key, load) => {
    const now = Date.now();
    const cached = cache.get(key);
    if (cached?.expiresAt > now) return cached.data;
    if (pending?.key === key) return pending.result;
    if (pending) {
      throw new HttpError(429, 'Discovery is busy. Try again in a moment.');
    }
    const result = (async () => {
      const remaining = nextRequestAt - now;
      if (remaining > 0) await setTimeout(remaining);
      nextRequestAt = Date.now() + minInterval;
      return load();
    })().catch(() => {
      throw new HttpError(503, unavailable);
    });
    pending = { key, result };
    try {
      const data = await result;
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(key, { data, expiresAt: Date.now() + ttl });
      return data;
    } finally {
      pending = undefined;
    }
  };
}

async function providerJson(url, userAgent, options) {
  const response = await fetch(url, {
    ...options,
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Discovery provider unavailable.');
  return response.json();
}

function coordinates(lat, lng) {
  if (
    !['number', 'string'].includes(typeof lat) ||
    !String(lat).trim() ||
    !['number', 'string'].includes(typeof lng) ||
    !String(lng).trim()
  )
    return null;
  const [latitude, longitude] = [Number(lat), Number(lng)];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { lat: latitude, lng: longitude }
    : null;
}

function label(value) {
  return typeof value === 'string' ? value.trim().slice(0, 300) : '';
}

function distance(first, second) {
  const radians = Math.PI / 180;
  const value =
    Math.sin(((second.lat - first.lat) * radians) / 2) ** 2 +
    Math.cos(first.lat * radians) *
      Math.cos(second.lat * radians) *
      Math.sin(((second.lng - first.lng) * radians) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, value)));
}

function taggedAvailability(value) {
  if (value === 'yes' || (/^\d+$/.test(value ?? '') && Number(value) > 0))
    return 'available';
  return value === 'no' || value === '0' ? 'unavailable' : 'unknown';
}

function normalizeExternal(elements, rules, center, radiusMeters) {
  const places = [];
  for (const element of elements) {
    const { tags = {}, type, id } = element ?? {};
    const name = label(tags?.name);
    if (
      !name ||
      !['node', 'way', 'relation'].includes(type) ||
      !Number.isSafeInteger(id) ||
      id <= 0
    )
      continue;
    const rule = rules.find(([key, value]) => tags[key] === value);
    const point = coordinates(
      element.lat ?? element.center?.lat,
      element.lon ?? element.center?.lon,
    );
    if (!rule || !point) continue;
    const distanceMeters = distance(center, point);
    if (distanceMeters > radiusMeters) continue;
    const placeId = `osm-${type}-${id}`;
    const normalizedName = name.normalize('NFKC').toLowerCase();
    if (
      places.some(
        (place) =>
          place.id === placeId ||
          (place.name.normalize('NFKC').toLowerCase() === normalizedName &&
            place.category === rule[2] &&
            distance(
              {
                lng: place.location.coordinates[0],
                lat: place.location.coordinates[1],
              },
              point,
            ) <= 75),
      )
    )
      continue;

    const accessibility = Object.fromEntries(
      accessibilityFacilities.map((key) => [key, 'unknown']),
    );
    accessibility.accessibleRestroom = taggedAvailability(
      tags['toilets:wheelchair'],
    );
    accessibility.accessibleParking = taggedAvailability(
      tags['parking:wheelchair'] ?? tags['capacity:disabled'],
    );
    places.push({
      id: placeId,
      name,
      category: rule[2],
      distanceMeters,
      accessibility,
      address: [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:city'],
      ]
        .map(label)
        .filter(Boolean)
        .join(' '),
      location: { type: 'Point', coordinates: [point.lng, point.lat] },
      source: 'openstreetmap',
      sourceUrl: `https://www.openstreetmap.org/${type}/${id}`,
      wheelchair: ['yes', 'no', 'limited'].includes(tags.wheelchair)
        ? tags.wheelchair
        : 'unknown',
    });
  }
  return places.sort(
    (first, second) =>
      first.distanceMeters - second.distanceMeters ||
      first.id.localeCompare(second.id),
  );
}

export function createDiscoveryProviders({
  nominatimUrl,
  photonUrl,
  overpassUrl,
  overpassMaxRadiusMeters = 5000,
  userAgent,
} = {}) {
  const locations = boundedProvider(1100, 24 * 60 * 60_000);
  const venues = boundedProvider(2500, 5 * 60_000);

  async function geocode(query) {
    const endpoint = nominatimUrl || photonUrl;
    if (!endpoint || !userAgent)
      throw new HttpError(503, 'Location search is not configured.');
    return locations(query.toLowerCase(), async () => {
      const url = new URL(endpoint);
      url.searchParams.set('q', query);
      url.searchParams.set('limit', '6');
      if (nominatimUrl) {
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('addressdetails', '1');
      } else {
        url.searchParams.set('lang', 'en');
      }
      const payload = await providerJson(url, userAgent);
      const rows = nominatimUrl ? payload : payload?.features;
      if (!Array.isArray(rows)) throw new Error('Invalid location response.');
      if (!nominatimUrl) {
        const suggestions = new Map();
        for (const location of rows.slice(0, 6).flatMap(photonLocation)) {
          const sameName = suggestions.get(location.description) ?? new Map();
          if (!sameName.has(location.kind))
            sameName.set(location.kind, location);
          suggestions.set(location.description, sameName);
        }
        return [...suggestions.values()].flatMap((sameName) =>
          [...sameName.values()].sort(
            (first, second) =>
              Number(second.kind === 'city') - Number(first.kind === 'city'),
          ),
        );
      }
      return rows.slice(0, 6).flatMap((row) => {
        const center = coordinates(row?.lat, row?.lon);
        const description = label(row?.display_name);
        if (!center || !description) return [];
        const address = row.address ?? {};
        return [
          {
            center,
            description,
            city: label(
              address.city ??
                address.town ??
                address.village ??
                address.municipality,
            ),
            state: label(address.state ?? address.region),
            country: label(address.country),
            kind: label(row.addresstype),
          },
        ];
      });
    });
  }

  async function externalPlaces({
    lat,
    lng,
    radiusMeters,
    category,
    requiredFeatures,
    matchMode,
    limit,
  }) {
    if (!overpassUrl || !userAgent)
      throw new HttpError(
        503,
        'OpenStreetMap venue discovery is not configured.',
      );
    const center = { lat: Number(lat.toFixed(3)), lng: Number(lng.toFixed(3)) };
    const radius = Math.min(radiusMeters, overpassMaxRadiusMeters);
    const rules = categories.filter(
      ([, , mapped]) => !category || mapped === category,
    );
    const key = JSON.stringify([center, radius, category]);
    const candidates = rules.length
      ? await venues(key, async () => {
          const around = `around:${radius},${center.lat},${center.lng}`;
          const selectors = rules
            .map(
              ([tag, value]) => `nwr(${around})["${tag}"="${value}"]["name"];`,
            )
            .join('');
          const data = `[out:json][timeout:6];(${selectors});out center 100;`;
          const result = await providerJson(overpassUrl, userAgent, {
            method: 'POST',
            body: new URLSearchParams({ data }),
          });
          if (!Array.isArray(result?.elements) || result.remark)
            throw new Error('Invalid venue response.');
          return normalizeExternal(
            result.elements.slice(0, 100),
            rules,
            center,
            radius,
          );
        })
      : [];
    const matches = candidates.filter(({ accessibility }) => {
      const available = requiredFeatures.filter(
        (feature) => accessibility[feature] === 'available',
      ).length;
      return matchMode === 'any' && requiredFeatures.length
        ? available > 0
        : available === requiredFeatures.length;
    });
    return {
      places: matches.slice(0, limit),
      meta: {
        source: 'openstreetmap',
        radiusMeters: radius,
        truncated: matches.length > limit,
      },
    };
  }

  return { geocode, externalPlaces };
}

function photonLocation(feature) {
  const point = feature?.geometry;
  if (point?.type !== 'Point' || !Array.isArray(point.coordinates)) return [];
  const center = coordinates(point.coordinates[1], point.coordinates[0]);
  if (!center) return [];
  const place = feature.properties ?? {};
  const city = label(place.city);
  const state = label(place.state);
  const country = label(place.country);
  const kind = label(place.type ?? place.osm_value);
  const address = [place.housenumber, place.street]
    .map(label)
    .filter(Boolean)
    .join(' ');
  const parts = [
    label(place.name),
    address,
    label(place.locality),
    label(place.district),
    city,
    label(place.county),
    state,
    country,
  ];
  const description = [...new Set(parts.filter(Boolean))].join(', ');
  return description
    ? [{ center, description, city, state, country, kind }]
    : [];
}
