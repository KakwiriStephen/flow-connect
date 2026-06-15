import type { contacts } from '@wix/crm';
import { resolveWixSiteId } from './site-id';
import { formatBearerToken } from './rest-client';

export type WixContactRecord = {
  id?: string;
  _id?: string;
  revision?: number;
  updatedDate?: string;
  _updatedDate?: string;
  info?: contacts.ContactInfo;
  primaryInfo?: { email?: string; phone?: string };
};

type WixApiError = {
  message?: string;
  details?: {
    applicationError?: {
      code?: number;
      description?: string;
    };
  };
};

async function wixContactsFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const siteId = await resolveWixSiteId(accessToken);
  const response = await fetch(`https://www.wixapis.com${path}`, {
    ...init,
    headers: {
      Authorization: formatBearerToken(accessToken),
      'Content-Type': 'application/json',
      ...(siteId ? { 'wix-site-id': siteId } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    let message = text.slice(0, 500);
    try {
      const parsed = JSON.parse(text) as WixApiError;
      message = JSON.stringify(parsed, null, 2);
    } catch {
      // keep raw text
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export function isWixContactNotFoundError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return message.includes('CONTACT_NOT_FOUND') || message.includes('Contact not found');
}

export async function getWixContactWithAppToken(
  accessToken: string,
  contactId: string,
): Promise<WixContactRecord> {
  const result = await wixContactsFetch<{ contact: WixContactRecord }>(
    accessToken,
    `/contacts/v4/contacts/${contactId}`,
  );
  return result.contact;
}

export async function createWixContactWithAppToken(
  accessToken: string,
  info: contacts.ContactInfo,
  options?: { allowDuplicates?: boolean },
): Promise<WixContactRecord> {
  const result = await wixContactsFetch<{ contact: WixContactRecord }>(
    accessToken,
    '/contacts/v4/contacts',
    {
      method: 'POST',
      body: JSON.stringify({
        info,
        allowDuplicates: options?.allowDuplicates ?? true,
      }),
    },
  );
  return result.contact;
}

export async function updateWixContactWithAppToken(
  accessToken: string,
  contactId: string,
  info: contacts.ContactInfo,
  revision: number,
  options?: { allowDuplicates?: boolean },
): Promise<WixContactRecord> {
  const result = await wixContactsFetch<{ contact: WixContactRecord }>(
    accessToken,
    `/contacts/v4/contacts/${contactId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        info,
        revision,
        allowDuplicates: options?.allowDuplicates ?? true,
      }),
    },
  );
  return result.contact;
}
