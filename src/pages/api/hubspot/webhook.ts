import type { APIRoute } from 'astro';
import { handleHubSpotWebhookRequest } from '../../../lib/hubspot/webhook-handler';

export const POST: APIRoute = async ({ request }) => {
  return handleHubSpotWebhookRequest(request);
};
