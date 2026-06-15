import { getConfiguredWebhookUrl, isInboundWebhookDeliverable } from '../env';
import { getConnection, getValidAccessToken } from './client';
import { registerHubSpotWebhooks } from './webhooks';

export type WebhookSetupResult = {
  webhookUrl: string;
  registered: boolean;
  skippedReason?: string;
  hubspotAppId?: string;
  subscribedEvents?: string[];
};

export async function registerHubSpotWebhooksFromEnv(
  accessToken: string,
  instanceId?: string,
): Promise<WebhookSetupResult> {
  const webhookUrl = getConfiguredWebhookUrl(instanceId);

  if (!webhookUrl) {
    return {
      webhookUrl: '',
      registered: false,
      skippedReason: 'Set FLOWCONNECT_PUBLIC_BASE_URL in .env.local (HTTPS URL after release).',
    };
  }

  if (!isInboundWebhookDeliverable()) {
    return {
      webhookUrl,
      registered: false,
      skippedReason:
        'Production wix.run URLs cannot receive external HubSpot webhooks. Set FLOWCONNECT_WEBHOOK_RELAY_URL to your self-hosted relay HTTPS URL, or rely on automatic HubSpot polling.',
    };
  }

  if (!webhookUrl.startsWith('https://')) {
    return {
      webhookUrl,
      registered: false,
      skippedReason:
        'Webhook URL must be HTTPS. HubSpot cannot reach localhost — use your wix.run URL after npm run release.',
    };
  }

  const registration = await registerHubSpotWebhooks(accessToken, webhookUrl);
  const registered =
    registration.targetUrlSet &&
    registration.subscriptions.length >= 5 &&
    registration.errors.length === 0;

  return {
    webhookUrl,
    registered,
    hubspotAppId: registration.appId,
    subscribedEvents: registration.subscriptions,
    skippedReason: registered
      ? undefined
      : registration.errors.join(' ') ||
        'HubSpot webhook registration incomplete. Check HUBSPOT_APP_ID and reconnect.',
  };
}

export async function registerHubSpotWebhooksForConnectedAccount(): Promise<WebhookSetupResult> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    throw new Error('HubSpot is not connected');
  }
  const connection = await getConnection();
  return registerHubSpotWebhooksFromEnv(accessToken, connection?.wixInstanceId);
}
