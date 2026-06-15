let currentInstanceIdHint: string | undefined;

export function runWithInstanceIdHint<T>(
  instanceId: string | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const previous = currentInstanceIdHint;
  currentInstanceIdHint = instanceId;
  return fn().finally(() => {
    currentInstanceIdHint = previous;
  });
}

export function getInstanceIdHint(): string | undefined {
  return currentInstanceIdHint;
}
