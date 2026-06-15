import type { APIRoute } from 'astro';
import { auth } from '@wix/essentials';
import { buildHubSpotAuthorizeUrl } from '../../../lib/hubspot/oauth-url';
import { getHubSpotClientId, getHubSpotOAuthScopes, getOAuthRedirectUri } from '../../../lib/env';
import { jsonResponse } from '../../../lib/http';
import { resolveWixInstanceId } from '../../../lib/wix/resolve-instance-id';

export const GET: APIRoute = async () => {
  const redirectUri = getOAuthRedirectUri();
  const clientId = getHubSpotClientId();

  let state: string | undefined;
  try {
    const tokenInfo = await auth.getTokenInfo();
    state = tokenInfo.instanceId;
  } catch {
    state = await resolveWixInstanceId();
  }

  return jsonResponse({
    authorizeUrl: buildHubSpotAuthorizeUrl(clientId, redirectUri, state),
    redirectUri,
    scopes: getHubSpotOAuthScopes().split(' '),
  });
};
