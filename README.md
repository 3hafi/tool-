# OpenWatch OSINT Dashboard

OpenWatch is an open-source OSINT-style web dashboard that aggregates public information in one place:

- Global OpenStreetMap base map.
- USGS recent earthquakes layer.
- NASA FIRMS wildfire hotspots layer.
- Public live camera streams.
- World news headlines from Reuters RSS.
- Correlated cross-source timeline.
- Source health panel for feed status.

## Run locally

```bash
node server.mjs
```

Open: `http://localhost:4173`

## Deploy so anyone with the link can access

### Render (free web service)
1. Push this repo to **your GitHub**.
2. In Render, create a **Web Service** from that repo.
3. Runtime: **Node**.
4. Build command: *(leave empty)*.
5. Start command: `node server.mjs`.
6. Deploy.
7. Use the exact URL Render gives you (for example `https://your-app-name.onrender.com`).

> Note: `https://openwatch.onrender.com` is only an example and will not work unless you own that app name.

## Quick deploy checks (if link is not working)

- Confirm your Render service status is **Live**.
- Confirm your Start Command is exactly `node server.mjs`.
- Open `https://<your-app>.onrender.com/api/health` and expect JSON `{ "ok": true, ... }`.
- Then open `https://<your-app>.onrender.com/`.

## Notes

- Sources are public and may rate-limit.
- Some feeds may be region-restricted.
