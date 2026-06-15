import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const HUBSPOT_OAUTH_CALLBACK_PORT = 4322;

let callbackServer: Server | undefined;

function loadCallbackHtml(): string {
  return readFileSync(join(process.cwd(), 'public/hubspot-oauth-callback.html'), 'utf-8');
}

export function getHubSpotOAuthCallbackPort(): number {
  return HUBSPOT_OAUTH_CALLBACK_PORT;
}

export function getHubSpotOAuthCallbackUrl(): string {
  return `http://localhost:${HUBSPOT_OAUTH_CALLBACK_PORT}`;
}

export function startHubSpotOAuthCallbackServer(): Server {
  if (callbackServer) {
    return callbackServer;
  }

  const html = loadCallbackHtml();
  callbackServer = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  callbackServer.listen(HUBSPOT_OAUTH_CALLBACK_PORT, '127.0.0.1');
  return callbackServer;
}

export function stopHubSpotOAuthCallbackServer(): void {
  callbackServer?.close();
  callbackServer = undefined;
}
