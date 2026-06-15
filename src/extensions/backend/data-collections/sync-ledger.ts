import type { DataCollection } from '@wix/astro/builders';

export const collectionIdSuffix = 'sync-ledger';

export default {
  idSuffix: collectionIdSuffix,
  displayName: 'Sync Ledger',
  displayField: 'syncId',
  fields: [
    { key: 'syncId', displayName: 'Sync ID', type: 'TEXT' },
    { key: 'source', displayName: 'Source', type: 'TEXT' },
    { key: 'origin', displayName: 'Origin', type: 'TEXT' },
    { key: 'entityType', displayName: 'Entity Type', type: 'TEXT' },
    { key: 'entityId', displayName: 'Entity ID', type: 'TEXT' },
    { key: 'propertyHash', displayName: 'Property Hash', type: 'TEXT' },
    { key: 'expiresAt', displayName: 'Expires At', type: 'DATETIME' },
  ],
  dataPermissions: {
    itemRead: 'PRIVILEGED',
    itemInsert: 'PRIVILEGED',
    itemUpdate: 'PRIVILEGED',
    itemRemove: 'PRIVILEGED',
  },
  indexes: [{ fields: [{ path: 'syncId' }], unique: true }],
  initialData: [],
} satisfies DataCollection;
