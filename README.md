# AccessAble

**Find places that fit your accessibility needs.**

AccessAble is a community-driven accessibility map built for the Frigga Cloud Software Developer Internship technical assessment.

[Run locally](#installation-and-local-setup) · [Explore the API](#rest-api) · [Try the demo](#demo-walkthrough) · [Deploy](docs/deployment.md) · [See the test results](#testing)

## Problem

Knowing where a venue is rarely tells someone whether they can enter it step-free, use its restroom, or find the hearing support they need. Accessibility information is often incomplete. A single accessibility label can hide the difference between an unavailable facility and one nobody has checked.

## Solution

AccessAble combines nearby venue discovery with facility-level community observations. Visitors can filter for the facilities they require. Members can save a venue, share a review, submit a place, or compare its observations with their own preferences. A community moderator reviews submissions before they appear in public search.

## Implemented features

| Area               | What works                                                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Explore            | Synchronized map and keyboard-accessible result list, radius and category filters, nine accessibility filters, Search This Area, and optional browser geolocation. The list remains usable when tiles fail. |
| Place details      | Address, description, map, category imagery or fallback, facility states, moderation date when recorded, community reviews, and saved-place controls.                                                       |
| Member accounts    | Register, sign in, sign out, edit eight accessibility preferences, view a compatibility breakdown, manage private favourites, and add or edit one review per verified venue.                                |
| Contributions      | Submit a place through a map pin or labelled coordinate fields, receive advisory duplicate warnings, track decisions and rejection reasons, and resubmit a correction.                                      |
| Moderation         | An admin-only pending queue with cursor pagination, approve and reject actions, rejection reasons, decision timestamps, and conflict handling for simultaneous decisions.                                   |
| Demonstration data | Twenty explicitly fictional places around Bengaluru. The landing page prefers seeded API results and has a labelled local demo fallback. Explore uses live API results.                                     |

`verified` means community moderation. On-site conditions can change, and professional accessibility certification requires a separate assessment.

## Technology stack

| Layer          | Tools                                                                         |
| -------------- | ----------------------------------------------------------------------------- |
| Web            | React 19, React Router 7, Vite 8, Tailwind CSS 4, Lucide React, Framer Motion |
| Maps           | Leaflet 1.9, React Leaflet 5, OpenStreetMap tiles                             |
| API            | Node.js, Express 5, JavaScript ES modules, Zod 4                              |
| Data           | MongoDB and Mongoose 9                                                        |
| Authentication | JSON Web Tokens, bcrypt, legacy Argon2id compatibility                        |
| Verification   | Jest, Supertest, Playwright, ESLint, Prettier                                 |

## System architecture

```mermaid
flowchart LR
    Browser["Browser · React SPA"] -->|Same-origin API| Routes["Express routes · /api/v1"]
    Browser --> Tiles["OpenStreetMap tile provider"]
    Build["Vite production build · client/dist"] --> Static["Express static files and React Router fallback"]
    Static --> Browser
    Routes --> Middleware["Auth, rate limits, and Zod validation"]
    Middleware --> Handlers["Controllers and route handlers"]
    Handlers --> Services["Discovery, moderation, and community services"]
    Services --> Models["Mongoose models"]
    Models --> Mongo[("MongoDB · 2dsphere and unique indexes")]
    Handlers -->|JSON responses| Browser
    Catalog["Shared place catalogue and demo data"] --> Browser
    Catalog --> Models
```

Nearby requests send latitude and longitude in a JSON body. The backend converts them to GeoJSON order and uses MongoDB `$geoNear` to find verified venues. Category and facility checks run before the result limit. The API sorts by distance and then place ID, and returns one shared result set for the map and list.

## Database schema and relationships

All four models use Mongoose timestamps. User and Place IDs link the collections.

| Model       | Data and relationships                                                                                                                                                                                                                       | Indexes                                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `User`      | Name, normalized email, password hash, role, and accessibility preferences. One user can submit many places, review multiple places, or save multiple places.                                                                                | Unique email.                                                                                                                  |
| `Place`     | Venue fields, GeoJSON `Point` in `[longitude, latitude]` order, accessibility observations, moderation status, and optional demo metadata. References the submitting user, moderator, and original place for a resubmission when applicable. | `2dsphere` on location, category, contributor history, moderation queue, sparse legacy ownership, and partial unique demo key. |
| `Review`    | User and place references, an integer rating from 1 to 5, and an optional comment.                                                                                                                                                           | Unique `(user, place)` and place/time lookup.                                                                                  |
| `Favourite` | Private user-to-place link. The creation timestamp records when it was saved.                                                                                                                                                                | Unique `(user, place)` and user/time lookup.                                                                                   |

Each venue observation is `available`, `unavailable`, or `unknown`. Older missing observations are read as unknown. The [shared catalogue](shared/placeCatalog.js) defines the category and facility keys used by both workspaces. The profile and compatibility score use eight of the nine venue attributes. Accessible seating remains searchable and visible in the full venue observations.

## Project structure

```text
AccessDoor/
├── client/
│   ├── public/                 Local artwork and favicon
│   └── src/                   Routes, pages, layouts, UI, and API client
├── server/
│   ├── scripts/                Demo seed and administrator promotion
│   ├── src/
│   │   ├── app.js              Express app factory for testing
│   │   ├── server.js           Database connection and HTTP startup
│   │   ├── config/             Environment, auth, and place configuration
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── validation/
│   └── test/                   Jest unit and MongoDB integration suites
├── shared/                     Place catalogue, seed data, and review policy
├── test/browser/               Playwright workflows
├── docs/                       Testing report, AI experience, and screenshots
├── .env.example
├── package.json
└── package-lock.json           Shared by both npm workspaces
```

## Prerequisites

- Node.js 22.13 or later on the 22.x line, or Node.js 24.x.
- npm 10 or later and PowerShell for the commands below.
- A running local MongoDB instance or a hosted MongoDB database for application data.
- Chrome or Playwright Chromium and a disposable MongoDB instance for the full release check.

## Installation and local setup

Run from the folder containing the root `package.json`, named `AccessDoor` in this repository.

```powershell
npm.cmd ci
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Set `MONGODB_URI` to your development database and paste the generated value into `JWT_SECRET` in the root `.env`. Then seed the demo records and start both workspaces.

```powershell
npm.cmd run db:seed
npm.cmd run dev
```

Open the [local web app](http://127.0.0.1:5173). Express binds to `127.0.0.1:5000` by default. Vite proxies relative `/api` requests to Express. Run either health check from another terminal while both processes are running.

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/v1/health
Invoke-RestMethod http://127.0.0.1:5173/api/v1/health
```

A successful response is `{"status":"ok","service":"AccessAble"}`. The health route reports API liveness. Use Explore to check the data connection and seeded results.

## Environment configuration

| Variable            | Default                      | Use                                                                                                                       |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`          | `development`                | API mode. Use development for the seed and production for a deployed API. The frontend build sets production mode itself. |
| `HOST`              | `127.0.0.1`                  | Express bind address. The local Vite proxy targets loopback.                                                              |
| `PORT`              | `5000`                       | Express port and local proxy target.                                                                                      |
| `MONGODB_URI`       | Empty                        | Required for persistence and in production. Local example `mongodb://127.0.0.1:27017/accessable`.                         |
| `JWT_SECRET`        | Empty                        | Required for authentication and in production. Supply a random secret of at least 32 characters.                          |
| `TRUST_PROXY`       | Empty                        | Optional trusted proxy IPs, CIDRs, or a fixed trusted hop count. Use only when the proxy path is known.                   |
| `VITE_OSM_TILE_URL` | OpenStreetMap standard tiles | Optional public tile template with `{z}`, `{x}`, and `{y}`. Keep attribution appropriate to the chosen provider.          |
| `MONGODB_TEST_URI`  | Unset                        | Shell variable for integration and browser tests. Use a disposable MongoDB instance.                                      |
| `CHROME_EXECUTABLE` | Unset                        | Shell variable for an installed Chrome executable. The test runner can also use Playwright Chromium.                      |

Keep secrets in the root `.env` or process environment. Variables with the `VITE_` prefix are public browser configuration. [Environment template](.env.example)

## Seed data and demo admin

With `NODE_ENV=development` and `MONGODB_URI` set, run `npm.cmd run db:seed` from the root. The script inserts 20 fictional venues and identifies them with `[Demo]` in their stored names and `isDemoData: true`. It sets their status to `verified` for demonstration without creating individual moderation decisions. Re-running the command matches existing records by demo key. The seed creates venues only.

1. Register a separate demo reviewer through `/register`.
2. With the same development database configured, run the promotion command below, using the reviewer's actual email.
3. Sign out and sign back in as the reviewer. Open **Moderation** in the navigation or go to `/admin/submissions`.

```powershell
npm.cmd run db:promote-admin -- reviewer@example.test
```

The script promotes one existing account. Normal registration creates a member account. Keep a separate member account for the contribution walkthrough.

## REST API

Local base URL `http://127.0.0.1:5000/api/v1`. Send JSON for request bodies and `Authorization: Bearer <accessToken>` for member and admin routes. Public routes with optional auth personalize only the data described below.

| Method and path                                | Access                | Request or result                                                                                                                                                                              |
| ---------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                                  | Public                | API liveness.                                                                                                                                                                                  |
| `GET /ready`                                   | Public                | MongoDB readiness. Returns `200` after a successful ping and `503` otherwise.                                                                                                                  |
| `POST /auth/register`                          | Public                | `name`, `email`, `password`. Returns `201` with `{ accessToken, user }`. Duplicate email returns `409`.                                                                                        |
| `POST /auth/login`                             | Public                | `email`, `password`. Returns `{ accessToken, user }`. Invalid credentials return `401`.                                                                                                        |
| `GET /me`, `GET /auth/me`                      | Member                | Returns `{ user }` for the caller.                                                                                                                                                             |
| `PUT /me/preferences`                          | Member                | Replaces the caller's preferences from `{ preferredFeatures }`. An empty array clears the selections.                                                                                          |
| `PATCH /auth/me/preferences`                   | Member                | Legacy preference contract using `{ accessibilityPreferences }`.                                                                                                                               |
| `POST /places/nearby`                          | Public, optional auth | Returns `{ places, meta }` with distances in metres and a truncation flag.                                                                                                                     |
| `GET /places/:placeId`                         | Public                | Returns `{ place, meta }` for a verified venue. Hidden and missing venues return `404`.                                                                                                        |
| `GET /places/:placeId/compatibility`           | Member                | Returns `scorePercent`, counts for matched, unavailable, unknown and selected features, and a `features` state map.                                                                            |
| `POST /places`                                 | Member                | Sends `name`, `category`, `address`, `description`, numeric `lat` and `lng`, an `accessibility` object, and optional `resubmissionOf`. Returns `201` with `{ submission, duplicateWarnings }`. |
| `GET /me/submissions`                          | Member                | Returns the caller's `{ submissions, meta }`.                                                                                                                                                  |
| `GET /admin/submissions`                       | Admin                 | Returns the pending queue. Start with `?cursor=start`, then use `meta.nextCursor`. Offset pagination is also supported.                                                                        |
| `PATCH /admin/submissions/:placeId`            | Admin                 | `{ decision: "approve" }` or `{ decision: "reject", rejectionReason }`. Returns `{ submission }` or `409` when another moderator already decided.                                              |
| `GET /places/:placeId/reviews`                 | Public, optional auth | Returns `{ reviews, ownReview, meta }`. `ownReview` is populated only for the caller.                                                                                                          |
| `GET /places/:placeId/reviews/me`              | Member                | Returns `{ review }` for the caller. The review is `null` when absent.                                                                                                                         |
| `PUT /places/:placeId/reviews/me`              | Member                | Creates or replaces the caller's review with an integer `rating` of 1–5 and optional `comment` of up to 500 trimmed characters. Returns `{ review }`.                                          |
| `DELETE /places/:placeId/reviews/me`           | Member                | Deletes the caller's review and returns `204`.                                                                                                                                                 |
| `GET /me/favourites`                           | Member                | Returns `{ favourites, meta }` with verified venue projections and save dates.                                                                                                                 |
| `GET`, `PUT`, `DELETE /me/favourites/:placeId` | Member                | Reads, sets or clears the caller's `{ saved }` state. Saving and removing are idempotent.                                                                                                      |

Offset lists accept `page` and `limit`, defaulting to 1 and 20, with a maximum limit of 50. Reviews are restricted to verified venues. Saved-place lists, reads, and additions also require verified venues. Removing a saved entry works even when the venue is hidden. Moderation rejection reasons must be meaningful, with 12–1,000 trimmed characters. Validation errors use `400`, missing authentication uses `401`, insufficient privileges use `403`, and rate limiting uses `429`. Error responses include an `error.message` and may include validation details.

### Nearby request example

This PowerShell request searches the fictional demo area. It sends coordinates in the body and keeps them out of the URL.

```powershell
$nearby = @{
    lat = 12.9716
    lng = 77.5946
    radiusMeters = 5000
    requiredFeatures = @('stepFreeEntrance')
    limit = 25
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5000/api/v1/places/nearby -ContentType 'application/json' -Body $nearby
```

`radiusMeters` accepts 500–20,000 and defaults to 5,000. `limit` accepts whole numbers 1–50 and defaults to 25. Add an optional `category` from the shared catalogue. `requiredFeatures` accepts up to nine entries and deduplicates repeated keys. Send an empty array to skip facility filtering. Every requested feature must be explicitly available. Public results include `meta.verificationBasis: "community_moderation"`. Nearby results also include `distanceMeters` and `meta.truncated`.

### Compatibility calculation

For a verified venue, the API divides available preferred features by all selected features and rounds to the nearest percent. When nothing is selected or all selected observations are unknown, `scorePercent` is `null`. Compatibility stays private to the signed-in account.

## Screenshots

Screenshots are from the local production build with the fictional seed dataset.

### Landing page

![AccessAble landing page with Explore and Contribute actions](docs/screenshots/home.jpg)

### Explore

![Explore with fictional venue results, accessibility observations, and the map panel](docs/screenshots/explore.jpg)

### Place details

![Details for a fictional venue with its location and community-reported accessibility observations](docs/screenshots/place-details.jpg)

The homepage illustration and category thumbnails are local ImageGen assets. Map screenshots retain the OpenStreetMap contributor attribution. The site self-hosts DM Sans and Manrope under the SIL Open Font License.

## Demo walkthrough

1. Open **Explore**. Change the radius or select a category and required feature. Open a fictional venue and check how its observation states are displayed.
2. Register or sign in as a member. Select preferences in **Profile**, return to the venue, and inspect its match breakdown. Save it and open **Saved Places**. Add a review from the detail page.
3. Select **Contribute**. Fill in the venue details, choose a pin or enter coordinates near the demo area, and submit it. Open **My Submissions** to confirm the pending status.
4. In a separate browser session, sign in as the promoted reviewer and open **Moderation**. Approve the submission, then search its area from a visitor session to see it appear. To demonstrate rejection, submit a second venue and record a reason. The contributor can see the reason and submit a correction.

## Production deployment

Express serves `client/dist` and the API on one origin in production. Build with `npm.cmd run build`, set `NODE_ENV=production` with a MongoDB URI and JWT secret, then start with `npm.cmd start`. The deployment guide covers the local production smoke checks, Render settings, Atlas allowlisting, and HTTPS verification. [Deployment guide](docs/deployment.md)

## Explore search and map providers

Explore supports global verified venue searches, area selection, strict or partial facility matches, and optional OpenStreetMap results. The combined development command waits for API health before starting Vite. [Explore guide](docs/explore.md)

## Testing

The latest release check passed on Windows with Node.js 24.21.0, MongoDB 8.0.40, and Chrome. The browser workflows ran through Express serving the production build and API. [Explore verification](docs/explore.md#verification) · [Production verification](docs/deployment.md#local-verification-results)

| Command                        | Observed result                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `npm.cmd run lint`             | Passed with zero warnings.                                                      |
| `npm.cmd run format:check`     | Passed.                                                                         |
| `npm.cmd test`                 | 44 unit tests passed across seven suites.                                       |
| `npm.cmd run test:integration` | 35 tests passed across four suites using real MongoDB indexes.                  |
| `npm.cmd run build`            | Production frontend build passed. Output is in `client/dist`.                   |
| `npm.cmd run test:browser`     | Eight Chrome workflows passed against the built frontend, Express, and MongoDB. |
| `npm.cmd run release:check`    | Ran all release checks and exited successfully.                                 |

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017'
$env:CHROME_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm.cmd run release:check
```

Point the test URI at your disposable instance and adjust the Chrome path as needed. The database suites create and drop separately named test databases. If you use Playwright Chromium, install it with `npm.cmd exec -- playwright-core install chromium` and leave `CHROME_EXECUTABLE` unset.

## Security and accessibility

- Access tokens expire after 15 minutes and stay in React memory. The API validates HS256 signatures, issuer, audience, expiry, and subject and loads the current account and role from MongoDB. Registration assigns the member role on the server and password hashes stay out of API responses.
- New passwords use bcrypt at cost 12. Login can verify legacy Argon2id hashes. Auth requests share a 10-per-15-minute per-IP limit. Nearby search limits are 30 per minute per anonymous IP and 90 per minute per authenticated account.
- Strict request schemas validate input before database operations. Public place projections omit ownership and moderation internals. Protected writes derive ownership from the authenticated account. Coordinates stay in request bodies and client memory, and sensitive request failures use generic logging.
- The site provides labelled fields, visible focus, keyboard-operable controls and dialogs, a list alternative to the map, live feedback, and reduced-motion support. Icons and text accompany accessibility states. Geolocation starts only after an explicit user action.

## Known limitations

- The demo venues are fictional. Community observations can become stale. Check with the venue before a visit.
- Map tiles depend on an external provider. The list remains available on tile failure. The repository records no deployed environment verification.
- Session reloads require sign-in. The app has no refresh-token flow, email verification, or account recovery. Rate limit counters are local to each API process.
- Production requires a TLS-terminating host and proxy trust configured for the actual forwarding path. The hosted Atlas connection and end-to-end workflows still require verification. [Deployment guide](docs/deployment.md)
- Live location permission prompts, physical devices, screen readers, and non-Chromium browsers remain manual checks. [Testing limitations](docs/testing.md#remaining-manual-verification)

## Future improvements

- Add a process for confirming and refreshing outdated accessibility observations.
- Introduce verified email, account recovery, and session renewal.
- Add review reporting and moderation, venue photo uploads, and image moderation.
- Add shared rate-limit storage and verify HTTPS, browser security headers, and accessibility on a deployed environment.

## AI-assisted development

Codex built the initial MERN application and core workflows. Later CodeZero repository analysis traced Explore, authentication, and moderation and helped plan reviews, favourites, and server-side compatibility scoring. Source inspection, Git history, and locally executed tests provide independent evidence of the changes. The experience report records where CodeZero was used and where its controls were unavailable. [CodeZero experience](docs/codezero-experience.md)
