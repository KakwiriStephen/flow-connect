import { COLLECTIONS, DEFAULT_FIELD_MAPPINGS, type SyncDirection } from '../constants';
import {
  dataInsert,
  dataQuery,
  dataQueryAll,
  dataRemove,
  dataUpdate,
} from '../wix/data-access';

export type FieldMappingRecord = {
  _id?: string;
  wixField: string;
  hubspotProperty: string;
  direction: SyncDirection;
  transform?: string;
};

export async function listFieldMappings(): Promise<FieldMappingRecord[]> {
  const result = await dataQueryAll<FieldMappingRecord>(COLLECTIONS.fieldMappings, 100);
  return result;
}

export async function replaceFieldMappings(mappings: FieldMappingRecord[]): Promise<void> {
  const hubspotProps = mappings.map((m) => m.hubspotProperty);
  const duplicates = hubspotProps.filter((prop, index) => hubspotProps.indexOf(prop) !== index);
  if (duplicates.length > 0) {
    throw new Error(`Duplicate HubSpot property mapping: ${duplicates[0]}`);
  }

  const existing = await dataQueryAll<FieldMappingRecord>(COLLECTIONS.fieldMappings, 100);
  for (const item of existing) {
    if (item._id) {
      await dataRemove(COLLECTIONS.fieldMappings, item._id);
    }
  }

  for (const mapping of mappings) {
    await dataInsert(COLLECTIONS.fieldMappings, mapping);
  }
}

export async function ensureDefaultFieldMappings(): Promise<void> {
  const existing = await listFieldMappings();
  if (existing.length > 0) {
    return;
  }
  await replaceFieldMappings(DEFAULT_FIELD_MAPPINGS);
}

export async function getContactLink(wixContactId: string) {
  const result = await dataQuery<{ wixContactId: string; hubspotContactId: string }>(
    COLLECTIONS.contactSyncMap,
    { wixContactId },
    1,
  );
  return result[0] as { _id?: string; wixContactId: string; hubspotContactId: string } | undefined;
}

export async function getContactLinkByHubSpotId(hubspotContactId: string) {
  const result = await dataQuery<{ wixContactId: string; hubspotContactId: string }>(
    COLLECTIONS.contactSyncMap,
    { hubspotContactId },
    1,
  );
  return result[0] as { _id?: string; wixContactId: string; hubspotContactId: string } | undefined;
}

export async function upsertContactLink(wixContactId: string, hubspotContactId: string): Promise<void> {
  const existing = await getContactLink(wixContactId);
  if (existing?._id) {
    await dataUpdate(COLLECTIONS.contactSyncMap, {
      _id: existing._id,
      wixContactId,
      hubspotContactId,
    });
    return;
  }
  await dataInsert(COLLECTIONS.contactSyncMap, { wixContactId, hubspotContactId });
}

export async function shouldIgnoreSyncEvent(syncId: string): Promise<boolean> {
  const result = await dataQuery<{ expiresAt?: string }>(COLLECTIONS.syncLedger, { syncId }, 1);
  const entry = result[0];
  if (!entry?.expiresAt) {
    return false;
  }
  return new Date(entry.expiresAt).getTime() > Date.now();
}

export async function getRecentSyncHash(
  entityId: string,
  source: string,
): Promise<string | undefined> {
  const result = await dataQuery<{ propertyHash?: string; expiresAt?: string; source?: string }>(
    COLLECTIONS.syncLedger,
    { entityId, source },
    20,
  );
  const entries = result.filter(
    (entry) => entry.expiresAt && new Date(entry.expiresAt).getTime() > Date.now(),
  );
  entries.sort(
    (a, b) => new Date(b.expiresAt!).getTime() - new Date(a.expiresAt!).getTime(),
  );
  return entries[0]?.propertyHash;
}

export async function recordSyncLedger(entry: {
  syncId: string;
  source: string;
  origin: string;
  entityType: string;
  entityId: string;
  propertyHash?: string;
  expiresAt: string;
}): Promise<void> {
  await dataInsert(COLLECTIONS.syncLedger, entry);
}
