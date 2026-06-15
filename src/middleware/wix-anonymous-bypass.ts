import { defineMiddleware } from 'astro:middleware';
import { getWixAppAccessToken } from '../lib/wix/app-auth';
import { resolveWebhookInstanceId } from '../lib/hubspot/webhook-handler';
import { resolveWixInstanceId } from '../lib/wix/resolve-instance-id';
import { setCachedWixInstanceId } from '../lib/wix/instance-cache';
import { formatBearerToken } from '../lib/wix/rest-client';
import { runWithInstanceIdHint } from '../lib/wix/sync-context';

function hasWixAuth(context: {
  request: Request;
  cookies: { get: (name: string) => { value: string } | undefined };
}): boolean {
  if (context.request.headers.get('Authorization')) {
    return true;
  }
  return Boolean(context.cookies.get('wixSession')?.value);
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  if (
    (pathname === '/api/hubspot/webhook' && context.request.method === 'POST') ||
    (import.meta.env.DEV && pathname === '/api/sync/contact' && context.request.method === 'POST')
  ) {
    let instanceId = resolveWebhookInstanceId(context.request) ?? (await resolveWixInstanceId());

    if (
      !instanceId &&
      import.meta.env.DEV &&
      pathname === '/api/sync/contact' &&
      context.request.method === 'POST'
    ) {
      try {
        const body = (await context.request.clone().json()) as { instanceId?: string };
        instanceId = body.instanceId;
      } catch {
        // ignore
      }
    }

    if (!instanceId) {
      return Response.json(
        {
          error:
            'Missing Wix instance ID. Re-register webhooks from the dashboard or pass ?instanceId= on the webhook URL.',
        },
        { status: 503 },
      );
    }

    const appToken = await getWixAppAccessToken(instanceId);
    if (!appToken) {
      return Response.json(
        { error: 'App instance token unavailable for webhook processing.' },
        { status: 503 },
      );
    }

    const headers = new Headers(context.request.headers);
    headers.set('Authorization', formatBearerToken(appToken));
    context.request = new Request(context.request, { headers });

    return runWithInstanceIdHint(instanceId, () => next());
  }

  if (hasWixAuth(context)) {
    const instanceId = await resolveWixInstanceId();
    if (instanceId) {
      setCachedWixInstanceId(instanceId);
      return runWithInstanceIdHint(instanceId, () => next());
    }
    return next();
  }

  if (pathname.startsWith('/_wix/')) {
    return next();
  }

  if (pathname === '/hubspot-oauth-callback.html' && context.request.method === 'GET') {
    return next();
  }

  if (pathname === '/api/hubspot/oauth/callback' && context.request.method === 'GET') {
    return next();
  }

  if (pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const acceptsHtml = context.request.headers.get('Accept')?.includes('text/html');
  if (context.request.method === 'GET' && (pathname === '/' || acceptsHtml)) {
    return new Response(
      '<!DOCTYPE html><html><body><p>FlowConnect dev server. Open the app from the Wix dashboard link in your terminal.</p></body></html>',
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  return next();
});
