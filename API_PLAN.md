# FlowConnect — API Plan

Wix CLI app that connects HubSpot to Wix for bi-directional contact sync and form lead capture.

## Feature #1 — Bi-directional contact sync

### Wix APIs

| API | Purpose |
|-----|---------|
| `@wix/crm` → `contacts.onContactCreated` | Push new Wix contacts to HubSpot |
| `@wix/crm` → `contacts.onContactUpdated` | Push Wix contact updates to HubSpot |
| `@wix/crm` → `contacts.getContact` / `createContact` / `updateContact` | Read/write Wix contacts on HubSpot→Wix sync |
| `@wix/data` (privileged collections) | Store OAuth tokens, field mappings, ID map, sync ledger |

### HubSpot APIs

| API | Purpose |
|-----|---------|
| OAuth authorize + `/oauth/v1/token` | Connect/disconnect, refresh tokens |
| CRM Contacts API (`/crm/v3/objects/contacts`) | Create/update contacts |
| CRM Search API (`/crm/v3/objects/contacts/search`) | Match by email when no ID map exists |
| CRM Properties API (`/crm/v3/properties/contacts`) | Create sync + attribution custom properties |
| Webhooks v3 (`/webhooks/v3/{appId}/subscriptions`) | Subscribe to `contact.creation` and `contact.propertyChange` |

### Loop prevention

- **ID map** (`contact-sync-map`): `wixContactId` ↔ `hubspotContactId`
- **Origin tag**: HubSpot property `wix_sync_origin=sync` on app-initiated writes
- **Correlation ID**: `wix_sync_id` on each sync operation
- **Sync ledger**: 60-second dedupe window by `syncId` and `propertyHash`
- **Conflict rule**: Compare Wix `_updatedDate` vs HubSpot `lastmodifieddate`; the newer record wins. Equal timestamps proceed (idempotency handles echoes).

### Inbound flow (HubSpot → Wix)

**Primary (real-time):** HubSpot webhook POST → self-hosted relay (`relay/server.ts`) → verify signature → sync engine → Wix CRM.

**Fallback (production default):** HubSpot CRM Search API poll for `lastmodifieddate >= lastPoll` → sync engine → Wix CRM. Runs automatically while the dashboard is open, after Wix outbound events, and on manual “Sync from HubSpot now”.

Wix CLI `wix.run` URLs cannot receive external webhooks ([Wix support request](https://support.wix.com/en/article/developer-request-adding-fixed-public-endpoints-for-wix-cli-apps)); polling satisfies the assignment when webhooks are unavailable.

1. HubSpot webhook POST → relay `/api/hubspot/webhook` **or** poll finds modified contact
2. Verify `X-HubSpot-Signature-v3` (webhooks only)
3. Fetch full contact properties (mapped fields + sync metadata)
4. Skip if `wix_sync_origin=sync` or dedupe ledger matches
5. Update/create Wix contact via elevated CRM API

---

## Feature #2 — Form & lead capture

**Approach:** Wix Forms UI → HubSpot CRM (not HubSpot form embed).

### Wix APIs

| API | Purpose |
|-----|---------|
| `@wix/forms` → `submissions.onSubmissionCreated` | Trigger on form submit |
| Embedded script (`utm-capture`) | Inject UTM/page/referrer hidden fields into forms |

### HubSpot APIs

| API | Purpose |
|-----|---------|
| CRM Contacts API | Create/update contact from submission |
| CRM Search API | Upsert by email |
| Custom properties | Store UTM + page context (see below) |

### Attribution properties (HubSpot contact properties)

| Property | Description |
|----------|-------------|
| `wix_utm_source` | UTM source |
| `wix_utm_medium` | UTM medium |
| `wix_utm_campaign` | UTM campaign |
| `wix_utm_term` | UTM term |
| `wix_utm_content` | UTM content |
| `wix_page_url` | Submission page URL |
| `wix_referrer` | Referrer |
| `wix_submitted_at` | ISO timestamp |
| `wix_form_id` | Wix form ID |

Created automatically on HubSpot connect via Properties API.

---

## Security

| Requirement | Implementation |
|-------------|----------------|
| OAuth 2.0 | HubSpot OAuth; secrets in `.env.local` / Wix env |
| Token storage | Encrypted Wix Data collection (`hubspot-connection`) |
| Token refresh | Automatic via `getValidAccessToken()` |
| No tokens in browser | Dashboard only receives `connected`, `portalId`, `connectedAt` |
| Authenticated API routes | `httpClient.fetchWithAuth` from dashboard |
| Webhook auth | HubSpot signature v3; app token injected for Wix CRM access |

### OAuth scopes (least privilege)

- `crm.objects.contacts.read`
- `crm.objects.contacts.write`
- `crm.schemas.contacts.read`
- `oauth`

(`crm.schemas.contacts.write` is optional — only if enabled as Required in HubSpot Auth.)

---

## HTTP endpoints

| Route | Auth | Purpose |
|-------|------|---------|
| `GET /api/hubspot/connect` | Dashboard | OAuth authorize URL |
| `POST /api/hubspot/oauth/exchange` | Dashboard | Exchange code, setup webhooks/properties |
| `GET /api/hubspot/status` | Dashboard | Connection status |
| `DELETE /api/hubspot/status` | Dashboard | Disconnect |
| `GET /api/hubspot/properties` | Dashboard | HubSpot property list for mapping UI |
| `POST /api/hubspot/webhook` | HubSpot signature | Inbound contact sync (local dev + relay) |
| `POST /api/sync/poll-hubspot` | Dashboard | Poll HubSpot for inbound contact changes |
| `GET/PUT /api/mappings` | Dashboard | Field mapping CRUD |

---

## Production notes

- Set `FLOWCONNECT_PUBLIC_BASE_URL` to your `wix.run` URL after `npm run release` (dashboard/API only — not for HubSpot webhooks)
- Set `FLOWCONNECT_WEBHOOK_RELAY_URL` to your self-hosted relay HTTPS URL for real-time inbound sync (see `relay/README.md`)
- Without a relay URL, inbound sync uses **HubSpot polling** automatically
- Set `HUBSPOT_OAUTH_REDIRECT_URI` to `http://localhost:4322` for OAuth (do not use wix.run for OAuth redirect)
- Set `HUBSPOT_APP_ID` for automatic webhook registration when relay URL is configured
- HubSpot cannot reach `localhost` for webhooks unless `npm run dev` or `npm run relay` is running
