import { readRuntimeEnv } from '../runtime-env';
import { auth } from '@wix/essentials';
import { getCachedWixInstanceId, setCachedWixInstanceId } from './instance-cache';
import { getInstanceIdHint } from './sync-context';

const PLACEHOLDER = '00000000-0000-0000-0000-000000000000';

function isValidInstanceId(instanceId: string | undefined): instanceId is string {
  return Boolean(instanceId && instanceId !== PLACEHOLDER);
}

async function resolveFromStoredConnection(): Promise<string | undefined> {
  const { getConnection } = await import('../hubspot/client');
  const connection = await getConnection();
  const stored = connection?.wixInstanceId;
  if (isValidInstanceId(stored)) {
    setCachedWixInstanceId(stored);
    return stored;
  }
  return undefined;
}

/** Resolve Wix instance ID: hint → cache → dashboard auth → stored connection → env. */
export async function resolveWixInstanceId(): Promise<string | undefined> {
  const hint = getInstanceIdHint();
  if (isValidInstanceId(hint)) {
    return hint;
  }

  const cached = getCachedWixInstanceId();
  if (isValidInstanceId(cached)) {
    return cached;
  }

  try {
    const tokenInfo = await auth.getTokenInfo();
    if (isValidInstanceId(tokenInfo.instanceId)) {
      setCachedWixInstanceId(tokenInfo.instanceId);
      return tokenInfo.instanceId;
    }
  } catch {
    // Request is not in an authenticated dashboard context.
  }

  const fromConnection = await resolveFromStoredConnection();
  if (fromConnection) {
    return fromConnection;
  }

  const envInstance = readRuntimeEnv('WIX_CLIENT_INSTANCE_ID');
  if (isValidInstanceId(envInstance)) {
    setCachedWixInstanceId(envInstance);
    return envInstance;
  }

  return undefined;
}
