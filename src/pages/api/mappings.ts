import type { APIRoute } from 'astro';
import type { SyncDirection } from '../../lib/constants';
import {
  ensureDefaultFieldMappings,
  listFieldMappings,
  replaceFieldMappings,
  type FieldMappingRecord,
} from '../../lib/sync/store';
import { errorResponse, jsonResponse } from '../../lib/http';

export const GET: APIRoute = async () => {
  await ensureDefaultFieldMappings();
  const mappings = await listFieldMappings();
  return jsonResponse({ mappings });
};

export const PUT: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { mappings?: FieldMappingRecord[] };
    if (!body.mappings || !Array.isArray(body.mappings)) {
      return errorResponse('mappings array is required');
    }

    const validDirections: SyncDirection[] = ['wix_to_hubspot', 'hubspot_to_wix', 'bidirectional'];
    for (const mapping of body.mappings) {
      if (!mapping.wixField || !mapping.hubspotProperty || !validDirections.includes(mapping.direction)) {
        return errorResponse('Each mapping requires wixField, hubspotProperty, and a valid direction');
      }
    }

    await replaceFieldMappings(body.mappings);
    return jsonResponse({ mappings: body.mappings });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save mappings';
    return errorResponse(message, 500);
  }
};
