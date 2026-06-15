import { ensureHubSpotContactProperties } from './properties';
import { pollHubSpotContacts } from './polling-sync';
import { registerHubSpotWebhooksFromEnv, type WebhookSetupResult } from './register-webhooks';
import { isInboundWebhookDeliverable } from '../env';

export async function setupHubSpotAfterConnect(
  accessToken: string,
  _request: Request,
  instanceId?: string,
): Promise<WebhookSetupResult> {
  await ensureHubSpotContactProperties(accessToken);
  const webhookSetup = await registerHubSpotWebhooksFromEnv(accessToken, instanceId);

  if (!isInboundWebhookDeliverable()) {
    try {
      await pollHubSpotContacts({ force: true });
    } catch {
      // Initial poll is best-effort; dashboard polling continues afterward.
    }
  }

  return webhookSetup;
}
