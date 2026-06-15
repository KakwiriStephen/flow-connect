import { getHubSpotOAuthOptionalScopes, getHubSpotOAuthScopes } from '../env';

/** HubSpot expects space-separated scopes encoded with %20, not form-style +. */
export function buildHubSpotAuthorizeUrl(
  clientId: string,
  redirectUri: string,
  state?: string,
): string {
  const params = [
    `client_id=${encodeURIComponent(clientId)}`,
    `redirect_uri=${encodeURIComponent(redirectUri)}`,
    `scope=${encodeURIComponent(getHubSpotOAuthScopes())}`,
  ];
  const optionalScopes = getHubSpotOAuthOptionalScopes();
  if (optionalScopes) {
    params.push(`optional_scope=${encodeURIComponent(optionalScopes)}`);
  }
  if (state) {
    params.push(`state=${encodeURIComponent(state)}`);
  }
  return `https://app.hubspot.com/oauth/authorize?${params.join('&')}`;
}
