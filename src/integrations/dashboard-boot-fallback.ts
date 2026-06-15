import type { AstroIntegration } from 'astro';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DASHBOARD_COMP_ID = 'db001cd4-d06e-4db5-9101-ac2544be6a3c';

const STATIC_BOOT_HTML = `
      <div id="flowconnect-static-boot" style="padding:24px;font-family:Madefor,sans-serif;color:#162d3d">
        <p style="margin:0 0 8px">Loading FlowConnect…</p>
        <p style="margin:0;font-size:13px;color:#5c6c7b">If this stays blank, reinstall the app or use the dev dashboard link.</p>
      </div>
      <script>
        window.addEventListener('astro:hydrate', function () {
          var boot = document.getElementById('flowconnect-static-boot');
          if (boot) boot.remove();
        });
      </script>`;

async function patchDashboardEntry(rootDir: string): Promise<void> {
  const entryPath = join(
    rootDir,
    '.astro/integrations/_wix_astro_backoffice-extensions/backoffice',
    DASHBOARD_COMP_ID,
    'entry.astro',
  );

  let contents: string;
  try {
    contents = await readFile(entryPath, 'utf-8');
  } catch {
    return;
  }

  if (contents.includes('flowconnect-static-boot')) {
    return;
  }

  const updated = contents.replace(
    '<div>\n      <WrappedComponent client:only="react" />',
    `<div>${STATIC_BOOT_HTML}\n      <WrappedComponent client:only="react" />`,
  );

  if (updated !== contents) {
    await writeFile(entryPath, updated, 'utf-8');
  }
}

export function dashboardBootFallback(): AstroIntegration {
  let rootDir: string | null = null;

  return {
    name: 'flowconnect-dashboard-boot-fallback',
    hooks: {
      'astro:config:setup'({ config }) {
        rootDir = fileURLToPath(config.root);
      },
      async 'wix:model:setup'() {
        if (rootDir) {
          await patchDashboardEntry(rootDir);
        }
      },
      async 'wix:model:changed'() {
        if (rootDir) {
          await patchDashboardEntry(rootDir);
        }
      },
      async 'astro:config:done'() {
        if (rootDir) {
          await patchDashboardEntry(rootDir);
        }
      },
    },
  };
}
