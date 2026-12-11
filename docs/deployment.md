# Deploy AccessAble

Use one Node web service for the built React application and the Express API, backed by MongoDB Atlas. In production, Express serves `client/dist` and handles React Router navigations. The browser uses relative `/api/v1` URLs on the same origin. Vite's proxy is used only during development.

## Production environment

Set runtime values in the host's environment settings. For a local run, use PowerShell environment variables or an ignored root `.env`.

| Variable            | Local production                         | Render                                                                           |
| ------------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| `NODE_ENV`          | `production`                             | `production`                                                                     |
| `HOST`              | `127.0.0.1`                              | `0.0.0.0`                                                                        |
| `PORT`              | A free port, for example `5000`          | Use the port Render injects.                                                     |
| `MONGODB_URI`       | A local MongoDB URI with a database name | Secret Atlas driver URI with the intended database name.                         |
| `JWT_SECRET`        | Generate a local secret                  | Generate a separate production secret. At least 32 characters.                   |
| `TRUST_PROXY`       | Unset or `0` for a direct connection     | Configure the trusted proxy addresses or the verified number of forwarding hops. |
| `VITE_OSM_TILE_URL` | Optional HTTPS tile URL template         | Optional public, build-time setting. Use compatible attribution.                 |

Keep database and signing credentials in the server environment. The `VITE_` prefix is for public frontend configuration. The application uses 15-minute bearer tokens stored in React memory. For hosted traffic, the browser sends them over HTTPS and the hosting platform terminates TLS. Express adds HSTS when it recognizes a secure request. Use a fresh production signing secret and rotate any previously shared credentials.

### Local production run on Windows

From the repository root, with a running local MongoDB instance:

```powershell
npm.cmd ci --include=dev
npm.cmd run build
$env:NODE_ENV = 'production'
$env:HOST = '127.0.0.1'
$env:PORT = '5000'
$env:TRUST_PROXY = '0'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/accessable'
$env:JWT_SECRET = node -p "require('node:crypto').randomBytes(32).toString('hex')"
npm.cmd start
```

Use a stable secret in your ignored local configuration if you want to preserve tokens across restarts. Startup requires the built `client/dist/index.html`, a connection to MongoDB, and model index initialization before opening the HTTP port. The server logs a configuration or database failure without printing the connection URI.

