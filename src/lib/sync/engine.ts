import {
  DEDUPE_WINDOW_MS,
  HUBSPOT_ATTRIBUTION_PROPERTIES,
  HUBSPOT_SYNC_PROPERTIES,
  SYNC_ORIGIN,
  SYNC_SOURCE,
} from '../constants';
import {
  getValidAccessToken,
  hubSpotFetch,
} from '../hubspot/client';
import { resolveWixAppAccessToken } from '../wix/app-context';
import {
  createWixContactWithAppToken,
  getWixContactWithAppToken,
  isWixContactNotFoundError,
  updateWixContactWithAppToken,
} from '../wix/contacts-api';
import {
  ensureDefaultFieldMappings,
  getContactLink,
  getContactLinkByHubSpotId,
  getRecentSyncHash,
  listFieldMappings,
  recordSyncLedger,
  shouldIgnoreSyncEvent,
  upsertContactLink,
} from './store';
import {
  hashProperties,
  mapFormSubmissionToHubSpot,
  mapHubSpotContactToWixInfo,
  mapWixContactToHubSpot,
  normalizeEmail,
} from './mapper';
import {
  getWixUpdatedMs,
  parseHubSpotModifiedMs,
  resolveConflictWinner,
} from './conflict';
import { recordSyncError } from './errors';

function syncErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unknown sync error';
  if (raw.includes('"code": 403') || raw.includes('403')) {
    return `${raw} — Add "Manage Contacts" (SCOPE.DC-CONTACTS.MANAGE-CONTACTS) in Wix Dev Center → Permissions, release a new version, and reinstall the app on the site.`;
  }
  return raw;
}

async function fetchHubSpotModifiedMs(
  accessToken: string,
  hubspotContactId: string,
): Promise<number | undefined> {
  const result = await hubSpotFetch<{ properties: Record<string, string> }>(
    accessToken,
    `/crm/v3/objects/contacts/${hubspotContactId}?properties=lastmodifieddate`,
  );
  return parseHubSpotModifiedMs(result.properties?.lastmodifieddate);
}

async function requireWixAppToken(): Promise<string> {
  const token = await resolveWixAppAccessToken();
  if (!token) {
    throw new Error(
      'Wix app instance token unavailable. Reconnect HubSpot from the dashboard or set WIX_CLIENT_INSTANCE_ID.',
    );
  }
  return token;
}

type HubSpotContact = {
  id: string;
  properties: Record<string, string>;
};

const HUBSPOT_SYNC_METADATA_KEYS = new Set<string>(Object.values(HUBSPOT_SYNC_PROPERTIES));

function stripHubSpotSyncMetadata(properties: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(properties).filter(([key]) => !HUBSPOT_SYNC_METADATA_KEYS.has(key)),
  );
}

function isMissingHubSpotSyncPropertyError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('PROPERTY_DOESNT_EXIST') ||
    message.includes('wix_sync_id') ||
    message.includes('wix_sync_origin') ||
    message.includes('wix_contact_id')
  );
}

async function writeHubSpotContactProperties(
  accessToken: string,
  hubspotContactId: string | undefined,
  properties: Record<string, string>,
  createIfMissing: boolean,
): Promise<string | undefined> {
  try {
    if (hubspotContactId) {
      await hubSpotFetch(accessToken, `/crm/v3/objects/contacts/${hubspotContactId}`, {
        method: 'PATCH',
        body: JSON.stringify({ properties }),
      });
      return hubspotContactId;
    }

    const created = await hubSpotFetch<{ id: string }>(accessToken, '/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({ properties }),
    });
    return created.id;
  } catch (err) {
    if (!isMissingHubSpotSyncPropertyError(err)) {
      throw err;
    }

    const stripped = stripHubSpotSyncMetadata(properties);
    if (hubspotContactId) {
      await hubSpotFetch(accessToken, `/crm/v3/objects/contacts/${hubspotContactId}`, {
        method: 'PATCH',
        body: JSON.stringify({ properties: stripped }),
      });
      return hubspotContactId;
    }

    if (!createIfMissing) {
      throw err;
    }

    const created = await hubSpotFetch<{ id: string }>(accessToken, '/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({ properties: stripped }),
    });
    return created.id;
  }
}

export function buildHubSpotPropertyList(
  mappings: Awaited<ReturnType<typeof listFieldMappings>>,
): string {
  const mapped = mappings.map((mapping) => mapping.hubspotProperty);
  const syncMeta = Object.values(HUBSPOT_SYNC_PROPERTIES);
  const unique = [...new Set([...mapped, ...syncMeta, 'lastmodifieddate'])];
  return unique.join(',');
}

