# Changelog (demo-ready release)

## SOC dashboard

- Four tabs: Overview, Threats, Traffic, Security lab
- Working **Refresh** (stats, users, map, charts, alert feed)
- Scrollable **alert feed** with visible scrollbar and “More below” hint
- Full **6-attack demo** (`POST /api/simulate/demo-all`)
- Real **session map** (browser GPS + IP geolocation)
- Removed blocking DEFCON fullscreen popup; inline threat strip instead

## Chat

- **Live attack lab**: replay, tamper, MITM, brute force, unknown device, session hijack
- Classification levels, trust %, key verify QR
- Replay blocked at server with `message:rejected` toast

## Backend

- `services/geolocation.js` — IP lookup + `session:geo` socket handler
- `routes/demo.js` — live threat triggers for chat demos
- Replay detection emits SOC alert + sender rejection

## Cleanup

- Removed unused `DefconAlert.jsx`, `Activeusers.jsx`, duplicate `dashboard-additions.css`
- Added `DEMO.md`, `PROJECT_STRUCTURE.md`
