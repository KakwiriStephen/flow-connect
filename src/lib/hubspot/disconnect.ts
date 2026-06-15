import { clearCachedWixInstanceId } from '../wix/instance-cache';
import {
  clearConnection,
  getConnection,
  getValidAccessToken,
  revokeHubSpotRefreshToken,
} from './client';
import { unregisterHubSpotWebhooks } from './webhooks';

export async function disconnectHubSpot(): Promise<void> {
  const connection = await getConnection();
  if (!connection) {
    clearCachedWixInstanceId();
    return;
  }

  let accessToken: string | null = null;
  try {
    accessToken = await getValidAccessToken();
  } catch {
    accessToken = connection.accessToken;
  }

  if (accessToken) {
    try {
      await unregisterHubSpotWebhooks(accessToken);
    } catch {
      // Best effort webhook cleanup.
    }
  }

  try {
    await revokeHubSpotRefreshToken(connection.refreshToken);
  } catch {
    // Token may already be invalid.
  }

  await clearConnection();
  clearCachedWixInstanceId();
}
