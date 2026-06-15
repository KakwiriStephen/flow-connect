# FlowConnect

Wix CLI app — bi-directional HubSpot contact sync and Wix form lead capture with UTM attribution.

**Reviewer guide:** [SUBMISSION.md](./SUBMISSION.md)  
**Repository:** https://github.com/KakwiriStephen/flow-connect

## Quick start

```bash
cd flow-connect
npm install
cp .env.example .env.local
# Fill in HubSpot OAuth credentials (see below)
npx wix env pull
npm run dev
```

Open the **Dashboard** link from the terminal (not `http://localhost:4321` directly).

## HubSpot setup

1. Create a HubSpot OAuth app (Developer Projects or Legacy Public App)
2. In the app **Auth** tab, set redirect URL: `http://localhost:4322` (local dev — see note below)
3. In **Auth → Scopes**, add these as **Required** scopes (must match FlowConnect exactly):

   - `oauth`
   - `crm.objects.contacts.read`
   - `crm.objects.contacts.write`
   - `crm.schemas.contacts.read`

   Do **not** add `crm.schemas.contacts.write` to the authorize URL unless it is also **Required** in HubSpot Auth (requesting an unconfigured scope causes a mismatch error). To auto-create custom HubSpot properties, add `crm.schemas.contacts.write` in HubSpot Auth and set:
   ```env
   HUBSPOT_OAUTH_SCOPES=oauth crm.objects.contacts.read crm.objects.contacts.write crm.schemas.contacts.read crm.schemas.contacts.write
   ```

   After changing scopes, use **Connect HubSpot** again from the dashboard (don’t reuse an old bookmarked authorize link).

4. Copy Client ID + Secret to `.env.local`:

```env
HUBSPOT_CLIENT_ID=your-client-id
HUBSPOT_CLIENT_SECRET=your-client-secret
# Optional — auto-resolved from OAuth token if omitted
HUBSPOT_APP_ID=your-hubspot-app-id
FLOWCONNECT_PUBLIC_BASE_URL=http://localhost:4321
```

5. In the FlowConnect dashboard → **Connect HubSpot**

`HUBSPOT_APP_ID` is optional: on connect, FlowConnect resolves it from the OAuth access token when webhook registration runs.

### Wix app permissions (required for HubSpot → Wix)

In [Wix Dev Center → Permissions](https://dev.wix.com/app-selector?actionUrl=https%3A%2F%2Fdev.wix.com%2Fapps%2F%7BappId%7D%2Fdev-center-permissions) for this app, add:

- **Read Contacts** (`SCOPE.DC-CONTACTS.READ-CONTACTS`)
- **Manage Contacts** (`SCOPE.DC-CONTACTS.MANAGE-CONTACTS`)

Then `npm run release`, reinstall/update the app on your dev site, and reconnect HubSpot. Without these scopes, inbound sync fails with HTTP 403 when writing Wix contacts.

After release, set `FLOWCONNECT_PUBLIC_BASE_URL` and `HUBSPOT_OAUTH_REDIRECT_URI` to your production URLs.

### HubSpot → Wix (inbound sync)

Wix CLI production URLs (`https://{appId}.wix.run`) **cannot receive external POST webhooks** from HubSpot. FlowConnect supports two production-safe inbound paths:

#### Option A — Webhook relay (real-time, recommended)

Deploy the self-hosted relay in [`relay/`](./relay/README.md):

```bash
npm run relay   # local test on :8787
```

Production:

1. Deploy `relay/server.ts` to Railway / Render / Fly.io with HTTPS
2. Set relay env: `WIX_CLIENT_ID`, `WIX_CLIENT_SECRET`, `HUBSPOT_CLIENT_SECRET`
3. Set on Wix app: `FLOWCONNECT_WEBHOOK_RELAY_URL=https://your-relay.example.com`
4. `npm run release` → dashboard → **Re-register webhooks**

#### Option B — Automatic polling (no extra deploy)

When no relay URL is configured, FlowConnect polls HubSpot for recently modified contacts:

- Every 3 minutes while the dashboard is open
- After Wix → HubSpot contact events
- **Sync from HubSpot now** button in the dashboard

This meets the assignment spec (“webhooks **or polling** if webhook setup isn’t available”).

#### Local dev

HubSpot webhooks work against `http://localhost:4321` when `npm run dev` is running.

```bash
FLOWCONNECT_PUBLIC_BASE_URL=http://localhost:4321
```

Or use the relay locally: `npm run relay` + ngrok → set `FLOWCONNECT_WEBHOOK_RELAY_URL`.

### HubSpot OAuth redirect (403 on wix.run)

Wix blocks **unauthenticated** browser visits to `https://{appId}.wix.run/...` (403 Forbidden). HubSpot’s OAuth redirect opens in a popup **without** Wix login cookies, so **do not** use `…/hubspot-oauth-callback.html` on `wix.run` as the redirect URL.

**Working setup (dev + production dashboard):**

1. HubSpot app → Auth → Redirect URL: **`http://localhost:4322`**
2. `.env.local`: `HUBSPOT_OAUTH_REDIRECT_URI=http://localhost:4322`
3. Keep **`npm run dev`** running (starts the callback server on port 4322)
4. Connect from the FlowConnect dashboard — the popup returns to localhost, then posts the code back to the dashboard

`FLOWCONNECT_PUBLIC_BASE_URL` can still be your `https://….wix.run` URL for webhooks after release.

## Features

- **OAuth connect/disconnect** from Wix dashboard
- **Field mapping UI** — map Wix contact/form fields to HubSpot properties with direction and transform
- **Wix → HubSpot sync** — contact created/updated events
- **HubSpot → Wix sync** — webhook relay (self-hosted) or automatic HubSpot polling
- **Form submissions → HubSpot** — with UTM/page/referrer attribution
- **Loop prevention** — sync ID, origin tags, property hash dedupe, timestamp conflict rule
- **Sync error visibility** — dashboard panel + `GET /api/sync/errors`
- **Disconnect cleanup** — revokes HubSpot token and unregisters webhooks

See [API_PLAN.md](./API_PLAN.md) for integration details and [ACCEPTANCE_TESTS.md](./ACCEPTANCE_TESTS.md) for test procedures.

## Testing

### Contact sync (Wix → HubSpot)

1. Connect HubSpot in dashboard
2. Create or update a contact in Wix CRM
3. Verify contact appears/updates in HubSpot with mapped fields

### Contact sync (HubSpot → Wix)

**With webhook relay:** update a contact in HubSpot → appears in Wix within ~60 seconds.

**With polling (default in production):** open the FlowConnect dashboard, click **Sync from HubSpot now**, or wait for automatic polling (every 3 min while dashboard is open).

### Form submission

1. Ensure UTM embedded script is active on site
2. Submit a Wix form with email field
3. Verify HubSpot contact with `wix_utm_*` properties

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local dev (ports 4321 + 4322 OAuth callback) |
| `npm run build` | Production build |
| `npm run release` | Deploy to Wix |
| `npm run relay` | Start self-hosted HubSpot webhook relay |
| `npm run typecheck` | TypeScript check |

## Project structure

```
src/
  extensions/backend/events/   # Wix contact + form event handlers
  extensions/backend/data-collections/
  extensions/dashboard/        # Connect + mapping UI
  extensions/site/embedded-scripts/utm-capture/
  lib/hubspot/                 # OAuth, webhooks, properties
  lib/sync/                    # Sync engine, mapper, store
  pages/api/                   # HTTP endpoints
```
