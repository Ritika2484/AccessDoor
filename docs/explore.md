# Explore search

## Zero-result investigation

I inspected the React request and filter state, Express routes and validation, the Place model, the nearby aggregation, and the fictional seed records. The live database query was rejected by automatic approval review because the configured connection points to a potentially private database. The checks below used disposable MongoDB 8.0.40 and the existing seed script.

| Check                  | Observed result                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Data and status counts | 20 seeded records. 20 verified, 0 pending, 0 rejected.                                                                     |
| Location and indexes   | All 20 seeded points used longitude followed by latitude. MongoDB reported the `2dsphere` location index.                  |
| Radius and filters     | The client and server use the same facility catalogue and send radii in metres. A request for 20 km sent `20000`.          |
| Unfiltered nearby      | HTTP 200 with 20 results around the Bengaluru demo centre at 20 km.                                                        |
| Match all nine         | HTTP 200 with 0 results. Wide doorways are unobserved in the demo fixtures, so no venue can satisfy all nine requirements. |
| Match any of nine      | HTTP 200 with 16 results. Unknown observations remain unknown. A result needs at least one available feature.              |
| Database unavailable   | The nearby endpoint returned HTTP 503. The UI presents a retryable error.                                                  |

The codebase already exposed nine venue observations and eight profile preferences. Explore retains all nine existing venue filters, including accessible seating. Search still defaults to strict matching.

## API changes

| Endpoint                        | Behaviour                                                                                                                                                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/places/search`     | Global verified-venue search by name, address, or category. Accepts `q` or `category`, plus optional comma-separated `requiredFeatures`, `matchMode`, `page`, and `limit`. A weighted MongoDB text index on name and address ranks text hits. Category-only searches use the existing category index. |
| `POST /api/v1/places/locations` | Takes `{ q }`. Returns up to six labelled suggestions with a map centre and locality metadata available from the configured geocoder.                                                                                                                                                                 |
| `POST /api/v1/places/external`  | Takes the nearby request shape. Queries the configured Overpass service for supported public venue categories up to 5 km around the selected area. Results are separately labelled, deduplicated and never persisted.                                                                                 |
| `POST /api/v1/places/nearby`    | Existing contract and verified-only scope, with optional `matchMode: "any"`. Empty results include whether any verified records exist in the radius before filters are applied.                                                                                                                       |

Restart the backend to initialize the new text index. The existing `2dsphere` index remains in use for radius discovery. External OpenStreetMap records display wheelchair tags separately. Only explicit facility tags inform accessible restroom and parking observations. Unknown states are preserved.

## Verification

- `npm.cmd run release:check` passed lint, formatting, the production build, 46 unit tests, 35 MongoDB integration tests, and eight Chrome workflows. Chrome verified that selecting a location opens Filters, applying filters preserves the selected centre, and global venue search runs only on explicit submission. The workflows also cover keyboard switching, denied geolocation, mobile layout, filter empty states, and nearby request retries.
- Provider requests were tested against local HTTP fixtures for ambiguous cities, locality results, cached repeats, unavailable services, duplicate venues, and unknown accessibility. Live provider connectivity still depends on deployment configuration.
- During the reported proxy issue, subsequent health checks returned HTTP 200 on both port 5000 and port 5173. The new development startup gate was verified with a delayed health endpoint.

## Provider configuration

Set `NOMINATIM_SEARCH_URL` to an operator-approved Nominatim-compatible search endpoint or set `PHOTON_SEARCH_URL` to a Photon forward-search endpoint. Nominatim takes precedence when both are set. Set `OVERPASS_URL` to an approved Overpass interpreter URL for external venues and `DISCOVERY_USER_AGENT` to identify the deployment with a valid contact. Photon's public demo server allows reasonable project use. Use a dedicated provider for sustained traffic. The public Nominatim service requires application-wide traffic at or below one request per second, identification, attribution and caching. It prohibits autocomplete and systematic queries. [Photon](https://github.com/komoot/photon#demo-server) · [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) · [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API)

The API applies per-IP quotas, one in-flight request per provider, provider-specific minimum request intervals, bounded in-memory caches and eight-second timeouts. Geocoding runs after explicit submission. OpenStreetMap venue lookup runs only when selected. The server rounds the external search centre to three decimals. Set `OVERPASS_MAX_RADIUS_METERS` between 500 and 5000 to fit the provider's capacity. The UI displays the effective radius in the response. Community search uses its own radius. Restart the backend after changing the environment. The browser stores up to five submitted search terms locally with a clear control. The app keeps live geolocation coordinates in memory, sends radius searches in request bodies, and avoids logging search payloads. Enter public venues or addresses when using geocoding.

## Reproduce locally

1. From the repository root, use a development database and run `npm.cmd run db:seed`. Start both workspaces with `npm.cmd run dev`. The combined command waits for the API health endpoint before starting Vite.
2. Open `http://127.0.0.1:5173/explore`, select **Explore demo area** if needed, and set the radius to 20 km. Clear filters to see the seeded venues.
3. Select all accessibility filters. Confirm the strict empty state, then select **View partial matches**. Inspect the unavailable and unknown labels, remove an individual filter, and clear all filters.
4. In **Location**, search for `Gorakhpur` or `Basavanagudi` and select a suggestion. Explore opens **Filters**. Apply a radius or accessibility filter and confirm the map and nearby results stay centred on the chosen area. For a venue by name, use **Search venues across all areas** in the Filters tab.
5. With Overpass configured, search an area with no local results and select **Search OpenStreetMap**. Check the external badges and source links. A provider error should present a retry action.

## Implementation files

- **Inspected** [ExplorePage](../client/src/pages/ExplorePage.jsx), [ExploreFilters](../client/src/components/ExploreFilters.jsx), [ExploreMap](../client/src/components/ExploreMap.jsx), [nearby request client](../client/src/services/nearbyPlaces.js), [places router](../server/src/routes/places.js), [validation](../server/src/validation/places.js), [place model](../server/src/models/Place.js), [query service](../server/src/services/places.js), and [seed catalogue](../shared/demoPlaces.js).
- **New** [ExploreSearch](../client/src/components/ExploreSearch.jsx), [discovery providers](../server/src/services/discoveryProviders.js), [provider tests](../server/test/discoveryProviders.test.js), [dev startup wait](../scripts/waitForApi.js), and this guide.
- **Updated** Explore page, layout, map, cards, filters, styles, shared category catalogue, nearby request and state hooks, API routing, configuration, Place model, place search service and controller, environment example, workspace scripts, and [integration](../server/test/integration/places.test.js) and [browser](../test/browser/workflows.test.js) coverage.