export async function syncWixContactToHubSpot(
  wixContactId: string,
  contactEntity?: Record<string, unknown>,
  options?: { syncId?: string },
): Promise<void> {
  try {
    if (options?.syncId && (await shouldIgnoreSyncEvent(options.syncId))) {
      return;
    }

    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      await recordSyncError({
        direction: 'wix_to_hubspot',
        entityId: wixContactId,
        message: 'HubSpot is not connected or access token could not be refreshed',
      });
      return;
    }

    await ensureDefaultFieldMappings();
    const mappings = await listFieldMappings();

    let contactRecord = contactEntity;
    if (!contactRecord) {
      const wixAppToken = await requireWixAppToken();
      const fetched = await getWixContactWithAppToken(wixAppToken, wixContactId);
      contactRecord = fetched as Record<string, unknown>;
    }

    if (!contactRecord) {
      await recordSyncError({
        direction: 'wix_to_hubspot',
        entityId: wixContactId,
        message: 'Wix contact not found for sync',
      });
      return;
    }

    const wixUpdatedMs = getWixUpdatedMs(contactRecord);
    const properties = mapWixContactToHubSpot(contactRecord, mappings);
    const syncId = options?.syncId ?? crypto.randomUUID();
    properties[HUBSPOT_SYNC_PROPERTIES.syncId] = syncId;
    properties[HUBSPOT_SYNC_PROPERTIES.syncOrigin] = SYNC_ORIGIN.SYNC;
    properties[HUBSPOT_SYNC_PROPERTIES.wixContactId] = wixContactId;

    const propertyHash = hashProperties(properties);
    const existingLink = await getContactLink(wixContactId);
    const recentHash = existingLink?.hubspotContactId
      ? await getRecentSyncHash(existingLink.hubspotContactId, SYNC_SOURCE.HUBSPOT)
      : undefined;
    if (recentHash === propertyHash) {
      return;
    }

    let hubspotContactId = existingLink?.hubspotContactId;
    let hubspotModifiedMs: number | undefined;

    if (hubspotContactId) {
      hubspotModifiedMs = await fetchHubSpotModifiedMs(accessToken, hubspotContactId);
    } else {
      const email = normalizeEmail(properties.email);
      if (email) {
        const search = await hubSpotFetch<{ results: HubSpotContact[] }>(
          accessToken,
          '/crm/v3/objects/contacts/search',
          {
            method: 'POST',
            body: JSON.stringify({
              filterGroups: [
                {
                  filters: [{ propertyName: 'email', operator: 'EQ', value: email }],
                },
              ],
              properties: ['email', 'lastmodifieddate'],
              limit: 1,
            }),
          },
        );
        hubspotContactId = search.results[0]?.id;
        hubspotModifiedMs = parseHubSpotModifiedMs(
          search.results[0]?.properties?.lastmodifieddate,
        );
      }
    }

    if (
      hubspotContactId &&
      resolveConflictWinner(wixUpdatedMs, hubspotModifiedMs) === 'hubspot'
    ) {
      return;
    }

    hubspotContactId = await writeHubSpotContactProperties(
      accessToken,
      hubspotContactId,
      properties,
      true,
    );

    if (hubspotContactId) {
      await upsertContactLink(wixContactId, hubspotContactId);
    }

    await recordSyncLedger({
      syncId,
      source: SYNC_SOURCE.WIX,
      origin: SYNC_ORIGIN.SYNC,
      entityType: 'contact',
      entityId: hubspotContactId ?? wixContactId,
      propertyHash,
      expiresAt: new Date(Date.now() + DEDUPE_WINDOW_MS).toISOString(),
    });
  } catch (err) {
    await recordSyncError({
      direction: 'wix_to_hubspot',
      entityId: wixContactId,
      message: syncErrorMessage(err),
    });
    throw err;
  }
}

