import { COLLECTIONS } from '../constants';
import { dataInsert, dataQueryAll, dataRemove } from '../wix/data-access';

export type SyncErrorDirection = 'wix_to_hubspot' | 'hubspot_to_wix' | 'form_to_hubspot';

const MAX_STORED_ERRORS = 50;

function isMissingCollectionError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return message.includes('WDE0025') || message.includes('does not exist');
}

export async function recordSyncError(input: {
  direction: SyncErrorDirection;
  entityId?: string;
  message: string;
}): Promise<void> {
  const prefix = `[FlowConnect sync:${input.direction}]`;
  console.error(prefix, input.message, input.entityId ?? '');

  try {
    await dataInsert(COLLECTIONS.syncErrors, {
      direction: input.direction,
      entityId: input.entityId ?? '',
      message: input.message.slice(0, 500),
      occurredAt: new Date().toISOString(),
    });

    const existing = await dataQueryAll<SyncErrorRecord>(COLLECTIONS.syncErrors, MAX_STORED_ERRORS + 20);
    const sorted = existing.sort(
      (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );
    const overflow = sorted.slice(MAX_STORED_ERRORS);
    for (const item of overflow) {
      if (item._id) {
        await dataRemove(COLLECTIONS.syncErrors, item._id);
      }
    }
  } catch (err) {
    if (!isMissingCollectionError(err)) {
      console.error(prefix, 'Failed to persist sync error', err);
    }
  }
}

export type SyncErrorRecord = {
  _id?: string;
  direction: SyncErrorDirection;
  entityId?: string;
  message: string;
  occurredAt: string;
};

export async function listRecentSyncErrors(limit = 20): Promise<SyncErrorRecord[]> {
  try {
    const rows = await dataQueryAll<SyncErrorRecord>(COLLECTIONS.syncErrors, 100);
    return rows
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, limit);
  } catch (err) {
    if (isMissingCollectionError(err)) {
      return [];
    }
    throw err;
  }
}
