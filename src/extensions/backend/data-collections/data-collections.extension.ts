import { extensions } from '@wix/astro/builders';

import fieldMappingsCollection from './field-mappings';

import contactSyncMapCollection from './contact-sync-map';

import syncLedgerCollection from './sync-ledger';

import syncErrorsCollection from './sync-errors';

import hubspotConnectionCollection from './hubspot-connection';

export default extensions.dataCollections({
  id: '05eaf06e-7a01-4a51-96b0-44eeea713594',
  name: 'Data Collections',
  collections: [
    fieldMappingsCollection,
    contactSyncMapCollection,
    syncLedgerCollection,
    syncErrorsCollection,
    hubspotConnectionCollection
  ],
});
