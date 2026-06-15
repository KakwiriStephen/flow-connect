import { contacts } from '@wix/crm';
import { maybePollHubSpotAfterWixSync } from '../../../../lib/hubspot/inbound-sync-scheduler';
import { syncWixContactToHubSpot } from '../../../../lib/sync/engine';
import { setCachedWixInstanceId } from '../../../../lib/wix/instance-cache';
import { runWithInstanceIdHint } from '../../../../lib/wix/sync-context';

export default contacts.onContactCreated(async (event) => {
  const contactId = event.entity._id;
  if (!contactId) {
    return;
  }

  const instanceId = event.metadata.instanceId ?? undefined;
  if (instanceId) {
    setCachedWixInstanceId(instanceId);
  }

  try {
    await runWithInstanceIdHint(instanceId, async () => {
      try {
        await syncWixContactToHubSpot(contactId, event.entity as Record<string, unknown>);
      } catch {
        // Error recorded in sync engine.
      }
      await maybePollHubSpotAfterWixSync();
    });
  } catch {
    // Keep Wix event pipeline non-blocking.
  }
});
