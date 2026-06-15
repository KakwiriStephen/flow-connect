// @ts-check
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import wix from '@wix/astro';
import react from "@astrojs/react";
import cloudflare from "@astrojs/cloudflare";
import { hubspotOAuthBypass } from './src/integrations/hubspot-oauth-bypass.ts';
import { dashboardBootFallback } from './src/integrations/dashboard-boot-fallback.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const env = loadEnv('', root, '');
const defaultWrapComponentPath = fileURLToPath(
  new URL(
    './node_modules/@wix/astro/build/dependencies/astro-backoffice-extensions/browser-runtime/wrapComponent.js',
    import.meta.url,
  ),
);
const dashboardWrapComponentPath = fileURLToPath(
  new URL('./src/extensions/dashboard/wrapDashboardComponent.tsx', import.meta.url),
);

export default defineConfig({
  output: "server",
  adapter: cloudflare(),
  integrations: [hubspotOAuthBypass(), wix(), dashboardBootFallback(), react()],
  image: { domains: ["static.wixstatic.com"] },
  security: { checkOrigin: false },
  devToolbar: { enabled: false },
  env: {
    schema: {
      HUBSPOT_CLIENT_ID: envField.string({ context: 'server', access: 'secret' }),
      HUBSPOT_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret' }),
      HUBSPOT_APP_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      HUBSPOT_OAUTH_REDIRECT_URI: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
      HUBSPOT_OAUTH_SCOPES: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
      HUBSPOT_OAUTH_OPTIONAL_SCOPES: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
      FLOWCONNECT_PUBLIC_BASE_URL: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
      FLOWCONNECT_WEBHOOK_RELAY_URL: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
    },
  },
  vite: {
    resolve: {
      alias: {
        [defaultWrapComponentPath]: dashboardWrapComponentPath,
      },
    },
    define: {
      'import.meta.env.HUBSPOT_CLIENT_ID': JSON.stringify(env.HUBSPOT_CLIENT_ID ?? ''),
      'import.meta.env.HUBSPOT_CLIENT_SECRET': JSON.stringify(env.HUBSPOT_CLIENT_SECRET ?? ''),
      'import.meta.env.HUBSPOT_APP_ID': JSON.stringify(env.HUBSPOT_APP_ID ?? ''),
      'import.meta.env.HUBSPOT_OAUTH_REDIRECT_URI': JSON.stringify(env.HUBSPOT_OAUTH_REDIRECT_URI ?? ''),
      'import.meta.env.HUBSPOT_OAUTH_SCOPES': JSON.stringify(env.HUBSPOT_OAUTH_SCOPES ?? ''),
      'import.meta.env.HUBSPOT_OAUTH_OPTIONAL_SCOPES': JSON.stringify(env.HUBSPOT_OAUTH_OPTIONAL_SCOPES ?? ''),
      'import.meta.env.FLOWCONNECT_PUBLIC_BASE_URL': JSON.stringify(env.FLOWCONNECT_PUBLIC_BASE_URL ?? ''),
      'import.meta.env.FLOWCONNECT_WEBHOOK_RELAY_URL': JSON.stringify(env.FLOWCONNECT_WEBHOOK_RELAY_URL ?? ''),
    },
  },
});
