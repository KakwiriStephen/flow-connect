/**
 * Register HubSpot webhooks to point at the relay URL.
 * Usage: npx tsx scripts/register-relay-webhooks.ts
 *
 * Preferred auth: HUBSPOT_DEVELOPER_API_KEY in .env.local (HubSpot app → Auth tab).
 * Fallback: connected HubSpot OAuth token (requires developers-write scope).
 */
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { registerHubSpotWebhooks } from '../src/lib/hubspot/webhooks';

const root = fileURLToPath(new URL('..', import.meta.url));
Object.assign(process.env, loadEnv('', root, ''));

const instanceId = process.env.WIX_RELAY_INSTANCE_ID ?? '585b1a96-f044-4066-961b-5bcdf394095a';
const relayBase =
  process.env.FLOWCONNECT_WEBHOOK_RELAY_URL?.replace(/\/$/, '') ??
  'https://34b7-41-90-140-73.ngrok-free.app';

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set in .env.local`);
  }
  return value.replace(/^"|"$/g, '');
}

async function getHubSpotAccessTokenFromConnection(): Promise<string | undefined> {
  if (process.env.HUBSPOT_DEVELOPER_API_KEY) {
    return undefined;
  }

  const tokRes = await fetch('https://www.wixapis.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instance_id: instanceId,
      client_id: readEnv('WIX_CLIENT_ID'),
      client_secret: readEnv('WIX_CLIENT_SECRET'),
      grant_type: 'client_credentials',
    }),
  });
  const { access_token: wixAppToken } = (await tokRes.json()) as { access_token?: string };
  if (!wixAppToken) {
    throw new Error('Failed to obtain Wix app token');
  }

  const q = await fetch('https://www.wixapis.com/wix-data/v2/items/query', {
    method: 'POST',
    headers: { Authorization: wixAppToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataCollectionId: '@ngottakakwiri/flow-connect/hubspot-connection',
      query: { paging: { limit: 1 } },
    }),
  });
  const connection = ((await q.json()) as { dataItems?: Array<{ data?: { refreshToken?: string } }> })
    .dataItems?.[0]?.data;
  if (!connection?.refreshToken) {
    throw new Error('HubSpot is not connected');
  }

  const refresh = await fetch('https://api.hubapi.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: readEnv('HUBSPOT_CLIENT_ID'),
      client_secret: readEnv('HUBSPOT_CLIENT_SECRET'),
      refresh_token: connection.refreshToken,
    }),
  });
  const refreshed = (await refresh.json()) as { access_token?: string };
  return refreshed.access_token;
}

async function main() {
  const webhookUrl = `${relayBase}/api/hubspot/webhook?instanceId=${instanceId}`;
  const accessToken = await getHubSpotAccessTokenFromConnection();
  const result = await registerHubSpotWebhooks(accessToken, webhookUrl);
  console.log(JSON.stringify({ webhookUrl, ...result }, null, 2));
  if (!result.targetUrlSet || result.subscriptions.length < 5) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
