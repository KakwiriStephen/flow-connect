import type { APIRoute } from 'astro';
import { getConnection } from '../../../lib/hubspot/client';
import { disconnectHubSpot } from '../../../lib/hubspot/disconnect';
import { pollHubSpotContacts } from '../../../lib/hubspot/polling-sync';
import {
  getConfiguredPublicBaseUrl,
  getConfiguredWebhookUrl,
  getInboundSyncMode,
  getWebhookRelayBaseUrl,
  isInboundWebhookDeliverable,
} from '../../../lib/env';
import { jsonResponse } from '../../../lib/http';

export const GET: APIRoute = async () => {
  const publicBaseUrl = getConfiguredPublicBaseUrl();
  let connection = await getConnection();
  const webhookUrl = getConfiguredWebhookUrl(connection?.wixInstanceId);
  const inboundSyncMode = getInboundSyncMode();
  const webhooksEnabled = isInboundWebhookDeliverable();

    if (connection && inboundSyncMode === 'polling') {
    try {
      await pollHubSpotContacts({ force: true });
      connection = await getConnection();
    } catch {
      // Status should still load if polling fails; errors are recorded separately.
    }
  }

  if (!connection) {
    return jsonResponse({
      connected: false,
      publicBaseUrl,
      webhookRelayUrl: getWebhookRelayBaseUrl(),
      webhookUrl,
      webhooksEnabled,
      inboundSyncMode,
    });
  }

  return jsonResponse({
    connected: true,
    portalId: connection.portalId,
    connectedAt: connection.connectedAt,
    lastHubSpotPollAt: connection.lastHubSpotPollAt,
    publicBaseUrl,
    webhookRelayUrl: getWebhookRelayBaseUrl(),
    webhookUrl,
    webhooksEnabled,
    inboundSyncMode,
  });
};

export const DELETE: APIRoute = async () => {
  await disconnectHubSpot();
  return jsonResponse({ connected: false });
};
