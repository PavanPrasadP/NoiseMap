# NoiseMap

NoiseMap is a smart urban noise pollution monitoring and intelligence platform for Chennai. It provides an overview dashboard, live map, analytics, monitoring stations, alerts, data sources, and project information.

## Technologies

- Frontend: HTML, CSS, vanilla JavaScript, Chart.js, and Leaflet
- Backend: Node.js, Express, and the Reclaim Chennai data provider
- Tests: Node.js built-in test runner

## Local setup

```powershell
npm install
npm start
```

Open `http://127.0.0.1:3000/`. The frontend uses the same-origin `/api` endpoints by default, so local development works with the Express backend without additional configuration.

To run the backend in watch mode, use `npm run dev`. Run tests with:

```powershell
npm test
```

## Build the static frontend

```powershell
npm run build
```

This writes the deployable static site to `dist/`. The build copies only `public/`, generates static entry points for the seven pages (plus the dashboard alias), and creates a runtime API configuration file. Backend files, `.env` files, and server-side secrets are not included in the Pages artifact.

## GitHub Pages deployment

The [GitHub Actions workflow](.github/workflows/deploy.yml) builds and deploys `dist/` on every push to `main`. It can also be started manually from the repository's **Actions** tab using **Deploy NoiseMap to GitHub Pages → Run workflow**.

For a project repository, the published URL has this form:

```text
https://<OWNER>.github.io/<REPOSITORY>/
```

The build automatically sets the repository subdirectory base path, including for all page links and static assets. To publish, open **Repository → Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**, and save. No deploy key or personal access token is required.

## Backend hosting and API configuration

GitHub Pages serves static files only; it cannot run `server.js`. Host the Node.js backend separately on a Node-compatible service, expose its HTTPS URL, and allow browser requests from the published Pages origin with CORS. The backend continues to provide `/api/health`, `/api/dashboard`, `/api/stations`, `/api/readings`, `/api/analytics`, and `/api/alerts`.

Configure the backend's public base URL as a **repository variable** named `NOISEMAP_API_BASE_URL` under **Settings → Secrets and variables → Actions → Variables** (for example, `https://api.example.com`). The value is not a secret; do not put API keys or other credentials in frontend configuration or repository variables. Keep private credentials in the backend host's server-side environment.

The build writes this value into `dist/js/config.js`. If the variable is unset, the frontend checks the site's `/api` endpoint; the pages show an API-unavailable message when no backend responds. For local Express development, the default remains same-origin `/api`. Do not add a trailing `/api` to the variable; it should be the backend origin/base URL.

## Troubleshooting

- **Pages deployment does not start:** confirm the branch is `main` or run the workflow manually in **Actions**.
- **Pages reports that its source is not configured:** set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
- **The site loads but reports the API unavailable:** verify `NOISEMAP_API_BASE_URL`, that the backend is public and healthy, and that its CORS policy allows the Pages origin.
- **A workflow build rejects the API URL:** use an absolute `http://` or `https://` URL. Production builds reject localhost addresses.
- **A new page or asset is missing:** add it to `public/` and rebuild; deploy only `dist/`.
- **Charts, maps, or fonts do not appear:** allow the required third-party CDN requests and OpenStreetMap tile requests in the browser/network policy.

Reclaim Chennai is the currently verified real data source. Readings are labeled `REAL` or `HISTORICAL`; the app does not substitute simulated readings when a provider or backend is unavailable.
