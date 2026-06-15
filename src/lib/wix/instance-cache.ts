import { readRuntimeEnv } from '../runtime-env';

let cachedWixInstanceId: string | undefined;

export function setCachedWixInstanceId(instanceId: string | undefined): void {
  if (instanceId && instanceId !== '00000000-0000-0000-0000-000000000000') {
    cachedWixInstanceId = instanceId;
    return;
  }
  cachedWixInstanceId = undefined;
}

export function clearCachedWixInstanceId(): void {
  cachedWixInstanceId = undefined;
}

export function getCachedWixInstanceId(): string | undefined {
  if (cachedWixInstanceId) {
    return cachedWixInstanceId;
  }
  const envInstance = readRuntimeEnv('WIX_CLIENT_INSTANCE_ID');
  if (envInstance && envInstance !== '00000000-0000-0000-0000-000000000000') {
    return envInstance;
  }
  return undefined;
}
