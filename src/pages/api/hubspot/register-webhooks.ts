import type { APIRoute } from 'astro';
import { registerHubSpotWebhooksForConnectedAccount } from '../../../lib/hubspot/register-webhooks';
import { errorResponse, jsonResponse } from '../../../lib/http';

export const POST: APIRoute = async () => {
  try {
    const result = await registerHubSpotWebhooksForConnectedAccount();
    if (!result.registered) {
      return jsonResponse(result, 400);
    }
    return jsonResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to register webhooks';
    return errorResponse(message, 500);
  }
};
