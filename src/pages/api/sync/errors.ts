import type { APIRoute } from 'astro';
import { listRecentSyncErrors } from '../../../lib/sync/errors';
import { jsonResponse } from '../../../lib/http';

export const GET: APIRoute = async () => {
  const errors = await listRecentSyncErrors(20);
  return jsonResponse({ errors });
};
