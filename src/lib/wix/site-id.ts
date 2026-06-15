import { readRuntimeEnv } from '../runtime-env';
import { formatBearerToken } from './rest-client';

let cachedSiteId: string | undefined;

type TokenInfoResponse = {
  siteId?: string;
  instance?: {
    metaSiteId?: string;
    instanceId?: string;
  };
};

function decodeMetaSiteIdFromToken(accessToken: string): string | undefined {
  try {
    const bareToken = accessToken.replace(/^Bearer\s+/i, '');
    const parts = bareToken.split('.');
    if (parts.length < 2) {
      return undefined;
    }
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
      data?: string;
    };
    if (!payload.data) {
      return undefined;
    }
    const data = JSON.parse(payload.data) as { instance?: { metaSiteId?: string } };
    return data.instance?.metaSiteId;
  } catch {
    return undefined;
  }
}

export function setCachedWixSiteId(siteId: string | undefined): void {
  cachedSiteId = siteId;
}

export async function resolveWixSiteId(accessToken: string): Promise<string | undefined> {
  if (cachedSiteId) {
    return cachedSiteId;
  }

  const envSiteId = readRuntimeEnv('WIX_SITE_ID');
  if (envSiteId) {
    cachedSiteId = envSiteId;
    return envSiteId;
  }

  const fromToken = decodeMetaSiteIdFromToken(accessToken);
  if (fromToken) {
    cachedSiteId = fromToken;
    return fromToken;
  }

  try {
    const bareToken = accessToken.replace(/^Bearer\s+/i, '');
    const response = await fetch('https://www.wixapis.com/oauth2/token-info', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: formatBearerToken(accessToken),
      },
      body: JSON.stringify({ token: bareToken }),
    });

    if (response.ok) {
      const info = (await response.json()) as TokenInfoResponse;
      const siteId = info.siteId ?? info.instance?.metaSiteId;
      if (siteId) {
        cachedSiteId = siteId;
        return siteId;
      }
    }
  } catch {
    // Fall through.
  }

  return undefined;
}
