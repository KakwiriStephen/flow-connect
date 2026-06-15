import type { DataCollection } from '@wix/astro/builders';

export const collectionIdSuffix = 'contact-sync-map';

export default {
  idSuffix: collectionIdSuffix,
  displayName: 'Contact Sync Map',
  displayField: 'wixContactId',
  fields: [
    { key: 'wixContactId', displayName: 'Wix Contact ID', type: 'TEXT' },
    { key: 'hubspotContactId', displayName: 'HubSpot Contact ID', type: 'TEXT' },
  ],
  dataPermissions: {
    itemRead: 'PRIVILEGED',
    itemInsert: 'PRIVILEGED',
    itemUpdate: 'PRIVILEGED',
    itemRemove: 'PRIVILEGED',
  },
  indexes: [
    { fields: [{ path: 'wixContactId' }], unique: true },
    { fields: [{ path: 'hubspotContactId' }], unique: true },
  ],
  initialData: [],
} satisfies DataCollection;
