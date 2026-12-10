# AccessAble

AccessAble is a community-driven accessibility mapping platform for people with disabilities. This foundation was built for the Frigga Cloud Software Developer Internship technical assessment. It includes a React map preview and a versioned Express API with a liveness endpoint. Accounts, accessibility reports, and place data are planned for later phases.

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
| `JWT_SECRET`        | Empty                        | Reserved for JWT authentication. Required in production and at least 32 characters when provided.                               |
| `VITE_OSM_TILE_URL` | OpenStreetMap standard tiles | Optional public tile URL template with `{z}`, `{x}`, and `{y}`. Use a source with the appropriate attribution.                  |

If `MONGODB_URI` is set, the API connects through Mongoose before accepting HTTP requests. With the local URI left empty, the health endpoint still reports process liveness. Keep server credentials in `.env` or in the deployment environment. Vite exposes variables prefixed with `VITE_` to the browser.

Generate a JWT secret for production with Node.js and store it in the API environment.

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

The map preview uses Leaflet and React Leaflet with visible OpenStreetMap attribution. Rendering tiles requires connectivity to the tile server. [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/)

## Root commands

| Command                    | Purpose                                            |
| -------------------------- | -------------------------------------------------- |
| `npm.cmd run dev`          | Run Vite and the Express API in watch mode.        |
| `npm.cmd run lint`         | Lint both workspaces with ESLint.                  |
| `npm.cmd run format:check` | Check Prettier formatting.                         |
| `npm.cmd run format`       | Apply Prettier formatting.                         |
| `npm.cmd test`             | Run Jest and Supertest without a MongoDB instance. |
| `npm.cmd run build`        | Build the React app into `client/dist`.            |
| `npm.cmd start`            | Start the Express API without watch mode.          |

For deployment, build the client, serve `client/dist` with a static host, and route `/api` on the same origin to Express. Set `NODE_ENV=production`, `MONGODB_URI`, and `JWT_SECRET` for the API process. The server runs directly as JavaScript ES modules. Tailwind CSS 4 is configured through its Vite plugin and the stylesheet import. [Tailwind CSS Vite setup](https://tailwindcss.com/docs/installation/using-vite)

## Project layout

- `client/src` contains the Vite entry point and React map preview.
- `server/src/app.js` configures Express and can be imported by tests without opening a port or connecting to MongoDB.
- `server/src/server.js` validates the environment, connects to MongoDB when configured, and starts the HTTP server.
- `server/src/routes` and `server/src/controllers` define and handle the versioned API.
- `server/src/middleware` contains request validation and centralized JSON errors. Feature-specific Zod schemas belong in `server/src/validation`.
- `server/src/services` contains the database connection. Mongoose models belong in `server/src/models` as features are added.
- `server/test` contains the API integration tests. Argon2 and JSON Web Token libraries are installed for the authentication phase.
