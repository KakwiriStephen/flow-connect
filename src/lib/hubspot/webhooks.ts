import { getHubSpotAppId } from '../env';
import { readRuntimeEnv } from '../runtime-env';
import { resolveHubSpotAppId } from './app-id';
import { hubSpotFetch } from './client';

function isDuplicateSubscriptionError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    message.includes('409') ||
    lower.includes('already') ||
    lower.includes('duplicate subscription')
  );
}
const CONTACT_CREATION_EVENT = 'contact.creation' as const;
const CONTACT_PROPERTY_SUBSCRIPTIONS = ['firstname', 'lastname', 'email', 'phone'] as const;

type WebhookSubscription = { id?: number; eventType?: string };

export type HubSpotWebhookRegistrationResult = {
  appId?: string;
  targetUrlSet: boolean;
  subscriptions: string[];
  errors: string[];
  authMethod?: 'developer_api_key' | 'oauth';
};

function getHubSpotDeveloperApiKey(): string | undefined {
  return readRuntimeEnv('HUBSPOT_DEVELOPER_API_KEY');
}

async function hubSpotDeveloperFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const hapikey = getHubSpotDeveloperApiKey();
  if (!hapikey) {
    throw new Error('HUBSPOT_DEVELOPER_API_KEY is not configured');
  }

  const url = new URL(`https://api.hubapi.com${path}`);
  url.searchParams.set('hapikey', hapikey);

  const response = await fetch(url.toString(), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HubSpot API error (${response.status}): ${text.slice(0, 200)}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

async function webhookFetch<T>(
  accessToken: string | undefined,
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (getHubSpotDeveloperApiKey()) {
    return hubSpotDeveloperFetch<T>(path, init);
  }
  if (!accessToken) {
    throw new Error(
      'HubSpot webhook registration requires HUBSPOT_DEVELOPER_API_KEY or a connected OAuth token with developers-write scope.',
    );
  }
  return hubSpotFetch<T>(accessToken, path, init);
}

async function resolveAppId(accessToken?: string): Promise<string | undefined> {
  const configured = getHubSpotAppId();
  if (configured) {
    return configured;
  }
  if (!accessToken) {
    return undefined;
  }
  return resolveHubSpotAppId(accessToken);
}

export async function registerHubSpotWebhooks(
  accessToken: string | undefined,
  targetUrl: string,
): Promise<HubSpotWebhookRegistrationResult> {
  const result: HubSpotWebhookRegistrationResult = {
    targetUrlSet: false,
    subscriptions: [],
    errors: [],
    authMethod: getHubSpotDeveloperApiKey() ? 'developer_api_key' : 'oauth',
  };

  const appId = await resolveAppId(accessToken);
  if (!appId) {
    result.errors.push(
      'HubSpot app ID not found. Set HUBSPOT_APP_ID in .env.local or reconnect HubSpot.',
    );
    return result;
  }
  result.appId = appId;

  try {
    await webhookFetch(accessToken, `/webhooks/v3/${appId}/settings`, {
      method: 'PUT',
      body: JSON.stringify({
        targetUrl,
        throttling: {
          maxConcurrentRequests: 10,
        },
      }),
    });
    result.targetUrlSet = true;
  } catch (err) {
    result.errors.push(
      `Failed to set webhook target URL: ${err instanceof Error ? err.message : 'unknown error'}`,
    );
  }

  try {
    await webhookFetch(accessToken, `/webhooks/v3/${appId}/subscriptions`, {
      method: 'POST',
      body: JSON.stringify({ eventType: CONTACT_CREATION_EVENT, active: true }),
    });
    result.subscriptions.push(CONTACT_CREATION_EVENT);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    if (isDuplicateSubscriptionError(message)) {
      result.subscriptions.push(CONTACT_CREATION_EVENT);
    } else {
      result.errors.push(`Failed to subscribe to ${CONTACT_CREATION_EVENT}: ${message}`);
    }
  }

  for (const propertyName of CONTACT_PROPERTY_SUBSCRIPTIONS) {
    const label = `contact.propertyChange:${propertyName}`;
    try {
      await webhookFetch(accessToken, `/webhooks/v3/${appId}/subscriptions`, {
        method: 'POST',
        body: JSON.stringify({
          eventType: 'contact.propertyChange',
          propertyName,
          active: true,
        }),
      });
      result.subscriptions.push(label);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      if (isDuplicateSubscriptionError(message)) {
        result.subscriptions.push(label);
        continue;
      }
      result.errors.push(`Failed to subscribe to ${label}: ${message}`);
    }
  }

  return result;
}

export async function unregisterHubSpotWebhooks(accessToken: string): Promise<void> {
  const appId = await resolveAppId(accessToken);
  if (!appId) {
    return;
  }

  try {
    const subscriptions = await hubSpotFetch<WebhookSubscription[]>(
      accessToken,
      `/webhooks/v3/${appId}/subscriptions`,
    );
    for (const subscription of subscriptions) {
      if (subscription.id == null) {
        continue;
      }
      try {
        await hubSpotFetch(
          accessToken,
          `/webhooks/v3/${appId}/subscriptions/${subscription.id}`,
          { method: 'DELETE' },
        );
      } catch {
        // Best effort per subscription.
      }
    }
  } catch {
    // Webhook API may be unavailable with portal token — best effort.
  }
}
