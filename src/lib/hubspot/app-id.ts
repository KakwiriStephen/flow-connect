import { getHubSpotAppId } from '../env';

let cachedAppId: string | undefined;

type AccessTokenMetadata = {
  app_id?: number | string;
};

export async function resolveHubSpotAppId(accessToken: string): Promise<string | undefined> {
  const configured = getHubSpotAppId();
  if (configured) {
    return configured;
  }

  if (cachedAppId) {
    return cachedAppId;
  }

  try {
    const response = await fetch(
      `https://api.hubapi.com/oauth/v1/access-tokens/${encodeURIComponent(accessToken)}`,
    );
    if (!response.ok) {
      return undefined;
    }
    const metadata = (await response.json()) as AccessTokenMetadata;
    if (metadata.app_id != null) {
      cachedAppId = String(metadata.app_id);
      return cachedAppId;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export function clearCachedHubSpotAppId(): void {
  cachedAppId = undefined;
}
