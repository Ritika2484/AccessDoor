# AccessAble

AccessAble is a community-driven accessibility mapping platform for people with disabilities. It was built for the Frigga Cloud Software Developer Internship technical assessment. The project includes a React map preview, a versioned Express API with user accounts, and Mongoose models with a development seed.

## Local setup on Windows

Use PowerShell with Node.js 22.13+ on the 22.x line or Node.js 24.x, and npm 10+. Run these commands from the repository root. The `client` and `server` npm workspaces share the root `package-lock.json`.

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Open the [web client](http://127.0.0.1:5173). Express listens on `127.0.0.1:5000` by default. Vite proxies `/api` requests to Express so client requests can use relative URLs. Set `PORT` in the root `.env` to change the Express port and the proxy target together.

Run both requests in a second terminal to check the API and the proxy. Both return HTTP 200 with `{"status":"ok","service":"AccessAble"}`.

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/v1/health
Invoke-RestMethod http://127.0.0.1:5173/api/v1/health
```

## Environment variables

| Variable            | Default                      | Purpose                                                                                                                         |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`          | `development`                | Set to `production` in the deployed API environment.                                                                            |
| `HOST`              | `127.0.0.1`                  | API bind address. Keep it reachable on loopback when using the Vite proxy.                                                      |
| `PORT`              | `5000`                       | API port and Vite proxy target port.                                                                                            |
| `MONGODB_URI`       | Empty                        | Optional locally. Set it to `mongodb://127.0.0.1:27017/accessable` for a running local MongoDB instance or supply a hosted URI. |
| `JWT_SECRET`        | Empty                        | Required to issue and verify access tokens. Use a randomly generated secret of at least 32 characters.                          |
| `TRUST_PROXY`       | Empty                        | Optional Express allowlist of trusted reverse proxy addresses or subnets.                                                       |
| `VITE_OSM_TILE_URL` | OpenStreetMap standard tiles | Optional public tile URL template with `{z}`, `{x}`, and `{y}`. Use a source with the appropriate attribution.                  |

If `MONGODB_URI` is set, the API connects through Mongoose before accepting HTTP requests. With the local URI left empty, the health endpoint still reports process liveness. Keep server credentials in `.env` or in the deployment environment. Vite exposes variables prefixed with `VITE_` to the browser.

Generate a JWT secret with Node.js and store it in the API environment.

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

The map preview uses Leaflet and React Leaflet with visible OpenStreetMap attribution. Rendering tiles requires connectivity to the tile server. [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/)

## Root commands

| Command                        | Purpose                                                           |
| ------------------------------ | ----------------------------------------------------------------- |
| `npm.cmd run dev`              | Run Vite and the Express API in watch mode.                       |
| `npm.cmd run lint`             | Lint both workspaces with ESLint.                                 |
| `npm.cmd run format:check`     | Check Prettier formatting.                                        |
| `npm.cmd run format`           | Apply Prettier formatting.                                        |
| `npm.cmd test`                 | Run Jest and Supertest without a MongoDB instance.                |
| `npm.cmd run test:integration` | Run real MongoDB geospatial integration tests.                    |
| `npm.cmd run db:seed`          | Insert fictional places into the configured development database. |
| `npm.cmd run build`            | Build the React app into `client/dist`.                           |
| `npm.cmd start`                | Start the Express API without watch mode.                         |

For deployment, build the client, serve `client/dist` with a static host, and route `/api` on the same origin to Express. Set `NODE_ENV=production`, `MONGODB_URI`, and `JWT_SECRET` for the API process. The server runs directly as JavaScript ES modules. Tailwind CSS 4 is configured through its Vite plugin and the stylesheet import. [Tailwind CSS Vite setup](https://tailwindcss.com/docs/installation/using-vite)

## Authentication API

Set `MONGODB_URI` and `JWT_SECRET` in `AccessDoor/.env` to enable these endpoints. For local liveness checks, `/api/v1/health` stays available while the authentication endpoints return `503` if authentication is unconfigured.

| Method and path                     | Request and response                                                                                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/auth/register`        | Send `name`, `email`, and `password`. Returns `201` with `accessToken` and `user`. A duplicate email returns `409`.                                              |
| `POST /api/v1/auth/login`           | Send `email` and `password`. Returns `200` with `accessToken` and `user`. Invalid credentials return `401`.                                                      |
| `GET /api/v1/auth/me`               | Send `Authorization: Bearer <accessToken>`. Returns `200` with `user`.                                                                                           |
| `PATCH /api/v1/auth/me/preferences` | Send the bearer header and an `accessibilityPreferences` array. Replaces the signed-in user's selections and returns `200` with `user`. Send `[]` to clear them. |

Preferences accept `stepFreeEntrance`, `accessibleRestroom`, `accessibleParking`, `ramp`, `elevator`, `accessibleSeating`, `brailleSignage`, and `hearingLoop`. Each facility can appear once.

1. Zod validates the request and rejects unexpected fields with `400`, including `role` on registration or preference updates. Registration sets the role to `user` on the server. MongoDB enforces the unique normalized email index when requests race.
2. Registration requires at least 12 characters and at most 72 UTF-8 bytes. bcrypt uses a random salt and a cost of 12. Login compares the submitted password against the stored hash. Unknown emails and incorrect passwords share the same response, and absent accounts still incur a bcrypt comparison. Successful logins upgrade legacy Argon2id hashes when the password fits bcrypt's byte limit. [bcrypt password length](https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns)
3. Registration and login issue a 15-minute HS256 access token. Middleware verifies its signature, expiry, issuer, audience, and user ID, then loads the current user and role from MongoDB. Missing or invalid tokens return `401`. Role checks return `403` for insufficient permissions. To gate an administrator route, apply `authenticate` followed by `authorizeRoles('admin')`.
4. Authentication responses contain only explicit public profile fields and use `Cache-Control: no-store`. The User schema excludes password hashes from default queries and document JSON. Clients should send bearer tokens over HTTPS in deployment.
5. Registration and login share a per-IP limit of 10 requests per 15 minutes. Excess requests get `429` and `Retry-After`. The counters live in each API process. For a reverse proxy, configure `TRUST_PROXY` with the proxy's trusted addresses or subnets and have the proxy control the forwarded client IP headers. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

## Place discovery API

Send a JSON body to `POST /api/v1/places/nearby` to keep precise search coordinates out of the URL.

```json
{
  "lat": 12.9716,
  "lng": 77.5946,
  "radiusMeters": 5000,
  "category": "entertainment",
  "requiredFeatures": ["accessibleSeating", "hearingLoop"],
  "limit": 25
}
```

Send finite numeric coordinates and a `requiredFeatures` array. Use `[]` to search without feature filters. `category` is optional, `radiusMeters` defaults to 5000 and accepts 500–20000, and `limit` defaults to 25 and accepts whole numbers from 1 to 50. Query parameters return `400`.

The response contains `{ places, meta: { truncated } }`. It includes verified places with every requested facility marked `available`. MongoDB calculates `distanceMeters` via `$geoNear` on the `location` index. Results sort by distance and then by place ID. The API fetches one extra match to set `meta.truncated`. [MongoDB `$geoNear`](https://www.mongodb.com/docs/manual/reference/operator/aggregation/geonear/)

`GET /api/v1/places/:placeId` returns `{ place }` for a verified place. It returns `404` for pending, rejected, and missing places, and `400` for malformed IDs. Both routes return the public place fields `id`, `name`, `category`, `address`, `description` if present, `location`, `accessibility`, and `isDemoData`. Only nearby results include `distanceMeters`.

Anonymous search is limited to 30 requests per minute per IP. A valid bearer token for a current user exempts the request from that anonymous quota. Nearby responses use `Cache-Control: no-store`, and the search error logger records a generic failure and status code.

Run the geospatial integration suite against a local MongoDB instance. It creates and deletes a uniquely named test database.

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017'
npm.cmd run test:integration
```

## Database models

All four collections record `createdAt` and `updatedAt`. The API waits for Mongoose to initialize the collections and indexes after connecting to MongoDB.

| Collection   | Relationships and indexes                                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`      | The unique email index uses trimmed, lowercase addresses. Accounts store a password hash, role, and accessibility preferences. Password hashes are excluded from default queries and document JSON.                                |
| `places`     | An optional `createdBy` reference identifies the contributing user. A `2dsphere` index on `location` supports nearby discovery, and a category index supports category listings. A partial unique index covers demonstration keys. |
| `reviews`    | Each review references one user and one place. A unique `(user, place)` index allows one review per user per place. An index on `(place, createdAt)` supports listing a place's newest reviews first.                              |
| `favourites` | Each favourite links one user to one place. A unique `(user, place)` index prevents duplicate saves. An index on `(user, createdAt)` supports listing a user's newest saves first.                                                 |

Locations use GeoJSON `Point` with `[longitude, latitude]`. The schema checks both coordinate ranges and review ratings must be whole numbers from 1 to 5. Each accessibility facility defaults to `unknown` and can be marked `available` or `unavailable` when assessed. User and place references use MongoDB ObjectIds. Application code should verify the referenced documents when creating relationships. [MongoDB 2dsphere indexes](https://www.mongodb.com/docs/manual/core/indexes/index-types/geospatial/2dsphere/)

### Seed demonstration places

Run MongoDB and configure `NODE_ENV=development` and `MONGODB_URI` in `.env` beside the workspace `package.json` in `AccessDoor`. Then run the seed from that directory.

```powershell
npm.cmd run db:seed
```

New places default to `pending`. The seed inserts 20 verified fictional Bengaluru places across 10 categories. Each name starts with `[Demo]` and each record has `isDemoData: true`. Reruns match stable demonstration keys, insert missing records, and mark older demo records with no status as verified.

## Project layout

- `client/src` contains the Vite entry point and React map preview.
- `server/src/app.js` configures Express and can be imported by tests without opening a port or connecting to MongoDB.
- `server/src/server.js` validates the environment, connects to MongoDB when configured, and starts the HTTP server.
- `server/src/routes` and `server/src/controllers` define and handle the versioned API.
- `server/src/middleware` contains request validation and centralized JSON errors. Feature-specific Zod schemas belong in `server/src/validation`.
- `server/src/services` contains the database connection and `server/src/models` contains the Mongoose schemas.
- `server/scripts` contains the development seed and its fictional dataset.
- `server/test` contains the API, authentication, and model validation tests.
