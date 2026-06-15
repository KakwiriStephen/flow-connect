import {
  HUBSPOT_ATTRIBUTION_PROPERTIES,
  HUBSPOT_SYNC_PROPERTIES,
} from '../constants';
import { hubSpotFetch } from './client';

type HubSpotPropertyDefinition = {
  name: string;
  label: string;
  type: string;
  fieldType: string;
  groupName: string;
};

const CUSTOM_PROPERTIES: HubSpotPropertyDefinition[] = [
  ...Object.values(HUBSPOT_SYNC_PROPERTIES).map((name) => ({
    name,
    label: name.replace(/_/g, ' '),
    type: 'string',
    fieldType: 'text',
    groupName: 'contactinformation',
  })),
  ...Object.entries(HUBSPOT_ATTRIBUTION_PROPERTIES).map(([, name]) => ({
    name,
    label: name.replace(/_/g, ' '),
    type: 'string',
    fieldType: 'text',
    groupName: 'contactinformation',
  })),
];

export async function ensureHubSpotContactProperties(accessToken: string): Promise<void> {
  for (const property of CUSTOM_PROPERTIES) {
    try {
      await hubSpotFetch(accessToken, `/crm/v3/properties/contacts/${property.name}`);
    } catch {
      try {
        await hubSpotFetch(accessToken, '/crm/v3/properties/contacts', {
          method: 'POST',
          body: JSON.stringify(property),
        });
      } catch {
        // Property may already exist or portal may restrict creation — continue.
      }
    }
  }
}

export async function listHubSpotContactProperties(
  accessToken: string,
): Promise<Array<{ name: string; label: string }>> {
  const result = await hubSpotFetch<{ results: Array<{ name: string; label: string }> }>(
    accessToken,
    '/crm/v3/properties/contacts?limit=100',
  );
  return result.results ?? [];
}
