import {
  HUBSPOT_POLL_MIN_INTERVAL_MS,
} from '../constants';
import { parseHubSpotModifiedMs } from '../sync/conflict';
import { buildHubSpotPropertyList, syncHubSpotContactToWix } from '../sync/engine';
import { ensureDefaultFieldMappings, listFieldMappings } from '../sync/store';
import { getConnection, getValidAccessToken, hubSpotFetch, saveConnection } from './client';

export type HubSpotPollResult = {
  processed: number;
  skipped: number;
  errors: number;
  lastPollAt: string;
  polledSinceMs: number;
};

type HubSpotSearchContact = {
  id: string;
  properties: Record<string, string>;
};

type HubSpotSearchResponse = {
  results: HubSpotSearchContact[];
  paging?: { next?: { after?: string } };
};

let lastPollStartedAt = 0;

function resolvePollSinceMs(
  connection: Awaited<ReturnType<typeof getConnection>>,
  pollOptions?: { force?: boolean },
): number {
  if (pollOptions?.force && connection?.connectedAt) {
    return new Date(connection.connectedAt).getTime();
  }
  if (connection?.lastHubSpotPollAt) {
    return new Date(connection.lastHubSpotPollAt).getTime() - 5_000;
  }
  if (connection?.connectedAt) {
    return new Date(connection.connectedAt).getTime();
  }
  return Date.now() - 24 * 60 * 60 * 1000;
}

export async function pollHubSpotContacts(options?: {
  force?: boolean;
  sinceMs?: number;
}): Promise<HubSpotPollResult> {
  const now = Date.now();
  if (!options?.force && now - lastPollStartedAt < HUBSPOT_POLL_MIN_INTERVAL_MS) {
    const connection = await getConnection();
    return {
      processed: 0,
      skipped: 0,
      errors: 0,
      lastPollAt: connection?.lastHubSpotPollAt ?? new Date(now).toISOString(),
      polledSinceMs: resolvePollSinceMs(connection, options),
    };
  }

  lastPollStartedAt = now;

  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    throw new Error('HubSpot is not connected');
  }

  const connection = await getConnection();
  const polledSinceMs = options?.sinceMs ?? resolvePollSinceMs(connection, options);

  await ensureDefaultFieldMappings();
  const mappings = await listFieldMappings();
  const propertyNames = buildHubSpotPropertyList(mappings).split(',');

  let processed = 0;
  let skipped = 0;
  let errors = 0;
  let maxModifiedMs = polledSinceMs;
  let sawResults = false;
  let after: string | undefined;

  do {
    const searchBody: Record<string, unknown> = {
      filterGroups: [
        {
          filters: [
            {
              propertyName: 'lastmodifieddate',
              operator: 'GTE',
              value: String(polledSinceMs),
            },
          ],
        },
      ],
      properties: propertyNames,
      limit: 100,
      sorts: [{ propertyName: 'lastmodifieddate', direction: 'ASCENDING' }],
    };
    if (after) {
      searchBody.after = after;
    }

    const result = await hubSpotFetch<HubSpotSearchResponse>(
      accessToken,
      '/crm/v3/objects/contacts/search',
      {
        method: 'POST',
        body: JSON.stringify(searchBody),
      },
    );

    for (const contact of result.results ?? []) {
      sawResults = true;
      const modifiedMs = parseHubSpotModifiedMs(contact.properties.lastmodifieddate);
      if (modifiedMs != null) {
        maxModifiedMs = Math.max(maxModifiedMs, modifiedMs);
      }

      try {
        await syncHubSpotContactToWix(contact.id, contact.properties);
        processed += 1;
      } catch {
        errors += 1;
      }
    }

    after = result.paging?.next?.after;
  } while (after);

  const lastPollAt =
    sawResults || processed > 0
      ? new Date(maxModifiedMs).toISOString()
      : connection?.lastHubSpotPollAt ?? new Date().toISOString();
  if (connection && (sawResults || processed > 0)) {
    await saveConnection({
      portalId: connection.portalId,
      hubId: connection.hubId,
      wixInstanceId: connection.wixInstanceId,
      accessToken: connection.accessToken,
      refreshToken: connection.refreshToken,
      expiresAt: connection.expiresAt,
      connectedAt: connection.connectedAt,
      lastHubSpotPollAt: lastPollAt,
    });
  }

  return { processed, skipped, errors, lastPollAt, polledSinceMs };
}
