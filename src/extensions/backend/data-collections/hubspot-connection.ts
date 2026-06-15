import type { DataCollection } from '@wix/astro/builders';

export const collectionIdSuffix = 'hubspot-connection';

export default {
  idSuffix: collectionIdSuffix,
  displayName: 'HubSpot Connection',
  displayField: 'portalId',
  fields: [
    { key: 'portalId', displayName: 'Portal ID', type: 'TEXT' },
    { key: 'hubId', displayName: 'Hub ID', type: 'TEXT' },
    { key: 'wixInstanceId', displayName: 'Wix Instance ID', type: 'TEXT' },
    { key: 'accessToken', displayName: 'Access Token', type: 'TEXT', encrypted: true },
    { key: 'refreshToken', displayName: 'Refresh Token', type: 'TEXT', encrypted: true },
    { key: 'expiresAt', displayName: 'Expires At', type: 'DATETIME' },
    { key: 'connectedAt', displayName: 'Connected At', type: 'DATETIME' },
    { key: 'lastHubSpotPollAt', displayName: 'Last HubSpot Poll At', type: 'DATETIME' },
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