In a second terminal, check the single origin.

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/v1/health
Invoke-RestMethod http://127.0.0.1:5000/api/v1/ready
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:5000/explore).StatusCode
```

The liveness route returns `200` independently of MongoDB. The readiness route returns `200` after a successful MongoDB ping and `503` when the database is unavailable. `/explore` returns the React shell. Unknown API routes and missing assets return `404`.

## Render with MongoDB Atlas

1. In Atlas, create a database user restricted to the application database. Grant it `readWrite` on that database so the application can initialize collections and indexes and use its normal read and write workflows. Use the Node.js driver connection string from Atlas, include the target database name, and URL-encode special characters in the credentials. [Atlas driver setup](https://www.mongodb.com/docs/atlas/driver-connection/)
2. In Render, create a **Web Service** linked to the branch that contains the production configuration. Use the npm workspace root as the service root. Copy the service's outbound address ranges from **Connect → Outbound** and add them to the Atlas IP access list. If the initial start fails while the access list is being configured, deploy again after the allowlist is active. [Render web services](https://render.com/docs/web-services) · [Render outbound addresses](https://render.com/docs/outbound-ip-addresses) · [Atlas network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
3. Apply the settings below and enter `MONGODB_URI` and `JWT_SECRET` in Render's secret environment settings. Use the Atlas URI as one value. The Node process runs in the foreground and uses Render's injected port. [Render deploy commands](https://render.com/docs/deploys) · [Render Node version selection](https://render.com/docs/node-version)

| Render setting    | Value                                                                      |
| ----------------- | -------------------------------------------------------------------------- |
| Runtime           | Node                                                                       |
| Root directory    | Repository root                                                            |
| Build command     | `npm ci --include=dev && npm run build`                                    |
| Start command     | `node server/src/server.js`                                                |
| Health check path | `/api/v1/ready`                                                            |
| `NODE_VERSION`    | A supported Node.js 24.x patch version. Local verification used `24.21.0`. |
| `NODE_ENV`        | `production`                                                               |
| `HOST`            | `0.0.0.0`                                                                  |

The build installs development dependencies because Vite and the Tailwind build plugin are needed to build `client/dist`. The web service serves that directory alongside the API. [Render health checks](https://render.com/docs/health-checks)

### Proxy and HTTPS

Render provides TLS and redirects public HTTP traffic at its edge. Use the HTTPS URL provided in the dashboard. Configure `TRUST_PROXY` for the actual inbound forwarding path. Use `1` for a single trusted forwarding hop when every request reaches Express through that hop and the proxy controls the forwarded headers. With additional proxies, use verified proxy addresses or CIDR ranges, or a fixed hop count when every origin path has that length. Verify per-client rate limiting and HTTPS detection on the hosted service. Render's outbound Atlas ranges describe a different network path. [Render TLS](https://render.com/docs/tls) · [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

Production responses carry a content security policy, clickjacking and MIME protections, and a geolocation permission policy. The policy permits inline styles used by Leaflet, embedded fonts generated by Vite, and HTTPS images used by tile providers. Rate limit counters are local to each process.

### Hosted acceptance checks

For an assessment database where fictional records are intended, run the existing demo seed from an authorized operator machine using `NODE_ENV=development` and that database's URI. Register a separate reviewer account and promote it using the [demo admin procedure](../README.md#seed-data-and-demo-admin). The production startup command never seeds data or creates admins. Allowlist the operator machine only when needed and keep credentials in the operator environment.

1. Confirm the service passed its Render health check. Open `/api/v1/health` and `/api/v1/ready` over HTTPS.
2. Open `/` and reload `/explore` directly. Check that the site renders, a missing API route returns JSON `404`, and a missing JavaScript asset returns `404`. Confirm public HTTP redirects to HTTPS.
3. Register a test member and sign in. Confirm authenticated requests use the same HTTPS origin. Submit a fictional place, approve it from a separately authorized admin account, and confirm it appears in public discovery.
4. Reload the approved place's direct detail URL. Confirm it still loads with its accessibility observations and that the public response excludes private moderation information.

If the listener fails before port binding, check the application startup log and the build output. Atlas connection failures usually need a check of the URI, database user, and network access list. Index initialization also needs appropriate database permissions and compatible existing records. A later `503` from readiness means the service cannot currently ping MongoDB.

## Local verification results

- A clean workspace install and `npm.cmd run build` succeeded in a temporary copy on Windows with Node.js 24.21.0 and npm 11.19.0. The install used the lockfile and a populated npm cache. Native bcrypt and Argon2 hash verification also passed. npm reported warnings for deprecated transitive `glob` versions and uncovered install scripts.
- `npm.cmd start` ran with `NODE_ENV=production` against an isolated MongoDB 8.0.40 instance on loopback. Index initialization succeeded. Liveness and readiness returned `200`, direct React route loads returned HTML, and missing API routes and assets returned JSON `404`. A simulated forwarded HTTPS request returned HSTS with one-hop proxy trust configured.
- The demo seed added 20 fictional venues. The nearby API returned six at the default origin and radius. Registration, login, and the bearer-authenticated profile returned `201`, `200`, and `200`. An ordinary member received `403` from the admin queue.
- `npm.cmd run release:check` passed lint, formatting, the production build, 41 unit tests, 33 MongoDB integration tests, and seven Chrome workflows. The browser tests use Express on one origin, including a direct reload of a place detail and the contribution-to-approval flow. The first run detected a blocked embedded font. The production policy now allows Vite's embedded fonts.
- After the disposable MongoDB instance was stopped, readiness returned `503` and liveness still returned `200`.

The Atlas connection, Render runtime and proxy, public TLS, and hosted workflows still require verification on the intended service.
