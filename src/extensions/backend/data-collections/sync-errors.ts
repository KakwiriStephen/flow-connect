import type { DataCollection } from '@wix/astro/builders';

export const collectionIdSuffix = 'sync-errors';

export default {
  idSuffix: collectionIdSuffix,
  displayName: 'Sync Errors',
  displayField: 'message',
  fields: [
    { key: 'direction', displayName: 'Direction', type: 'TEXT' },
    { key: 'entityId', displayName: 'Entity ID', type: 'TEXT' },
    { key: 'message', displayName: 'Message', type: 'TEXT' },
    { key: 'occurredAt', displayName: 'Occurred At', type: 'DATETIME' },
  ],
  dataPermissions: {
    itemRead: 'PRIVILEGED',
    itemInsert: 'PRIVILEGED',
    itemUpdate: 'PRIVILEGED',
    itemRemove: 'PRIVILEGED',
  },
  indexes: [{ fields: [{ path: 'occurredAt' }] }],
  initialData: [],
} satisfies DataCollection;
