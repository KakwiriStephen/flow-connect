import { auth } from '@wix/essentials';
import { items } from '@wix/data';
import { resolveWixAppRuntime, type WixAppRuntime } from './app-runtime';
import {
  insertDataItem,
  queryDataItems,
  removeDataItem,
  updateDataItem,
  type WixDataItem,
} from './data-api';
import { getInstanceIdHint } from './sync-context';

const elevatedQuery = auth.elevate(items.query);
const elevatedInsert = auth.elevate(items.insert);
const elevatedUpdate = auth.elevate(items.update);
const elevatedRemove = auth.elevate(items.remove);

async function getRuntime(): Promise<WixAppRuntime | null> {
  return resolveWixAppRuntime(getInstanceIdHint());
}

export async function dataQuery<T extends Record<string, unknown>>(
  collectionId: string,
  filter?: Record<string, unknown>,
  limit = 100,
): Promise<WixDataItem<T>[]> {
  const runtime = await getRuntime();
  if (runtime) {
    return queryDataItems<T>(runtime, collectionId, filter, limit);
  }

  let query = elevatedQuery(collectionId).limit(limit);
  if (filter) {
    for (const [field, value] of Object.entries(filter)) {
      query = query.eq(field, value);
    }
  }
  const result = await query.find();
  return result.items as WixDataItem<T>[];
}

export async function dataQueryAll<T extends Record<string, unknown>>(
  collectionId: string,
  limit = 100,
): Promise<WixDataItem<T>[]> {
  const runtime = await getRuntime();
  if (runtime) {
    return queryDataItems<T>(runtime, collectionId, undefined, limit);
  }

  const result = await elevatedQuery(collectionId).limit(limit).find();
  return result.items as WixDataItem<T>[];
}

export async function dataInsert<T extends Record<string, unknown>>(
  collectionId: string,
  data: T,
): Promise<WixDataItem<T>> {
  const runtime = await getRuntime();
  if (runtime) {
    return insertDataItem(runtime, collectionId, data);
  }

  const result = await elevatedInsert(collectionId, data);
  return result as WixDataItem<T>;
}

export async function dataUpdate<T extends Record<string, unknown>>(
  collectionId: string,
  item: WixDataItem<T>,
): Promise<WixDataItem<T>> {
  const runtime = await getRuntime();
  if (runtime) {
    if (!item._id) {
      throw new Error(`Missing _id for update in ${collectionId}`);
    }
    const { _id, ...rest } = item;
    return updateDataItem(runtime, collectionId, _id, rest as T);
  }

  const result = await elevatedUpdate(collectionId, item as Parameters<typeof elevatedUpdate>[1]);
  return result as WixDataItem<T>;
}

export async function dataRemove(collectionId: string, itemId: string): Promise<void> {
  const runtime = await getRuntime();
  if (runtime) {
    await removeDataItem(runtime, collectionId, itemId);
    return;
  }

  await elevatedRemove(collectionId, itemId);
}
