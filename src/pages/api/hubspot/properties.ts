import type { APIRoute } from 'astro';
import { getValidAccessToken } from '../../../lib/hubspot/client';
import { listHubSpotContactProperties } from '../../../lib/hubspot/properties';
import { HUBSPOT_CONTACT_PROPERTY_OPTIONS } from '../../../lib/constants';
import { jsonResponse } from '../../../lib/http';

export const GET: APIRoute = async () => {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return jsonResponse({ properties: HUBSPOT_CONTACT_PROPERTY_OPTIONS }, 200);
  }

  try {
    const properties = await listHubSpotContactProperties(accessToken);
    return jsonResponse({
      properties: properties.map((property) => ({
        id: property.name,
        value: `${property.label} (${property.name})`,
      })),
    });
  } catch {
    return jsonResponse({ properties: HUBSPOT_CONTACT_PROPERTY_OPTIONS }, 200);
  }
};
