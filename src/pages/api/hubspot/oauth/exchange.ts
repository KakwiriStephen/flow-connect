import type { APIRoute } from 'astro';
import { auth } from '@wix/essentials';
import { exchangeHubSpotCode, getValidAccessToken, saveConnection } from '../../../../lib/hubspot/client';
import { setupHubSpotAfterConnect } from '../../../../lib/hubspot/setup';
import { getOAuthRedirectUri } from '../../../../lib/env';
import { jsonResponse } from '../../../../lib/http';
import { getWixAppAccessToken } from '../../../../lib/wix/app-auth';
import { setCachedWixInstanceId } from '../../../../lib/wix/instance-cache';
import { resolveWixSiteId, setCachedWixSiteId } from '../../../../lib/wix/site-id';

export const POST: APIRoute = async ({ request }) => {
  let code: string | undefined;
  try {
    const body = (await request.json()) as { code?: string };
    code = body.code;
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  if (!code) {
    return jsonResponse({ error: 'Missing authorization code' }, 400);
  }

  const redirectUri = getOAuthRedirectUri();

  try {
    const token = await exchangeHubSpotCode(code, redirectUri);
    let wixInstanceId: string | undefined;
    try {
      const tokenInfo = await auth.getTokenInfo();
      wixInstanceId = tokenInfo.instanceId;
    } catch {
      wixInstanceId = import.meta.env.WIX_CLIENT_INSTANCE_ID;
    }

    await saveConnection({
      portalId: token.hub_id != null ? String(token.hub_id) : undefined,
      hubId: token.hub_id != null ? String(token.hub_id) : undefined,
      wixInstanceId,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString(),
      connectedAt: new Date().toISOString(),
    });
    setCachedWixInstanceId(wixInstanceId);
    if (wixInstanceId) {
      const appToken = await getWixAppAccessToken(wixInstanceId);
      if (appToken) {
        const siteId = await resolveWixSiteId(appToken);
        if (siteId) {
          setCachedWixSiteId(siteId);
        }
      }
    }

    const accessToken = await getValidAccessToken();
    if (accessToken) {
      const webhookSetup = await setupHubSpotAfterConnect(accessToken, request, wixInstanceId);
      return jsonResponse({
        connected: true,
        portalId: token.hub_id != null ? String(token.hub_id) : undefined,
        webhookUrl: webhookSetup.webhookUrl,
        webhooksRegistered: webhookSetup.registered,
        webhookMessage: webhookSetup.skippedReason,
      });
    }

    return jsonResponse({
      connected: true,
      portalId: token.hub_id != null ? String(token.hub_id) : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'HubSpot OAuth token exchange failed';
    return jsonResponse({ error: message }, 500);
  }
};
