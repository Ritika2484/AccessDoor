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

| Command                                              | Purpose                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| `npm.cmd run dev`                                    | Run Vite and the Express API in watch mode.                                   |
| `npm.cmd run lint`                                   | Lint both workspaces with ESLint.                                             |
| `npm.cmd run format:check`                           | Check Prettier formatting.                                                    |
| `npm.cmd run format`                                 | Apply Prettier formatting.                                                    |
| `npm.cmd test`                                       | Run Jest and Supertest without a MongoDB instance.                            |
| `npm.cmd run test:integration`                       | Run the API integration suites against a disposable MongoDB.                  |
| `npm.cmd run test:browser`                           | Build the client and run Chrome workflow tests with the real API and MongoDB. |
| `npm.cmd run release:check`                          | Run lint, formatting, unit, MongoDB and browser checks.                       |
| `npm.cmd run db:seed`                                | Insert fictional places into the configured development database.             |
| `npm.cmd run db:promote-admin -- member@example.com` | Promote the selected existing account using the configured database.          |
| `npm.cmd run build`                                  | Build the React app into `client/dist`.                                       |
| `npm.cmd start`                                      | Start the Express API without watch mode.                                     |

For deployment, build the client, serve `client/dist` with a static host, and route `/api` on the same origin to Express. Set `NODE_ENV=production`, `MONGODB_URI`, and `JWT_SECRET` for the API process. The server runs directly as JavaScript ES modules. Tailwind CSS 4 is configured through its Vite plugin and the stylesheet import. [Tailwind CSS Vite setup](https://tailwindcss.com/docs/installation/using-vite)

## Authentication API

Set `MONGODB_URI` and `JWT_SECRET` in `AccessDoor/.env` to enable these endpoints. For local liveness checks, `/api/v1/health` stays available while the authentication endpoints return `503` if authentication is unconfigured.

| Method and path                     | Request and response                                                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/v1/auth/register`        | Send `name`, `email`, and `password`. Returns `201` with `accessToken` and `user`. A duplicate email returns `409`.                                                                        |
| `POST /api/v1/auth/login`           | Send `email` and `password`. Returns `200` with `accessToken` and `user`. Invalid credentials return `401`.                                                                                |
| `GET /api/v1/me`                    | Send `Authorization: Bearer <accessToken>`. Returns `200` with `user`. The same endpoint is also available at `/api/v1/auth/me`.                                                           |
| `PUT /api/v1/me/preferences`        | Send `{ preferredFeatures: [...] }` with the bearer header. Replaces the caller’s preferences, removes duplicates and returns `user.preferredFeatures`. Send `[]` to clear the selections. |
| `PATCH /api/v1/auth/me/preferences` | Send the bearer header and an `accessibilityPreferences` array. Replaces the signed-in user's selections and returns `200` with `user`. Send `[]` to clear them.                           |

Preferences accept `stepFreeEntrance`, `accessibleRestroom`, `accessibleParking`, `ramp`, `elevator`, `accessibleSeating`, `brailleSignage`, and `hearingLoop`. Each facility can appear once.

1. Zod validates the request and rejects unexpected fields with `400`, including `role` on registration or preference updates. Registration sets the role to `user` on the server. MongoDB enforces the unique normalized email index when requests race.
2. Registration requires at least 12 characters and at most 72 UTF-8 bytes. bcrypt uses a random salt and a cost of 12. Login compares the submitted password against the stored hash. Unknown emails and incorrect passwords share the same response, and absent accounts still incur a bcrypt comparison. Successful logins upgrade legacy Argon2id hashes when the password fits bcrypt's byte limit. [bcrypt password length](https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns)
3. Registration and login issue a 15-minute HS256 access token. Middleware verifies its signature, expiry, issuer, audience, and user ID, then loads the current user and role from MongoDB. Missing or invalid tokens return `401`. Role checks return `403` for insufficient permissions. To gate an administrator route, apply `authenticate` followed by `authorizeRoles('admin')`.
4. Authentication responses contain only explicit public profile fields and use `Cache-Control: no-store`. The User schema excludes password hashes from default queries and document JSON. Clients should send bearer tokens over HTTPS in deployment.
5. Registration and login share a per-IP limit of 10 requests per 15 minutes. Excess requests get `429` and `Retry-After`. The counters live in each API process. For a reverse proxy, configure `TRUST_PROXY` with the proxy's trusted addresses or subnets and have the proxy control the forwarded client IP headers. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

### Authentication frontend

Sign in at `/sign-in` or create an account at `/register`. The browser starts the session with the token and account returned by that request. It keeps the token in React memory and attaches it to protected requests. The profile endpoint is available when a session needs to refresh its account information. Signing out, refreshing the browser, or letting the session expire requires signing in again.

Edit accessibility preferences from `/profile`. The personalized match supports `stepFreeEntrance`, `ramp`, `accessibleRestroom`, `accessibleParking`, `elevator`, `wideDoorways`, `brailleSignage` and `hearingLoop`. Accessible seating is still displayed in the venue’s full accessibility observations. Preferred features use the existing preference storage through a model alias.

### Grant administrator access

Register the member account first. An operator with access to the intended MongoDB database can then run the following command from the root. It looks up one existing account by normalized email. Use the account's actual email in place of the example.

```powershell
npm.cmd run db:promote-admin -- member@example.com
```

The account can sign in again to load its administrator role in the frontend. Protected API operations read the current database role on each request.

`/profile` and `/my-submissions` require an active session. `/admin/submissions` also requires the administrator role. The UI shows the Moderation link to administrators, and the server checks the current database role before returning the queue.

## Explore places

Open `/explore` to search around the fictional Bengaluru demo area. The desktop view shows nearby places beside an OpenStreetMap map. On mobile, switch between List and Map. Use Filters to set the radius, venue category and required features. Move the map and select Search this area to use its centre, or select Use my location to ask the browser for your location. The search centre stays in React memory while browsing Explore and place details.

The list and markers use the same live API results. Seeded venues carry a Fictional demo label. The list and detail links work if map tiles are unavailable.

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

Send finite numeric coordinates and a `requiredFeatures` array. Use `[]` to search without feature filters. The array accepts at most nine entries and repeated keys within that limit are deduplicated. `category` is optional, `radiusMeters` defaults to 5000 and accepts 500–20000, and `limit` defaults to 25 and accepts whole numbers from 1 to 50. Query parameters return `400`.

The canonical facility keys are `stepFreeEntrance`, `accessibleRestroom`, `accessibleParking`, `ramp`, `elevator`, `accessibleSeating`, `brailleSignage`, `hearingLoop` and `wideDoorways`. The category vocabulary and facility keys are shared in `shared/placeCatalog.js`. Wide doorway access and accessible seating are reported separately. Missing observations in older records are returned as `unknown` and do not qualify for required-feature filters.

The response contains `{ places, meta: { truncated, verificationBasis } }`. It includes verified places with every requested facility marked `available`. MongoDB calculates `distanceMeters` via `$geoNear` on the `location` index. Results sort by distance and then by place ID. The API fetches one extra match to set `meta.truncated`. [MongoDB `$geoNear`](https://www.mongodb.com/docs/manual/reference/operator/aggregation/geonear/)

`GET /api/v1/places/:placeId` returns `{ place, meta: { verificationBasis } }` for a verified place. It returns `404` for pending, rejected, and missing places, and `400` for malformed IDs. Both routes return the public place fields `id`, `name`, `category`, `address`, `description` if present, `location`, `accessibility`, and `isDemoData`. Nearby results include `distanceMeters`. Place details include `moderatedAt` when a moderation date was recorded.

Public place responses label the verification basis as `community_moderation`. A verified place has passed a community review of the submitted observations. Professional accessibility certification requires a separate assessment.

`GET /api/v1/places/:placeId/compatibility` uses the signed-in member’s stored preferences and returns `{ scorePercent, matchedCount, unavailableCount, unknownCount, totalSelected, features }` for a verified place. `features` maps the selected keys to `available`, `unavailable` or `unknown`. The score is the number marked available divided by all selected features and rounded to the nearest percent. `scorePercent` is `null` when nothing is selected or every selected feature is unknown. Both preference updates and compatibility responses use `Cache-Control: no-store`. Public discovery and place details do not include personalized scores or preferences.

Anonymous search is limited to 30 requests per minute per IP. Signed-in search has a separate limit of 90 requests per minute per account. Nearby responses use `Cache-Control: no-store`, and the search error logger records a generic failure and status code.

## Release verification

Run the full check with a disposable MongoDB available. The API and browser suites create and delete uniquely named test databases. The browser checks start the real API and a Vite preview on loopback and cover Explore to place details, submission to discovery, and profile preferences, reviews and saved places. Set `CHROME_EXECUTABLE` to an installed Chrome, or install the Playwright Chromium build with `npm.cmd exec -- playwright-core install chromium`.

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017'
$env:CHROME_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm.cmd run release:check
```

## Reviews and saved places API

Reviews are public for verified places. The author name, rating, optional comment and timestamps are displayed. Each signed-in member can publish and manage one review per verified place. Saved places belong to the signed-in account and appear at `/saved-places`. Repeated save or remove requests leave the same saved state.

| Route                                       | Result                                                                                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/v1/places/:placeId/reviews`       | Returns `{ reviews, ownReview, meta }`. `ownReview` is `null` unless the signed-in member has reviewed the place.                                      |
| `GET /api/v1/places/:placeId/reviews/me`    | Returns the signed-in member's `{ review }` for a verified place. Returns `{ review: null }` if they have not reviewed it.                             |
| `PUT /api/v1/places/:placeId/reviews/me`    | Creates or replaces the signed-in member's review using an integer `rating` from 1 to 5 and an optional `comment` up to 500 characters after trimming. |
| `DELETE /api/v1/places/:placeId/reviews/me` | Removes that member's review and returns `204`.                                                                                                        |
| `GET /api/v1/me/favourites`                 | Returns `{ favourites, meta }` with verified public places and their save dates.                                                                       |
| `GET /api/v1/me/favourites/:placeId`        | Returns the member's `{ saved }` state.                                                                                                                |
| `PUT /api/v1/me/favourites/:placeId`        | Saves a verified place and returns `{ saved: true }`.                                                                                                  |
| `DELETE /api/v1/me/favourites/:placeId`     | Removes the place from the member's list and returns `{ saved: false }`.                                                                               |

The review and saved-place lists accept `page` and `limit`. The first page is 1, the default limit is 20 and the maximum limit is 50.

Existing longer comments remain readable and must meet the 500-character limit when their authors save an edit.

## Community submissions and moderation

Sign in and open `/contribute` to submit a venue with a map pin or decimal coordinates. Open My submissions from your profile to see decisions, rejection reasons, and correction links. Administrators can open a pending submission from the moderation queue to inspect its observations and map before approving or rejecting it.

Send `Authorization: Bearer <accessToken>` on each request. The moderation endpoints require the caller's current database role to be `admin`.

| Method and path                            | Request and response                                                                                                                                                                                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/places`                      | Submit `name`, `category`, `address`, `description`, numeric `lat` and `lng`, and an `accessibility` object. Returns `201` with `{ submission, duplicateWarnings }`. The API records the signed-in user as `submittedBy` and sets `status` to `pending`. |
| `GET /api/v1/me/submissions`               | Returns the signed-in contributor's own submissions, newest first, with each moderation status and any rejection reason.                                                                                                                                 |
| `GET /api/v1/admin/submissions`            | Returns pending submissions, oldest first.                                                                                                                                                                                                               |
| `PATCH /api/v1/admin/submissions/:placeId` | Send `{"decision":"approve"}` or `{"decision":"reject","rejectionReason":"Explain the issue for the contributor."}`. Returns the updated submission with the decision timestamp and administrator ID.                                                    |

Each accessibility observation uses a supported facility key and one of `available`, `unavailable`, or `unknown`. Omitted facilities default to `unknown`. Include `resubmissionOf` with the ID of your own rejected entry to link a correction. The correction gets a new pending record, and the original remains in your history with its decision.

Submission history accepts `page` (default 1, maximum 10,000) and `limit` (default 20, maximum 50) and returns `{ submissions, meta: { page, limit, hasNextPage } }`. The moderation dashboard starts with `GET /api/v1/admin/submissions?cursor=start` and follows `meta.nextCursor` to the next page. Cursor results follow `(createdAt, _id)` order so removing a previously seen entry during moderation does not skip the entries after it. The admin route also accepts the existing offset parameters for older clients.

Each moderation decision updates only the place whose ID matches and whose current status is `pending`. A subsequent decision returns `409`. Rejection requires a reason with 12–1000 characters that explains what needs attention. [MongoDB atomic updates](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)

Duplicate warnings compare normalized names among the 50 closest verified venues or the contributor's own pending venues within 100 metres. The API returns up to five potential matches with each match's name and distance. Every valid submission enters the pending queue, including submissions with a duplicate warning.

## Database models

All four collections record `createdAt` and `updatedAt`. The API waits for Mongoose to initialize the collections and indexes after connecting to MongoDB.

| Collection   | Relationships and indexes                                                                                                                                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`      | The unique email index uses trimmed, lowercase addresses. Accounts store a password hash, role, and accessibility preferences. Password hashes are excluded from default queries and document JSON.                                                         |
| `places`     | `submittedBy` identifies the contributor and `moderatedBy` records the administrator who decided. Indexes support contributor history, the moderation queue, category listings, and `2dsphere` discovery. A partial unique index covers demonstration keys. |
| `reviews`    | Each review references one user and one place. A unique `(user, place)` index allows one review per user per place. An index on `(place, createdAt)` supports listing a place's newest reviews first.                                                       |
| `favourites` | Each favourite links one user to one place. A unique `(user, place)` index prevents duplicate saves. An index on `(user, createdAt)` supports listing a user's newest saves first.                                                                          |

Locations use GeoJSON `Point` with `[longitude, latitude]`. The schema checks both coordinate ranges and review ratings must be whole numbers from 1 to 5. Each accessibility facility defaults to `unknown` and can be marked `available` or `unavailable` when assessed. User and place references use MongoDB ObjectIds. Application code should verify the referenced documents when creating relationships. [MongoDB 2dsphere indexes](https://www.mongodb.com/docs/manual/core/indexes/index-types/geospatial/2dsphere/)

### Seed demonstration places

Run MongoDB and configure `NODE_ENV=development` and `MONGODB_URI` in `.env` beside the workspace `package.json` in `AccessDoor`. Then run the seed from that directory.

```powershell
npm.cmd run db:seed
```

New places default to `pending`. The seed inserts 20 verified fictional Bengaluru places across 10 categories. Each name starts with `[Demo]` and each record has `isDemoData: true`. Reruns match stable demonstration keys, insert missing records, and mark older demo records with no status as verified.

## Frontend design system

The shared site layout serves public, account, and administration routes. Configure production static hosting to rewrite app routes to `index.html` and forward `/api` to Express.

Design tokens live in `client/src/index.css`. Reusable buttons, fields, cards, feedback states, the dialog, and facility status labels live in `client/src/components/ui`. The frontend self-hosts DM Sans and Manrope, both under the SIL Open Font License. [DM Sans license](https://fontsource.org/fonts/dm-sans/about) [Manrope license](https://fontsource.org/fonts/manrope/about)

The homepage requests verified fictional venues from the API and uses the repository's seed dataset as a fallback. The artwork was generated for AccessAble with built-in ImageGen and is served as local WebP assets.

### Artwork

| Asset                                      | Use                            |
| ------------------------------------------ | ------------------------------ |
| `client/public/images/hero-atrium.webp`    | Landing hero illustration      |
| `client/public/images/hero-community.webp` | Courtyard photograph           |
| `client/public/images/demo-cafe.webp`      | Fictional café illustration    |
| `client/public/images/demo-park.webp`      | Fictional park illustration    |
| `client/public/images/demo-library.webp`   | Fictional library illustration |

<details>
<summary>Image generation prompts</summary>

**Atrium hero**

```text
Create a square editorial illustration for the image panel of AccessAble's community accessibility map homepage. Use the attached hero reference for its ink-drawn architectural perspective and inclusive group composition. Make an original scene of three adult friends moving through a light-filled public atrium with broad curved balconies, an open accessible concourse, and a glass lift subtly visible in the architecture. In the lower half, show a woman using a white mobility cane, a friend in a realistic manual wheelchair, and a third friend walking alongside them. Give them relaxed expressions and natural poses as they look around and talk. Frame heads, the complete wheelchair, and the white cane clearly within the safe centre of the square. Draw fine hand-inked lines with restrained watercolor and subtle paper grain. Use warm ivory architecture, deep green and muted terracotta clothing accents, pale sage shadows, and soft natural light. Keep strong linework and ample light architectural space above the group. Deliver a polished standalone raster illustration, edge to edge. No words, lettering, logo, UI elements, border, or watermark.
```

**Courtyard hero**

```text
Use case: photorealistic-natural
Asset type: main hero photography for a premium community accessibility map website, square image
Scene: welcoming modern South Asian urban courtyard with warm limestone, abundant tropical greenery, a gently sloped paved approach and an inviting café entrance in the background.
Subject: an adult South Asian woman with short curly hair wearing a muted marigold overshirt, independently using a realistic black manual wheelchair, and an adult friend in an ivory shirt walking beside her chatting with a candid smile. Present both as confident peers.
Composition: full-body contemporary editorial lifestyle shot from a slight three-quarter angle, both people together near center, considerably visible wheelchair wheels and feet, comfortable breathing room around heads and wheels, balanced architectural details on all edges for a responsive crop. Natural late-afternoon light, warm neutral stone, deep botanical greens, soft shadows and realistic skin and materials. Authentic, understated and welcoming.
Constraints: no invented signs, typography, brands, logos, watermarks, collages or graphics. Anatomically and mechanically plausible wheelchair use.
```

**Cafe**

```text
Use case: photorealistic-natural
Asset type: wide thumbnail of a fictional café for a community accessibility website
Scene: an inviting modern Bengaluru-inspired brick-and-timber café storefront with a wide level glazed entrance, warm wood furniture visible inside, a couple of small outdoor tables, foreground green planters and soft morning sunlight.
Composition: landscape 3:2 centered storefront, clean premium travel editorial photography, lovely textured terracotta and soft leafy greens, enough margin for a shallow wide crop. Full-bleed scene, no people needed. No lettering, signs, branding, graphics or watermarks.
```

**Park**

```text
Use case: photorealistic-natural
Asset type: wide thumbnail of a fictional public garden for a community accessibility website
Scene: clear broad gently curving paved path in a lush Bengaluru-inspired park. Shady mature trees, flowering tropical plants and a wood bench with a clear space alongside. Peaceful filtered daylight, enticing perspective and realistic warm-green colors.
Composition: landscape 3:2 with central path and depth, high-end editorial location photography, enough margin for a shallow wide crop. No people needed, no typography, logos, graphics or watermarks.
```

**Library**

```text
Use case: photorealistic-natural
Asset type: wide thumbnail of a fictional public library for a community accessibility website
Scene: welcoming contemporary library reading room with spacious circulation, honey timber bookcases, warm ivory walls, a large window casting dappled light, potted foliage and quiet upholstered seating with subtle green accents.
Composition: landscape 3:2, premium realistic architecture photography at eye level with space for a shallow wide crop. No recognizable text, people, logos, graphics or watermarks.
```

</details>

## Project layout

- `client/src` contains the Vite entry point, site routes, shared layout, and frontend design system.
- `server/src/app.js` configures Express and can be imported by tests without opening a port or connecting to MongoDB.
- `server/src/server.js` validates the environment, connects to MongoDB when configured, and starts the HTTP server.
- `server/src/routes` and `server/src/controllers` define and handle the versioned API.
- `server/src/middleware` contains request validation and centralized JSON errors. Feature-specific Zod schemas belong in `server/src/validation`.
- `server/src/services` contains the database connection and `server/src/models` contains the Mongoose schemas.
- `server/scripts` contains the development seed and the administrator promotion command.
- `shared` contains the place vocabulary and fictional dataset used by both workspaces.
- `server/test` contains the API, authentication, and model validation tests.
