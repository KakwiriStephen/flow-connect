// @ts-nocheck — Node-only relay entrypoint (run via `npm run relay`, not Astro build).
/**
 * Self-hosted HubSpot webhook relay for FlowConnect.
 *
 * Wix CLI production URLs ({appId}.wix.run) cannot receive external POST webhooks.
 * Deploy this relay to Railway, Render, Fly.io, or any Node host with HTTPS, then set:
 *
 *   FLOWCONNECT_WEBHOOK_RELAY_URL=https://your-relay.example.com
 *
 * Required env (same as the Wix app):
 *   WIX_CLIENT_ID, WIX_CLIENT_SECRET, HUBSPOT_CLIENT_SECRET
 *
 * Run locally: npm run relay
 * HubSpot webhook URL: http://localhost:8787/api/hubspot/webhook?instanceId=YOUR_INSTANCE_ID
 */
import http from 'node:http';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { handleHubSpotWebhookRequest } from '../src/lib/hubspot/webhook-handler';
import { getWixAppAccessToken } from '../src/lib/wix/app-auth';
import { formatBearerToken } from '../src/lib/wix/rest-client';
import { runWithInstanceIdHint } from '../src/lib/wix/sync-context';

const root = fileURLToPath(new URL('..', import.meta.url));
Object.assign(process.env, loadEnv('', root, ''));

const port = Number(process.env.PORT ?? process.env.FLOWCONNECT_RELAY_PORT ?? 8787);

function buildWebhookRequestUrl(req: http.IncomingMessage, url: URL): string {
  const relayBase = process.env.FLOWCONNECT_WEBHOOK_RELAY_URL?.replace(/\/$/, '');
  if (relayBase) {
    return `${relayBase}${url.pathname}${url.search}`;
  }

  const proto = (req.headers['x-forwarded-proto'] as string | undefined) ?? 'https';
  const host =
    (req.headers['x-forwarded-host'] as string | undefined) ??
    req.headers.host ??
    `localhost:${port}`;
  return `${proto}://${host}${url.pathname}${url.search}`;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'flowconnect-webhook-relay' }));
    return;
  }

  if (req.method !== 'POST' || url.pathname !== '/api/hubspot/webhook') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  const instanceId = url.searchParams.get('instanceId') ?? undefined;
  if (!instanceId || instanceId === '00000000-0000-0000-0000-000000000000') {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'Missing instanceId query parameter on webhook URL.',
      }),
    );
    return;
  }

  const appToken = await getWixAppAccessToken(instanceId);
  if (!appToken) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Wix app token unavailable for this instance.' }));
    return;
  }

  try {
    const body = await readBody(req);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') {
        headers.set(key, value);
      } else if (Array.isArray(value)) {
        headers.set(key, value.join(', '));
      }
    }
    headers.set('Authorization', formatBearerToken(appToken));

    const request = new Request(buildWebhookRequestUrl(req, url), {
      method: 'POST',
      headers,
      body,
    });

    const response = await runWithInstanceIdHint(instanceId, () =>
      handleHubSpotWebhookRequest(request),
    );

    const responseBody = await response.text();
    res.writeHead(response.status, {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/json',
    });
    res.end(responseBody);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Webhook relay error';
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: message }));
  }
});

server.listen(port, () => {
  console.log(`FlowConnect webhook relay listening on http://localhost:${port}`);
  console.log(`Health: http://localhost:${port}/health`);
  console.log(
    `Webhook: http://localhost:${port}/api/hubspot/webhook?instanceId=YOUR_WIX_INSTANCE_ID`,
  );
});
