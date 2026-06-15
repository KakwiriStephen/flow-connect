import { getWixAppAccessToken } from './app-auth';
import { resolveWixInstanceId } from './resolve-instance-id';
import { resolveWixSiteId } from './site-id';

export type WixAppRuntime = {
  instanceId: string;
  accessToken: string;
  siteId: string;
};

export async function resolveWixAppRuntime(
  instanceIdHint?: string,
): Promise<WixAppRuntime | null> {
  const instanceId = instanceIdHint ?? (await resolveWixInstanceId());
  if (!instanceId) {
    return null;
  }

  const accessToken = await getWixAppAccessToken(instanceId);
  if (!accessToken) {
    return null;
  }

  const siteId = await resolveWixSiteId(accessToken);
  if (!siteId) {
    return null;
  }

  return { instanceId, accessToken, siteId };
}