export async function syncHubSpotContactToWix(
  hubspotContactId: string,
  hubspotProperties: Record<string, string>,
): Promise<void> {
  try {
    const syncId = hubspotProperties[HUBSPOT_SYNC_PROPERTIES.syncId];
    if (syncId && (await shouldIgnoreSyncEvent(syncId))) {
      return;
    }

    await ensureDefaultFieldMappings();
    const mappings = await listFieldMappings();
    const mappedProperties = mapHubSpotContactToWixInfo(hubspotProperties, mappings);
    const propertyHash = hashProperties(hubspotProperties);
    const recentHash = await getRecentSyncHash(hubspotContactId, SYNC_SOURCE.WIX);
    if (recentHash === propertyHash) {
      return;
    }

    const hubspotModifiedMs = parseHubSpotModifiedMs(hubspotProperties.lastmodifieddate);
    const info = mappedProperties;
    const link = await getContactLinkByHubSpotId(hubspotContactId);
    const newSyncId = syncId ?? crypto.randomUUID();
    const wixAppToken = await requireWixAppToken();

    if (link?.wixContactId) {
      try {
        const existing = await getWixContactWithAppToken(wixAppToken, link.wixContactId);
        const wixUpdatedMs = getWixUpdatedMs(existing as Record<string, unknown>);
        if (resolveConflictWinner(wixUpdatedMs, hubspotModifiedMs) === 'wix') {
          return;
        }

        const revision = existing.revision;
        if (revision == null) {
          return;
        }
        await updateWixContactWithAppToken(wixAppToken, link.wixContactId, info, revision, {
          allowDuplicates: true,
        });
      } catch (err) {
        if (!isWixContactNotFoundError(err)) {
          throw err;
        }

        const created = await createWixContactWithAppToken(wixAppToken, info, {
          allowDuplicates: true,
        });
        const wixContactId = created.id ?? created._id;
        if (wixContactId) {
          await upsertContactLink(wixContactId, hubspotContactId);
        }
      }
    } else {
      const created = await createWixContactWithAppToken(wixAppToken, info, {
        allowDuplicates: true,
      });
      const wixContactId = created.id ?? created._id;
      if (wixContactId) {
        await upsertContactLink(wixContactId, hubspotContactId);
      }
    }

    await recordSyncLedger({
      syncId: newSyncId,
      source: SYNC_SOURCE.HUBSPOT,
      origin: SYNC_ORIGIN.SYNC,
      entityType: 'contact',
      entityId: hubspotContactId,
      propertyHash,
      expiresAt: new Date(Date.now() + DEDUPE_WINDOW_MS).toISOString(),
    });
  } catch (err) {
    await recordSyncError({
      direction: 'hubspot_to_wix',
      entityId: hubspotContactId,
      message: syncErrorMessage(err),
    });
    throw err;
  }
}

export async function fetchHubSpotContactProperties(
  hubspotContactId: string,
): Promise<Record<string, string>> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return {};
  }

  await ensureDefaultFieldMappings();
  const mappings = await listFieldMappings();
  const propertyList = buildHubSpotPropertyList(mappings);

  const result = await hubSpotFetch<{ properties: Record<string, string> }>(
    accessToken,
    `/crm/v3/objects/contacts/${hubspotContactId}?properties=${propertyList}`,
  );
  return result.properties ?? {};
}

export async function pushFormSubmissionToHubSpot(input: {
  submissions: Record<string, unknown>;
  formId?: string;
  pageUrl?: string;
  referrer?: string;
  utm?: Record<string, string | undefined>;
}): Promise<void> {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      return;
    }

    await ensureDefaultFieldMappings();
    const mappings = await listFieldMappings();
    const properties = mapFormSubmissionToHubSpot(input.submissions, mappings);

    const email = normalizeEmail(properties.email);
    if (!email) {
      await recordSyncError({
        direction: 'form_to_hubspot',
        entityId: input.formId,
        message: 'Form submission skipped: no email field',
      });
      return;
    }

    properties[HUBSPOT_SYNC_PROPERTIES.syncOrigin] = SYNC_ORIGIN.SYNC;
    properties[HUBSPOT_SYNC_PROPERTIES.syncId] = crypto.randomUUID();

    if (input.formId) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.formId] = input.formId;
    }
    if (input.pageUrl) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.pageUrl] = input.pageUrl;
    }
    if (input.referrer) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.referrer] = input.referrer;
    }
    if (input.utm?.utm_source) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.utmSource] = input.utm.utm_source;
    }
    if (input.utm?.utm_medium) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.utmMedium] = input.utm.utm_medium;
    }
    if (input.utm?.utm_campaign) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.utmCampaign] = input.utm.utm_campaign;
    }
    if (input.utm?.utm_term) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.utmTerm] = input.utm.utm_term;
    }
    if (input.utm?.utm_content) {
      properties[HUBSPOT_ATTRIBUTION_PROPERTIES.utmContent] = input.utm.utm_content;
    }
    properties[HUBSPOT_ATTRIBUTION_PROPERTIES.submittedAt] = new Date().toISOString();

    const search = await hubSpotFetch<{ results: HubSpotContact[] }>(
      accessToken,
      '/crm/v3/objects/contacts/search',
      {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }],
          properties: ['email'],
          limit: 1,
        }),
      },
    );

    if (search.results[0]?.id) {
      await hubSpotFetch(accessToken, `/crm/v3/objects/contacts/${search.results[0].id}`, {
        method: 'PATCH',
        body: JSON.stringify({ properties }),
      });
      return;
    }

    await hubSpotFetch(accessToken, '/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({ properties }),
    });
  } catch (err) {
    await recordSyncError({
      direction: 'form_to_hubspot',
      entityId: input.formId,
      message: syncErrorMessage(err),
    });
    throw err;
  }
}
