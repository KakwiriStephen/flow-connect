export type ConflictWinner = 'wix' | 'hubspot' | 'tie';

export function parseHubSpotModifiedMs(lastmodifieddate?: string): number | undefined {
  if (!lastmodifieddate) {
    return undefined;
  }
  const numeric = Number(lastmodifieddate);
  if (!Number.isNaN(numeric) && numeric > 0) {
    return numeric;
  }
  const parsed = Date.parse(lastmodifieddate);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function getWixUpdatedMs(entity: Record<string, unknown>): number | undefined {
  const raw = entity._updatedDate ?? entity.updatedDate;
  if (raw instanceof Date) {
    return raw.getTime();
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

/** Last-updated timestamp wins; equal timestamps allow sync (idempotency handles echoes). */
export function resolveConflictWinner(
  wixUpdatedMs: number | undefined,
  hubspotModifiedMs: number | undefined,
): ConflictWinner {
  if (wixUpdatedMs == null && hubspotModifiedMs == null) {
    return 'tie';
  }
  if (wixUpdatedMs == null) {
    return 'hubspot';
  }
  if (hubspotModifiedMs == null) {
    return 'wix';
  }
  if (wixUpdatedMs > hubspotModifiedMs) {
    return 'wix';
  }
  if (hubspotModifiedMs > wixUpdatedMs) {
    return 'hubspot';
  }
  return 'tie';
}
