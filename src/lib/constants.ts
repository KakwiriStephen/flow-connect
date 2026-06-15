export const APP_NAMESPACE = '@ngottakakwiri/flow-connect';

export const COLLECTIONS = {
  fieldMappings: `${APP_NAMESPACE}/field-mappings`,
  contactSyncMap: `${APP_NAMESPACE}/contact-sync-map`,
  syncLedger: `${APP_NAMESPACE}/sync-ledger`,
  syncErrors: `${APP_NAMESPACE}/sync-errors`,
  hubspotConnection: `${APP_NAMESPACE}/hubspot-connection`,
} as const;

export const SYNC_SOURCE = {
  WIX: 'wix',
  HUBSPOT: 'hubspot',
} as const;

export const SYNC_ORIGIN = {
  USER: 'user',
  SYNC: 'sync',
} as const;

export type SyncDirection =
  | 'wix_to_hubspot'
  | 'hubspot_to_wix'
  | 'bidirectional';

/**
 * Required scopes — must match HubSpot app Auth settings exactly (order irrelevant).
 * FlowConnect app (5bd38fa7-…): oauth + contacts read/write + schemas read only.
 * Do NOT request crm.schemas.contacts.write unless it is Required in HubSpot Auth.
 */
export const HUBSPOT_OAUTH_REQUIRED_SCOPES = [
  'oauth',
  'crm.objects.contacts.read',
  'crm.objects.contacts.write',
  'crm.schemas.contacts.read',
] as const;

export const HUBSPOT_OAUTH = {
  authorizeUrl: 'https://app.hubspot.com/oauth/authorize',
  tokenUrl: 'https://api.hubapi.com/oauth/v1/token',
  scopes: HUBSPOT_OAUTH_REQUIRED_SCOPES.join(' '),
} as const;

export const HUBSPOT_ATTRIBUTION_PROPERTIES = {
  utmSource: 'wix_utm_source',
  utmMedium: 'wix_utm_medium',
  utmCampaign: 'wix_utm_campaign',
  utmTerm: 'wix_utm_term',
  utmContent: 'wix_utm_content',
  pageUrl: 'wix_page_url',
  referrer: 'wix_referrer',
  submittedAt: 'wix_submitted_at',
  formId: 'wix_form_id',
} as const;

export const HUBSPOT_SYNC_PROPERTIES = {
  wixContactId: 'wix_contact_id',
  syncId: 'wix_sync_id',
  syncOrigin: 'wix_sync_origin',
} as const;

export const DEFAULT_FIELD_MAPPINGS = [
  { wixField: 'info.name.first', hubspotProperty: 'firstname', direction: 'bidirectional' as SyncDirection },
  { wixField: 'info.name.last', hubspotProperty: 'lastname', direction: 'bidirectional' as SyncDirection },
  { wixField: 'primaryInfo.email', hubspotProperty: 'email', direction: 'bidirectional' as SyncDirection },
  { wixField: 'primaryInfo.phone', hubspotProperty: 'phone', direction: 'bidirectional' as SyncDirection },
];

export const WIX_FIELD_OPTIONS = [
  { id: 'info.name.first', value: 'First name (info.name.first)' },
  { id: 'info.name.last', value: 'Last name (info.name.last)' },
  { id: 'primaryInfo.email', value: 'Email (primaryInfo.email)' },
  { id: 'primaryInfo.phone', value: 'Phone (primaryInfo.phone)' },
  { id: 'firstName', value: 'Form: firstName' },
  { id: 'lastName', value: 'Form: lastName' },
  { id: 'email', value: 'Form: email' },
  { id: 'phone', value: 'Form: phone' },
];

export const HUBSPOT_CONTACT_PROPERTY_OPTIONS = [
  { id: 'firstname', value: 'firstname' },
  { id: 'lastname', value: 'lastname' },
  { id: 'email', value: 'email' },
  { id: 'phone', value: 'phone' },
  { id: 'company', value: 'company' },
  { id: 'jobtitle', value: 'jobtitle' },
];

export const TRANSFORM_OPTIONS = [
  { id: '', value: 'None' },
  { id: 'trim', value: 'Trim' },
  { id: 'lowercase', value: 'Lowercase' },
];

export const DEDUPE_WINDOW_MS = 60_000;

/** Minimum gap between HubSpot inbound polls (webhook relay fallback). */
export const HUBSPOT_POLL_MIN_INTERVAL_MS = 60_000;

/** Dashboard background poll while the app is open (no webhook relay). */
export const HUBSPOT_DASHBOARD_POLL_INTERVAL_MS = 180_000;
