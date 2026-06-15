import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dropdown,
  EmptyState,
  FloatingNotification,
  IconButton,
  Loader,
  Page,
  Table,
  Text,
  TextButton,
} from '@wix/design-system';
import { LinkSmall, Refresh, StatusComplete } from '@wix/wix-ui-icons-common';
import { httpClient } from '@wix/essentials';
import '@wix/design-system/styles.global.css';
import './flowconnect-theme.css';
import type { SyncDirection } from '../../../../lib/constants';
import withProviders from '../../withProviders';

type FieldMapping = {
  wixField: string;
  hubspotProperty: string;
  direction: SyncDirection;
  transform?: string;
};

type MappingRow = FieldMapping & {
  id: string;
  index: number;
};

type ConnectionStatus = {
  connected: boolean;
  portalId?: string;
  connectedAt?: string;
  lastHubSpotPollAt?: string;
  publicBaseUrl?: string;
  webhookRelayUrl?: string;
  webhookUrl?: string;
  webhooksEnabled?: boolean;
  inboundSyncMode?: 'webhook_relay' | 'polling' | 'webhook_local';
};

const DASHBOARD_POLL_INTERVAL_MS = 180_000;

type DropdownOption = { id: string; value: string };

type SyncError = {
  direction: string;
  entityId?: string;
  message: string;
  occurredAt: string;
};

type Toast = {
  text: string;
  type: 'standard' | 'success' | 'destructive';
};

const DIRECTION_OPTIONS: DropdownOption[] = [
  { id: 'bidirectional', value: 'Bidirectional' },
  { id: 'wix_to_hubspot', value: 'Wix → HubSpot' },
  { id: 'hubspot_to_wix', value: 'HubSpot → Wix' },
];

const TRANSFORM_OPTIONS: DropdownOption[] = [
  { id: '', value: 'None' },
  { id: 'trim', value: 'Trim' },
  { id: 'lowercase', value: 'Lowercase' },
];

const DEFAULT_WIX_FIELDS: DropdownOption[] = [
  { id: 'info.name.first', value: 'First name' },
  { id: 'info.name.last', value: 'Last name' },
  { id: 'primaryInfo.email', value: 'Email' },
  { id: 'primaryInfo.phone', value: 'Phone' },
  { id: 'firstName', value: 'Form: firstName' },
  { id: 'lastName', value: 'Form: lastName' },
  { id: 'email', value: 'Form: email' },
  { id: 'phone', value: 'Form: phone' },
];

const DEFAULT_HUBSPOT_PROPERTIES: DropdownOption[] = [
  { id: 'firstname', value: 'firstname' },
  { id: 'lastname', value: 'lastname' },
  { id: 'email', value: 'email' },
  { id: 'phone', value: 'phone' },
  { id: 'company', value: 'company' },
  { id: 'jobtitle', value: 'jobtitle' },
];

