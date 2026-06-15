import type { APIRoute } from 'astro';
import { getInboundSyncMode } from '../../../lib/env';
import { pollHubSpotContacts } from '../../../lib/hubspot/polling-sync';
import { jsonResponse } from '../../../lib/http';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = request.headers.get('Content-Type')?.includes('application/json')
      ? ((await request.json().catch(() => ({}))) as { force?: boolean })
      : {};
    const result = await pollHubSpotContacts({ force: body.force === true });
    return jsonResponse({
      ok: true,
      mode: getInboundSyncMode(),
      ...result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'HubSpot poll failed';
    return jsonResponse({ error: message }, 500);
  }
};
