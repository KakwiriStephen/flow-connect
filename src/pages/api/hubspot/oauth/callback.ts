import type { APIRoute } from 'astro';
import { auth } from '@wix/essentials';
import {
  exchangeHubSpotCode,
  getValidAccessToken,
  saveConnection,
} from '../../../../lib/hubspot/client';
import { setupHubSpotAfterConnect } from '../../../../lib/hubspot/setup';
import { getOAuthRedirectUri } from '../../../../lib/env';
import {
  htmlResponse,
  hubSpotOAuthCallbackHtml,
} from '../../../../lib/hubspot/oauth-callback-html';
import { setCachedWixInstanceId } from '../../../../lib/wix/instance-cache';
import { resolveWixInstanceId } from '../../../../lib/wix/resolve-instance-id';

async function resolveInstanceIdForCallback(state?: string | null): Promise<string | undefined> {
  if (state) {
    return state;
  }

  try {
    const tokenInfo = await auth.getTokenInfo();
    if (tokenInfo.instanceId) {
      return tokenInfo.instanceId;
    }
  } catch {
    // Unauthenticated callback — fall back to stored instance id.
  }

  return resolveWixInstanceId();
}

export const GET: APIRoute = async ({ request, url }) => {
  const error = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  if (error) {
    return htmlResponse(
      hubSpotOAuthCallbackHtml({ error, message: `HubSpot error: ${error}` }),
    );
  }

  if (!code) {
    return htmlResponse(
      hubSpotOAuthCallbackHtml({
        message: 'Missing authorization code. Close this tab and try again.',
      }),
      400,
    );
  }

  const redirectUri = getOAuthRedirectUri();

  try {
    const token = await exchangeHubSpotCode(code, redirectUri);
    const wixInstanceId = await resolveInstanceIdForCallback(state);

    await saveConnection({
      portalId: token.hub_id != null ? String(token.hub_id) : undefined,
      hubId: token.hub_id != null ? String(token.hub_id) : undefined,
      wixInstanceId,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString(),
      connectedAt: new Date().toISOString(),
    });

    if (wixInstanceId) {
      setCachedWixInstanceId(wixInstanceId);
    }

    const accessToken = await getValidAccessToken();
    if (accessToken) {
      await setupHubSpotAfterConnect(accessToken, request);
    }

    return htmlResponse(
      hubSpotOAuthCallbackHtml({
        code,
        connected: true,
        message: 'HubSpot connected successfully. You can close this tab.',
      }),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'HubSpot OAuth failed';
    return htmlResponse(
      hubSpotOAuthCallbackHtml({
        code,
        message: `${message}. Close this tab and try Connect again from the dashboard.`,
      }),
      500,
    );
  }
};
