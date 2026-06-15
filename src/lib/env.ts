import { HUBSPOT_OAUTH } from './constants';
import { readRuntimeEnv } from './runtime-env';

export function getHubSpotClientId(): string {
  const value = readRuntimeEnv('HUBSPOT_CLIENT_ID');
  if (!value) {
    throw new Error('HUBSPOT_CLIENT_ID is not configured in .env.local');
  }
  return value;
}

export function getHubSpotClientSecret(): string {
  const value = readRuntimeEnv('HUBSPOT_CLIENT_SECRET');
  if (!value) {
    throw new Error('HUBSPOT_CLIENT_SECRET is not configured in .env.local');
  }
  return value;
}

export function getHubSpotAppId(): string | undefined {
  const value = readRuntimeEnv('HUBSPOT_APP_ID');
  return value || undefined;
}

export function getConfiguredPublicBaseUrl(): string | undefined {
  const configured = import.meta.env.FLOWCONNECT_PUBLIC_BASE_URL;
  if (!configured) {
    return undefined;
  }
  return configured.replace(/\/$/, '');
}

export function getWebhookRelayBaseUrl(): string | undefined {
  const relay = readRuntimeEnv('FLOWCONNECT_WEBHOOK_RELAY_URL')?.trim();
  if (!relay) {
    return undefined;
  }
  return relay.replace(/\/$/, '');
}

export function buildWebhookUrl(baseUrl: string, instanceId?: string): string {
  const base = baseUrl.replace(/\/$/, '');
  const url = new URL(`${base}/api/hubspot/webhook`);
  if (instanceId) {
    url.searchParams.set('instanceId', instanceId);
  }
  return url.toString();
}

/** Base URL HubSpot should POST to for inbound contact sync. */
export function getInboundWebhookBaseUrl(): string | undefined {
  const relay = getWebhookRelayBaseUrl();
  if (relay) {
    return relay;
  }
  return getConfiguredPublicBaseUrl();
}

export function getConfiguredWebhookUrl(instanceId?: string): string | undefined {
  const base = getInboundWebhookBaseUrl();
  return base ? buildWebhookUrl(base, instanceId) : undefined;
}

export function isHttpsWebhookConfigured(): boolean {
  const webhookUrl = getConfiguredWebhookUrl();
  return Boolean(webhookUrl?.startsWith('https://'));
}

export type InboundSyncMode = 'webhook_relay' | 'polling' | 'webhook_local';

export function getInboundSyncMode(): InboundSyncMode {
  if (getWebhookRelayBaseUrl()?.startsWith('https://')) {
    return 'webhook_relay';
  }
  if (import.meta.env.DEV) {
    return 'webhook_local';
  }
  return 'polling';
}

/** True when HubSpot webhooks can actually reach the registered URL. */
export function isInboundWebhookDeliverable(): boolean {
  const mode = getInboundSyncMode();
  return mode === 'webhook_relay' || mode === 'webhook_local';
}

export function getPublicBaseUrl(request: Request): string {
  const configured = getConfiguredPublicBaseUrl();
  if (configured) {
    return configured;
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export function getOAuthRedirectUri(): string {
  const configured = import.meta.env.HUBSPOT_OAUTH_REDIRECT_URI;
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  if (import.meta.env.DEV) {
    return 'http://localhost:4322';
  }
  const base = import.meta.env.FLOWCONNECT_PUBLIC_BASE_URL?.replace(/\/$/, '');
  if (base) {
    return `${base}/api/hubspot/oauth/callback`;
  }
  return 'http://localhost:4322';
}

/** Space-separated scopes for the HubSpot authorize URL — must match app Auth settings. */
export function getHubSpotOAuthScopes(): string {
  const configured = import.meta.env.HUBSPOT_OAUTH_SCOPES?.trim();
  if (configured) {
    return configured;
  }
  return HUBSPOT_OAUTH.scopes;
}

/** Optional scopes — only if configured as Optional (not Required) in HubSpot app Auth. */
export function getHubSpotOAuthOptionalScopes(): string | undefined {
  const configured = import.meta.env.HUBSPOT_OAUTH_OPTIONAL_SCOPES?.trim();
  return configured || undefined;
}

export function getWebhookUrl(request: Request, instanceId?: string): string {
  return buildWebhookUrl(getPublicBaseUrl(request), instanceId);
}
