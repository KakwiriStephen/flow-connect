import { getHubSpotClientSecret } from '../env';
import { isDevRuntime } from '../runtime-env';
import {
  fetchHubSpotContactProperties,
  syncHubSpotContactToWix,
} from '../sync/engine';

export type HubSpotWebhookEvent = {
  subscriptionType?: string;
  objectId?: number;
  portalId?: number;
};

export function normalizeHubSpotWebhookEvents(body: unknown): HubSpotWebhookEvent[] {
  if (Array.isArray(body)) {
    return body as HubSpotWebhookEvent[];
  }
  if (body && typeof body === 'object') {
    return [body as HubSpotWebhookEvent];
  }
  return [];
}

export async function verifyHubSpotWebhookSignature(
  request: Request,
  body: string,
): Promise<boolean> {
  const signature = request.headers.get('X-HubSpot-Signature-v3');
  const timestamp = request.headers.get('X-HubSpot-Request-Timestamp');
  if (!signature || !timestamp) {
    return isDevRuntime();
  }

  try {
    const secret = getHubSpotClientSecret();
    const requestUrl = new URL(request.url);
    const uri = `${requestUrl.origin}${requestUrl.pathname}${requestUrl.search}`;
    const source = `POST${uri}${body}${timestamp}`;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(source));
    const computed = btoa(String.fromCharCode(...new Uint8Array(digest)));
    return computed === signature;
  } catch {
    return false;
  }
}

export async function handleHubSpotWebhookEvents(events: HubSpotWebhookEvent[]): Promise<void> {
  for (const event of events) {
    const contactId = event.objectId != null ? String(event.objectId) : undefined;
    if (!contactId) {
      continue;
    }

    if (
      event.subscriptionType === 'contact.creation' ||
      event.subscriptionType === 'contact.propertyChange'
    ) {
      try {
        const properties = await fetchHubSpotContactProperties(contactId);
        await syncHubSpotContactToWix(contactId, properties);
      } catch (err) {
        console.error('[FlowConnect webhook]', contactId, err);
      }
    }
  }
}

export function resolveWebhookInstanceId(request: Request): string | undefined {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get('instanceId') ?? undefined;
  if (fromQuery && fromQuery !== '00000000-0000-0000-0000-000000000000') {
    return fromQuery;
  }
  return undefined;
}

export async function handleHubSpotWebhookRequest(request: Request): Promise<Response> {
  const body = await request.text();
  const valid = await verifyHubSpotWebhookSignature(request, body);
  if (!valid) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body) as unknown;
  } catch {
    return Response.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const events = normalizeHubSpotWebhookEvents(parsed);
  if (events.length === 0) {
    return Response.json({ ok: true, processed: 0 });
  }

  await handleHubSpotWebhookEvents(events);
  return Response.json({ ok: true, processed: events.length });
}
