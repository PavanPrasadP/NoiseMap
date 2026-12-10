# NoiseMap

NoiseMap is a smart urban noise pollution monitoring and intelligence platform for Chennai.

## Requirements

- Node.js 18 or newer
- npm
- Internet access for Reclaim Chennai, Leaflet tiles and CDN assets

## Install and run

```powershell
npm install
npm start
```

Open `http://127.0.0.1:3000/`.

## Test

```powershell
npm test
```

## Public routes

- `/` and `/dashboard` — Environmental Noise Overview
- `/map` — Live Noise Monitoring Map
- `/analytics` — Analytics and reports
- `/stations` — Monitoring Stations
- `/alerts` — Noise Alerts
- `/sources` — Data Sources
- `/about` — About NoiseMap

## API routes

- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/stations`
- `GET /api/stations/:id`
- `GET /api/stations/:id/readings?hours=24`
- `GET /api/readings/latest`
- `GET /api/analytics/noise?hours=24`
- `GET /api/alerts`
- `POST /api/alerts/thresholds`

Reclaim Chennai is the currently verified real data source. The app labels provider readings as `REAL` or `HISTORICAL` and never substitutes simulated readings when the external API fails.
