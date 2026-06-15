import type { ComponentType, FC, ReactNode } from 'react';
import { Component } from 'react';
import { WixDesignSystemProvider } from '@wix/design-system';

class DashboardErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: 'Madefor, sans-serif', color: '#162d3d' }}>
          <h2 style={{ margin: '0 0 12px' }}>FlowConnect failed to load</h2>
          <p style={{ margin: 0 }}>{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function withProviders<P extends object = object>(Component: FC<P>) {
  const Wrapped: FC<P> = (props) => (
    <DashboardErrorBoundary>
      <WixDesignSystemProvider
        theme={{ className: 'flowconnect-theme' }}
        features={{ newColorsBranding: true }}
      >
        <Component {...props} />
      </WixDesignSystemProvider>
    </DashboardErrorBoundary>
  );

  Wrapped.displayName = `withProviders(${Component.displayName ?? Component.name ?? 'Component'})`;
  return Wrapped as ComponentType<P>;
}

export { withProviders };
