import { HUBSPOT_POLL_MIN_INTERVAL_MS } from '../constants';
import { getInboundSyncMode } from '../env';
import { pollHubSpotContacts } from './polling-sync';

let lastTriggeredAt = 0;
let running = false;

/** Poll HubSpot after Wix outbound sync when webhooks are not deliverable. */
export async function maybePollHubSpotAfterWixSync(): Promise<void> {
  if (getInboundSyncMode() === 'webhook_relay' || getInboundSyncMode() === 'webhook_local') {
    return;
  }

  const now = Date.now();
  if (running || now - lastTriggeredAt < HUBSPOT_POLL_MIN_INTERVAL_MS) {
    return;
  }

  lastTriggeredAt = now;
  running = true;
  try {
    await pollHubSpotContacts({ force: true });
  } catch {
    // Non-blocking; errors are recorded per contact in the sync engine.
  } finally {
    running = false;
  }
}
