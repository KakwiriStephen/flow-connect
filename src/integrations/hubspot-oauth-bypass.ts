import type { AstroIntegration } from 'astro';
import { fileURLToPath } from 'node:url';
import {
  startHubSpotOAuthCallbackServer,
  stopHubSpotOAuthCallbackServer,
} from '../../scripts/hubspot-oauth-callback-server.ts';

export function hubspotOAuthBypass(): AstroIntegration {
  return {
    name: 'flowconnect-hubspot-oauth-bypass',
    hooks: {
      'astro:config:setup'({ addMiddleware }) {
        addMiddleware({
          order: 'pre',
          entrypoint: fileURLToPath(
            new URL('../middleware/wix-anonymous-bypass.ts', import.meta.url),
          ),
        });
      },
      'astro:server:start'() {
        startHubSpotOAuthCallbackServer();
      },
      'astro:server:done'() {
        stopHubSpotOAuthCallbackServer();
      },
    },
  };
}
