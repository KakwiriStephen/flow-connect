import type { DataCollection } from '@wix/astro/builders';

export const collectionIdSuffix = 'field-mappings';

export default {
  idSuffix: collectionIdSuffix,
  displayName: 'Field Mappings',
  displayField: 'wixField',
  fields: [
    { key: 'wixField', displayName: 'Wix Field', type: 'TEXT' },
    { key: 'hubspotProperty', displayName: 'HubSpot Property', type: 'TEXT' },
    { key: 'direction', displayName: 'Direction', type: 'TEXT' },
    { key: 'transform', displayName: 'Transform', type: 'TEXT' },
  ],
  dataPermissions: {
    itemRead: 'PRIVILEGED',
    itemInsert: 'PRIVILEGED',
    itemUpdate: 'PRIVILEGED',
    itemRemove: 'PRIVILEGED',
  },
  indexes: [],
  initialData: [],
} satisfies DataCollection;
