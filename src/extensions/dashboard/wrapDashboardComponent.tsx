import { withContextualWixClient } from '@wix/dashboard/dist/esm/internal.js';
import type { ComponentType, FC, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

function HostBootShell({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasContent, setHasContent] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const check = () => {
      if (container.childElementCount > 0) {
        setHasContent(true);
        setTimedOut(false);
      }
    };

    check();
    const observer = new MutationObserver(check);
    observer.observe(container, { childList: true, subtree: true });

    const timeout = window.setTimeout(() => {
      setTimedOut((current) => (container.childElementCount > 0 ? false : current || true));
    }, 12000);

    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <>
      {!hasContent ? (
        <div style={{ padding: 24, fontFamily: 'Madefor, sans-serif', color: '#162d3d' }}>
          {!timedOut ? (
            <>
              <p style={{ margin: '0 0 8px' }}>Loading FlowConnect…</p>
              <p style={{ margin: 0, fontSize: 13, color: '#5c6c7b' }}>
                Connecting to the Wix dashboard.
              </p>
            </>
          ) : (
            <>
              <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>FlowConnect could not connect</h2>
              <p style={{ margin: '0 0 8px', fontSize: 14 }}>
                Open this app from <strong>Apps → FlowConnect</strong> in your Wix dashboard.
              </p>
              <p style={{ margin: 0, fontSize: 13, color: '#5c6c7b' }}>
                For local dev, keep <code>npm run dev</code> running and use the Dashboard link from
                your terminal.
              </p>
            </>
          )}
        </div>
      ) : null}
      <div ref={containerRef}>{children}</div>
    </>
  );
}

export function wrapComponent<P extends object>(component: ComponentType<P>) {
  const Hosted = withContextualWixClient(component);
  const Wrapped: FC<P> = (props) => (
    <HostBootShell>
      <Hosted {...props} />
    </HostBootShell>
  );
  Wrapped.displayName = `wrapComponent(${component.displayName ?? component.name ?? 'Component'})`;
  return Wrapped;
}
