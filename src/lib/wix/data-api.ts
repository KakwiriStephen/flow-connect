import { wixRestFetch } from './rest-client';
import type { WixAppRuntime } from './app-runtime';

export type WixDataItem<T extends Record<string, unknown> = Record<string, unknown>> = {
  _id?: string;
} & T;

type QueryResponse<T> = {
  dataItems?: Array<{
    id?: string;
    data?: T & { _id?: string };
  }>;
};

type ItemResponse<T> = {
  dataItem?: {
    id?: string;
    data?: T & { _id?: string };
  };
};

function normalizeItem<T extends Record<string, unknown>>(
  item: { id?: string; data?: T & { _id?: string } } | undefined,
): WixDataItem<T> | undefined {
  if (!item?.data) {
    return undefined;
  }
  const id = item.data._id ?? item.id;
  return { ...item.data, _id: id };
}

export async function queryDataItems<T extends Record<string, unknown>>(
  runtime: WixAppRuntime,
  collectionId: string,
  filter?: Record<string, unknown>,
  limit = 100,
): Promise<WixDataItem<T>[]> {
  const result = await wixRestFetch<QueryResponse<T>>(
    runtime.accessToken,
    runtime.siteId,
    '/wix-data/v2/items/query',
    {
      method: 'POST',
      body: JSON.stringify({
        dataCollectionId: collectionId,
        query: {
          filter: filter ?? {},
          paging: { limit, offset: 0 },
        },
      }),
    },
  );

  return (result.dataItems ?? [])
    .map((item) => normalizeItem<T>(item))
    .filter((item): item is WixDataItem<T> => Boolean(item));
}

export async function insertDataItem<T extends Record<string, unknown>>(
  runtime: WixAppRuntime,
  collectionId: string,
  data: T,
): Promise<WixDataItem<T>> {
  const result = await wixRestFetch<ItemResponse<T>>(
    runtime.accessToken,
    runtime.siteId,
    '/wix-data/v2/items',
    {
      method: 'POST',
      body: JSON.stringify({
        dataCollectionId: collectionId,
        dataItem: { data },
      }),
    },
  );

  const item = normalizeItem<T>(result.dataItem);
  if (!item) {
    throw new Error(`Failed to insert into ${collectionId}`);
  }
  return item;
}

export async function updateDataItem<T extends Record<string, unknown>>(
  runtime: WixAppRuntime,
  collectionId: string,
  itemId: string,
  data: T,
): Promise<WixDataItem<T>> {
  const result = await wixRestFetch<ItemResponse<T>>(
    runtime.accessToken,
    runtime.siteId,
    `/wix-data/v2/items/${itemId}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        dataCollectionId: collectionId,
        dataItem: {
          data: {
            ...data,
            _id: itemId,
          },
        },
      }),
    },
  );

  const item = normalizeItem<T>(result.dataItem);
  if (!item) {
    throw new Error(`Failed to update ${collectionId}/${itemId}`);
  }
  return item;
}

export async function removeDataItem(
  runtime: WixAppRuntime,
  collectionId: string,
  itemId: string,
): Promise<void> {
  await wixRestFetch(
    runtime.accessToken,
    runtime.siteId,
    `/wix-data/v2/items/${itemId}?dataCollectionId=${encodeURIComponent(collectionId)}`,
    { method: 'DELETE' },
  );
}
