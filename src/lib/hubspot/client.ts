import { COLLECTIONS } from '../constants';
import { getHubSpotClientId, getHubSpotClientSecret } from '../env';
import {
  dataInsert,
  dataQueryAll,
  dataRemove,
  dataUpdate,
} from '../wix/data-access';

export type HubSpotConnectionRecord = {
  _id?: string;
  portalId?: string;
  hubId?: string;
  wixInstanceId?: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  connectedAt: string;
  lastHubSpotPollAt?: string;
};

export async function getConnection(): Promise<HubSpotConnectionRecord | null> {
  const result = await dataQueryAll<HubSpotConnectionRecord>(COLLECTIONS.hubspotConnection, 1);
  const record = result[0];
  if (!record) {
    return null;
  }
  return record;
}

export async function saveConnection(connection: Omit<HubSpotConnectionRecord, '_id'>): Promise<void> {
  const existing = await getConnection();
  if (existing?._id) {
    await dataUpdate(COLLECTIONS.hubspotConnection, {
      _id: existing._id,
      ...connection,
    });
    return;
  }
  await dataInsert(COLLECTIONS.hubspotConnection, connection);
}

export async function clearConnection(): Promise<void> {
  const existing = await getConnection();
  if (existing?._id) {
    await dataRemove(COLLECTIONS.hubspotConnection, existing._id);
  }
}

export async function revokeHubSpotRefreshToken(refreshToken: string): Promise<void> {
  const clientId = getHubSpotClientId();
  const clientSecret = getHubSpotClientSecret();

  const revokeBody = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    token: refreshToken,
  });

  try {
    const response = await fetch('https://api.hubapi.com/oauth/2026-03/token/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: revokeBody,
    });
    if (response.ok) {
      return;
    }
  } catch {
    // Fall back to v1 revoke.
  }

  await fetch(`https://api.hubapi.com/oauth/v1/refresh-tokens/${encodeURIComponent(refreshToken)}`, {
    method: 'DELETE',
  });
}

export async function getValidAccessToken(): Promise<string | null> {
  const connection = await getConnection();
  if (!connection) {
    return null;
  }

  const expiresAt = new Date(connection.expiresAt).getTime();
  if (Date.now() < expiresAt - 60_000) {
    return connection.accessToken;
  }

  const refreshed = await refreshHubSpotToken(connection.refreshToken);
  await saveConnection({
    portalId: connection.portalId,
    hubId: connection.hubId,
    wixInstanceId: connection.wixInstanceId,
    accessToken: refreshed.access_token,
    refreshToken: refreshed.refresh_token,
    expiresAt: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
    connectedAt: connection.connectedAt,
  });

  return refreshed.access_token;
}

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

async function refreshHubSpotToken(refreshToken: string): Promise<TokenResponse> {
  const clientId = getHubSpotClientId();
  const clientSecret = getHubSpotClientSecret();

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const response = await fetch('https://api.hubapi.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    throw new Error('Failed to refresh HubSpot token');
  }

  return response.json() as Promise<TokenResponse>;
}

export async function exchangeHubSpotCode(code: string, redirectUri: string): Promise<TokenResponse & { hub_id?: number }> {
  const clientId = getHubSpotClientId();
  const clientSecret = getHubSpotClientSecret();

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
  });

  const response = await fetch('https://api.hubapi.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    throw new Error('HubSpot OAuth token exchange failed');
  }

  return response.json();
}

export async function hubSpotFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`https://api.hubapi.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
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
