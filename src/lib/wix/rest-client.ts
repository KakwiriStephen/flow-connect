export function formatBearerToken(accessToken: string): string {
  return accessToken.startsWith('Bearer ') ? accessToken : `Bearer ${accessToken}`;
}

export async function wixRestFetch<T>(
  accessToken: string,
  siteId: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`https://www.wixapis.com${path}`, {
    ...init,
    headers: {
      Authorization: formatBearerToken(accessToken),
      'wix-site-id': siteId,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Wix API error (${response.status}): ${text.slice(0, 500)}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}
