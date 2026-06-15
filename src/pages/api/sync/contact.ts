import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/http';
import { syncWixContactToHubSpot } from '../../../lib/sync/engine';
import { resolveWixInstanceId } from '../../../lib/wix/resolve-instance-id';
import { runWithInstanceIdHint } from '../../../lib/wix/sync-context';

export const POST: APIRoute = async ({ request }) => {
  if (!import.meta.env.DEV) {
    return jsonResponse({ error: 'Not found' }, 404);
  }

  let body: { wixContactId?: string; instanceId?: string };
  try {
    body = (await request.json()) as { wixContactId?: string; instanceId?: string };
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  if (!body.wixContactId) {
    return jsonResponse({ error: 'Missing wixContactId' }, 400);
  }

  const instanceId = body.instanceId ?? (await resolveWixInstanceId());
  if (!instanceId) {
    return jsonResponse({ error: 'Missing instanceId' }, 400);
  }

  await runWithInstanceIdHint(instanceId, async () => {
    await syncWixContactToHubSpot(body.wixContactId!);
  });

  return jsonResponse({ ok: true, wixContactId: body.wixContactId });
};
