import { getWixAppAccessToken } from './app-auth';
import { resolveWixInstanceId } from './resolve-instance-id';

export async function resolveWixAppAccessToken(): Promise<string | null> {
  const instanceId = await resolveWixInstanceId();
  if (!instanceId) {
    return null;
  }
  return getWixAppAccessToken(instanceId);
}
