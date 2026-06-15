export function readRuntimeEnv(name: string): string | undefined {
  const metaEnv = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  const fromMeta =
    metaEnv && typeof metaEnv === 'object'
      ? (metaEnv as Record<string, string | undefined>)[name]
      : undefined;
  if (typeof fromMeta === 'string' && fromMeta.length > 0) {
    return fromMeta;
  }
  if (typeof process !== 'undefined' && process.env[name]) {
    return process.env[name];
  }
  return undefined;
}

export function readRuntimeEnvBoolean(name: string): boolean {
  const value = readRuntimeEnv(name);
  return value === 'true' || value === '1';
}

export function isDevRuntime(): boolean {
  const metaEnv = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  if (metaEnv && (metaEnv as { DEV?: boolean }).DEV) {
    return true;
  }
  return readRuntimeEnv('NODE_ENV') === 'development';
}
