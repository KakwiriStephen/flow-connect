# FlowConnect Webhook Relay

Self-hosted inbound webhook receiver for HubSpot → Wix contact sync.

## Why this exists

Wix CLI production URLs (`https://{appId}.wix.run`) **cannot receive external POST requests** from HubSpot. The relay runs on your own HTTPS host and reuses FlowConnect's sync engine.

## Quick start (local)

```bash
cd flow-connect
npm install
npm run relay
```

Webhook URL for HubSpot (dev):

```
http://localhost:8787/api/hubspot/webhook?instanceId=YOUR_WIX_INSTANCE_ID
```

Find your instance ID in the Wix dashboard URL or FlowConnect connection record.

## Production deploy

### Option A — Render (stable URL, recommended)

1. Push this repo to GitHub and create a **Web Service** on [Render](https://render.com) using `render.yaml`.
2. Set these secrets in Render:
   - `WIX_CLIENT_ID`
   - `WIX_CLIENT_SECRET`
   - `HUBSPOT_CLIENT_SECRET`
   - `HUBSPOT_CLIENT_ID` (optional, for token refresh scripts)
3. Copy your Render URL (e.g. `https://flowconnect-relay.onrender.com`).
4. Set on the **Wix app**:
   ```bash
   npx wix env set --key FLOWCONNECT_WEBHOOK_RELAY_URL --value "https://your-relay.onrender.com"
   npm run release
   ```
5. Register HubSpot webhooks (see below).

### Option B — ngrok (quick test; URL changes on restart)

```bash
npm run relay          # terminal 1 — port 8787
ngrok http 8787        # terminal 2 — copy https URL
npx wix env set --key FLOWCONNECT_WEBHOOK_RELAY_URL --value "https://YOUR.ngrok-free.app"
npm run release
```

Keep both processes running. Free ngrok URLs change when you restart the tunnel.

## Register HubSpot webhooks

HubSpot webhook **target URL** must be set in your [HubSpot developer app](https://developers.hubspot.com/) → **Apps** → your app → **Webhooks**:

```
https://YOUR-RELAY-HOST/api/hubspot/webhook?instanceId=585b1a96-f044-4066-961b-5bcdf394095a
```

Enable subscriptions: `contact.creation`, `contact.propertyChange`.

Then open **FlowConnect dashboard** → **Re-register webhooks**, or run:

```bash
npm run relay:register
```

> **Note:** Programmatic registration requires HubSpot `developers-write` OAuth scope. If `relay:register` returns 401, set the target URL manually in the HubSpot app Webhooks tab (steps above).

## Health check

```
GET https://your-relay.example.com/health
```

## Fallback: polling

If you do not deploy the relay, FlowConnect uses **HubSpot polling** in production:

- Automatic poll every 3 minutes while the dashboard is open
- Poll after Wix → HubSpot contact events
- **Sync from HubSpot now** button in the dashboard

Polling meets the assignment requirement when webhooks are unavailable; the relay provides real-time inbound sync.
