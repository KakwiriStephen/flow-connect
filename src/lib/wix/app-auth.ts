import { readRuntimeEnv } from '../runtime-env';

function getWixClientId(): string {
  return readRuntimeEnv('WIX_CLIENT_ID') ?? '';
}

function getWixClientSecret(): string {
  return readRuntimeEnv('WIX_CLIENT_SECRET') ?? '';
}

export async function getWixAppAccessToken(instanceId: string): Promise<string | null> {
  if (!instanceId || instanceId === '00000000-0000-0000-0000-000000000000') {
    return null;
  }

  const response = await fetch('https://www.wixapis.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instance_id: instanceId,
      client_id: getWixClientId(),
      client_secret: getWixClientSecret(),
      grant_type: 'client_credentials',
    }),
  });

  if (!response.ok) {
    return null;
  }

  const tokens = (await response.json()) as { access_token?: string };
  return tokens.access_token ?? null;
}