function getApiBase(): string {
  return new URL(import.meta.url).origin;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await httpClient.fetchWithAuth(`${getApiBase()}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const body = JSON.parse(text) as { error?: string; skippedReason?: string };
      if (body.error) {
        message = body.error;
      } else if (body.skippedReason) {
        message = body.skippedReason;
      }
    } catch {
      // keep raw text
    }
    throw new Error(message || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function toastTypeForMessage(text: string): Toast['type'] {
  const lower = text.toLowerCase();
  if (lower.includes('fail') || lower.includes('error') || lower.includes('blocked')) {
    return 'destructive';
  }
  if (
    lower.includes('success') ||
    lower.includes('saved') ||
    lower.includes('connected') ||
    lower.includes('disconnected')
  ) {
    return 'success';
  }
  return 'standard';
}

const DashboardPage: FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>({ connected: false });
  const [mappings, setMappings] = useState<FieldMapping[]>([]);
  const [hubspotProperties, setHubspotProperties] = useState<DropdownOption[]>(
    DEFAULT_HUBSPOT_PROPERTIES,
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncErrors, setSyncErrors] = useState<SyncError[]>([]);

  const showToast = useCallback((text: string, type?: Toast['type']) => {
    setToast({ text, type: type ?? toastTypeForMessage(text) });
  }, []);

  useEffect(() => {
    if (!toast || toast.type === 'destructive') {
      return;
    }
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setToast(null);
    try {
      const [statusData, mappingsData, propertiesData, errorsData] = await Promise.all([
        apiFetch<ConnectionStatus>('/api/hubspot/status'),
        apiFetch<{ mappings: FieldMapping[] }>('/api/mappings'),
        apiFetch<{ properties: DropdownOption[] }>('/api/hubspot/properties').catch(() => ({
          properties: DEFAULT_HUBSPOT_PROPERTIES,
        })),
        apiFetch<{ errors: SyncError[] }>('/api/sync/errors').catch(() => ({ errors: [] })),
      ]);
      setStatus(statusData);
      setMappings(mappingsData.mappings);
      setSyncErrors(errorsData.errors);
      if (propertiesData.properties.length > 0) {
        setHubspotProperties(propertiesData.properties);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard data';
      setLoadError(message);
      showToast(message, 'destructive');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!status.connected || status.inboundSyncMode !== 'polling') {
      return;
    }

    const poll = async () => {
      try {
        const result = await apiFetch<{ processed: number; lastPollAt: string }>(
          '/api/sync/poll-hubspot',
          { method: 'POST', body: JSON.stringify({}) },
        );
        if (result.processed > 0) {
          setStatus((current) => ({ ...current, lastHubSpotPollAt: result.lastPollAt }));
        }
      } catch {
        // Background poll is best-effort; errors surface in sync panel on refresh.
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), DASHBOARD_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [status.connected, status.inboundSyncMode]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; code?: string; error?: string } | undefined;
      if (data?.type !== 'flowconnect-hubspot-oauth') {
        return;
      }
      if (data.error) {
        showToast(`HubSpot authorization failed: ${data.error}`, 'destructive');
        return;
      }
      if (!data.code) {
        return;
      }
      void (async () => {
        setToast(null);
        try {
          await apiFetch('/api/hubspot/oauth/exchange', {
            method: 'POST',
            body: JSON.stringify({ code: data.code }),
          });
          await loadData();
          showToast('HubSpot connected successfully.', 'success');
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Failed to complete HubSpot connection',
            'destructive',
          );
        }
      })();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadData, showToast]);

  const handleConnect = async () => {
    setToast(null);
    try {
      const data = await apiFetch<{ authorizeUrl: string }>('/api/hubspot/connect');
      const popup = window.open(
        data.authorizeUrl,
        'flowconnect_hubspot_oauth',
        'popup,width=720,height=800',
      );
      if (!popup) {
        showToast('Popup blocked. Allow popups for this site and try again.', 'destructive');
        return;
      }
      const timer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(timer);
          void loadData();
        }
      }, 500);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to start HubSpot OAuth', 'destructive');
    }
  };

  const handleRegisterWebhooks = async () => {
    setToast(null);
    try {
      const data = await apiFetch<{ webhookUrl: string; registered: boolean }>(
        '/api/hubspot/register-webhooks',
        { method: 'POST' },
      );
      await loadData();
      showToast(`Webhooks registered at ${data.webhookUrl}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to register webhooks', 'destructive');
    }
  };

  const handlePollHubSpot = async () => {
    setToast(null);
    try {
      const data = await apiFetch<{ processed: number; skipped: number; lastPollAt: string }>(
        '/api/sync/poll-hubspot',
        { method: 'POST', body: JSON.stringify({ force: true }) },
      );
      await loadData();
      showToast(
        data.processed > 0
          ? `Synced ${data.processed} contact(s) from HubSpot.`
          : 'HubSpot poll complete — no new changes.',
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'HubSpot poll failed', 'destructive');
    }
  };

  const inboundSyncLabel = useMemo(() => {
    if (!status.connected) {
      return '';
    }
    switch (status.inboundSyncMode) {
      case 'webhook_relay':
        return 'HubSpot → Wix via webhook relay (real-time)';
      case 'webhook_local':
        return 'HubSpot → Wix via local webhook (dev)';
      case 'polling':
        return 'HubSpot → Wix via automatic polling';
      default:
        return status.webhooksEnabled
          ? 'HubSpot → Wix webhooks ready'
          : 'Wix → HubSpot only until inbound sync is configured';
    }
  }, [status.connected, status.inboundSyncMode, status.webhooksEnabled]);

  const handleDisconnect = async () => {
    setToast(null);
    try {
      await apiFetch('/api/hubspot/status', { method: 'DELETE' });
      setStatus({ connected: false });
      showToast('HubSpot disconnected.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to disconnect HubSpot', 'destructive');
    }
  };

  const handleSaveMappings = async () => {
    setSaving(true);
    setToast(null);
    try {
      const data = await apiFetch<{ mappings: FieldMapping[] }>('/api/mappings', {
        method: 'PUT',
        body: JSON.stringify({ mappings }),
      });
      setMappings(data.mappings);
      showToast('Field mappings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save mappings', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const updateMapping = useCallback((index: number, patch: Partial<FieldMapping>) => {
    setMappings((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
  }, []);

  const addMapping = useCallback(() => {
    setMappings((current) => [
      ...current,
      {
        wixField: 'info.name.first',
        hubspotProperty: 'firstname',
        direction: 'bidirectional',
        transform: '',
      },
    ]);
  }, []);

  const removeMapping = useCallback((index: number) => {
    setMappings((current) => current.filter((_, rowIndex) => rowIndex !== index));
  }, []);

  const tableRows = useMemo<MappingRow[]>(
    () =>
      mappings.map((mapping, index) => ({
        ...mapping,
        id: `mapping-${index}`,
        index,
      })),
    [mappings],
  );

  const columns = useMemo(
    () => [
      {
        title: 'Wix field',
        width: '24%',
        render: (row: MappingRow) => (
          <Dropdown
            size="small"
            options={DEFAULT_WIX_FIELDS}
            selectedId={row.wixField}
            placeholder="Select field"
            onSelect={(option) => updateMapping(row.index, { wixField: String(option.id) })}
          />
        ),
      },
      {
        title: 'HubSpot property',
        width: '24%',
        render: (row: MappingRow) => (
          <Dropdown
            size="small"
            options={hubspotProperties}
            selectedId={row.hubspotProperty}
            placeholder="Select property"
            onSelect={(option) =>
              updateMapping(row.index, { hubspotProperty: String(option.id) })
            }
          />
        ),
      },
      {
        title: 'Direction',
        width: '22%',
        render: (row: MappingRow) => (
          <Dropdown
            size="small"
            options={DIRECTION_OPTIONS}
            selectedId={row.direction}
            onSelect={(option) =>
              updateMapping(row.index, { direction: option.id as SyncDirection })
            }
          />
        ),
      },
      {
        title: 'Transform',
        width: '18%',
        render: (row: MappingRow) => (
          <Dropdown
            size="small"
            options={TRANSFORM_OPTIONS}
            selectedId={row.transform ?? ''}
            onSelect={(option) =>
              updateMapping(row.index, {
                transform: option.id ? String(option.id) : undefined,
              })
            }
          />
        ),
      },
      {
        title: '',
        width: '12%',
        render: (row: MappingRow) => (
          <TextButton skin="destructive" size="small" onClick={() => removeMapping(row.index)}>
            Remove
          </TextButton>
        ),
      },
    ],
    [hubspotProperties, removeMapping, updateMapping],
  );

  if (loading) {
    return (
      <Page>
        <Page.Content>
          <Box align="center" padding="SP10" verticalAlign="middle" direction="vertical" gap="SP3">
            <Loader size="medium" />
            <Text secondary>Loading FlowConnect…</Text>
          </Box>
        </Page.Content>
      </Page>
    );
  }

  if (loadError) {
    return (
      <Page>
        <Page.Header title="FlowConnect" subtitle="Sync Wix contacts and form leads with HubSpot" />
        <Page.Content>
          <Box direction="vertical" gap="SP4" padding="SP6">
            <Text weight="bold">Could not load FlowConnect</Text>
            <Text secondary>{loadError}</Text>
            <Text size="small" secondary>
              Open this app from the Wix dashboard (Apps → FlowConnect), not by visiting the{' '}
              <code>wix.run</code> URL directly. Keep <code>npm run dev</code> running for local
              development.
            </Text>
            <Button onClick={() => void loadData()}>Retry</Button>
          </Box>
        </Page.Content>
      </Page>
    );
  }

  return (
    <Page>
        <Page.Header
          title="FlowConnect"
          subtitle="Sync Wix contacts and form leads with HubSpot"
          actionsBar={
            <IconButton size="small" priority="secondary" onClick={() => void loadData()}>
              <Refresh />
            </IconButton>
          }
        />
        <Page.Content>
          <div className="flowconnect-shell">
            <div className="flowconnect-panel">
              <div className="flowconnect-panel-body">
                <div className="flowconnect-connection-row">
                  <div className="flowconnect-connection-info">
                    <div className="flowconnect-connection-heading">
                      <div className="flowconnect-connection-icon">
                        <LinkSmall />
                      </div>
                      <Text weight="bold" size="medium">
                        HubSpot
                      </Text>
                      <span
                        className={`flowconnect-pill ${
                          status.connected
                            ? 'flowconnect-pill--connected'
                            : 'flowconnect-pill--disconnected'
                        }`}
                      >
                        {status.connected ? 'Connected' : 'Not connected'}
                      </span>
                    </div>
                    {status.connected && status.portalId ? (
                      <>
                        <Text size="small" secondary>
                          Portal {status.portalId}
                          {status.connectedAt
                            ? ` · Connected ${new Date(status.connectedAt).toLocaleDateString()}`
                            : ' · Sync active'}
                        </Text>
                        {status.webhookUrl ? (
                          <Text size="tiny" secondary>
                            Inbound URL: {status.webhookUrl}
                            {status.webhooksEnabled ? ' (deliverable ✓)' : ' (polling fallback active)'}
                          </Text>
                        ) : null}
                        {status.inboundSyncMode === 'polling' && status.lastHubSpotPollAt ? (
                          <Text size="tiny" secondary>
                            Last HubSpot poll:{' '}
                            {new Date(status.lastHubSpotPollAt).toLocaleString()}
                          </Text>
                        ) : null}
                        {status.inboundSyncMode === 'polling' ? (
                          <Text size="tiny" secondary>
                            Production wix.run cannot receive HubSpot webhooks — polling runs
                            automatically while this dashboard is open. Deploy the relay in{' '}
                            <code>relay/</code> for real-time inbound sync.
                          </Text>
                        ) : status.inboundSyncMode === 'webhook_relay' && status.webhookRelayUrl ? (
                          <Text size="tiny" secondary>
                            Webhook relay: {status.webhookRelayUrl}
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <Text size="small" secondary>
                        Connect HubSpot to sync contacts and capture form leads automatically.
                      </Text>
                    )}
                  </div>

                  <Box gap="SP2" verticalAlign="middle">
                    {status.connected ? (
                      <>
                        <Box verticalAlign="middle" gap="SP1">
                          <StatusComplete size="18px" color="#006644" />
                          <Text size="small">{inboundSyncLabel}</Text>
                        </Box>
                        {status.inboundSyncMode === 'polling' ? (
                          <Button
                            priority="secondary"
                            size="small"
                            onClick={() => void handlePollHubSpot()}
                          >
                            Sync from HubSpot now
                          </Button>
                        ) : null}
                        {status.webhooksEnabled ? (
                          <Button
                            priority="secondary"
                            size="small"
                            onClick={() => void handleRegisterWebhooks()}
                          >
                            Re-register webhooks
                          </Button>
                        ) : null}
                        <Button
                          priority="secondary"
                          size="small"
                          skin="destructive"
                          onClick={() => void handleDisconnect()}
                        >
                          Disconnect
                        </Button>
                      </>
                    ) : (
                      <Button size="small" onClick={() => void handleConnect()}>
                        Connect HubSpot
                      </Button>
                    )}
                  </Box>
                </div>
              </div>
            </div>

            <div className="flowconnect-panel">
              <div className="flowconnect-toolbar">
                <div className="flowconnect-toolbar-start">
                  <Text weight="bold">Field mappings</Text>
                  {mappings.length > 0 ? (
                    <span className="flowconnect-pill flowconnect-pill--direction">
                      {mappings.length} {mappings.length === 1 ? 'mapping' : 'mappings'}
                    </span>
                  ) : null}
                </div>
                <div className="flowconnect-toolbar-actions">
                  <Button priority="secondary" size="small" onClick={addMapping}>
                    Add mapping
                  </Button>
                  <Button size="small" onClick={() => void handleSaveMappings()} disabled={saving}>
                    {saving ? 'Saving…' : 'Save mappings'}
                  </Button>
                </div>
              </div>

              {mappings.length === 0 ? (
                <Box padding="SP6">
                  <EmptyState
                    skin="section"
                    title="No field mappings yet"
                    subtitle="Add mappings to control how Wix contact and form fields sync to HubSpot."
                  >
                    <Button size="small" onClick={addMapping}>
                      Add first mapping
                    </Button>
                  </EmptyState>
                </Box>
              ) : (
                <>
                  <Table
                    data={tableRows}
                    columns={columns}
                    skin="neutral"
                    withWrapper={false}
                    rowVerticalPadding="medium"
                    showLastRowDivider={false}
                  >
                    <Table.Content />
                  </Table>
                  <div className="flowconnect-table-footer">
                    <Text size="tiny" secondary>
                      {mappings.length} {mappings.length === 1 ? 'mapping' : 'mappings'}
                    </Text>
                  </div>
                </>
              )}
            </div>

            {syncErrors.length > 0 ? (
              <div className="flowconnect-panel">
                <div className="flowconnect-toolbar">
                  <Text weight="bold">Recent sync issues</Text>
                </div>
                <Box direction="vertical" gap="SP2" padding="SP4">
                  {syncErrors.slice(0, 5).map((error) => (
                    <Box key={`${error.occurredAt}-${error.message}`} direction="vertical" gap="SP1">
                      <Text size="small" weight="bold">
                        {error.direction.replace(/_/g, ' ')}
                        {error.entityId ? ` · ${error.entityId}` : ''}
                      </Text>
                      <Text size="small" secondary>
                        {error.message}
                      </Text>
                      <Text size="tiny" secondary>
                        {new Date(error.occurredAt).toLocaleString()}
                      </Text>
                    </Box>
                  ))}
                </Box>
              </div>
            ) : null}
          </div>
        </Page.Content>

      {toast ? (
        <div className="flowconnect-notification-anchor">
          <FloatingNotification
            type={toast.type}
            text={toast.text}
            textButtonProps={{ label: 'Dismiss', onClick: () => setToast(null) }}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </Page>
  );
};

export default withProviders(DashboardPage);
