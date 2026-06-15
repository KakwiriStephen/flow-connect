import { contacts } from '@wix/crm';
import type { FieldMappingRecord } from './store';

function getPathValue(source: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (current && typeof current === 'object' && key in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, source);
}

function resolveWixContactField(contact: Record<string, unknown>, wixField: string): unknown {
  const direct = getPathValue(contact, wixField);
  if (direct != null && direct !== '') {
    return direct;
  }

  if (wixField === 'primaryInfo.phone' || wixField === 'phone') {
    const phones = getPathValue(contact, 'info.phones.items');
    if (Array.isArray(phones) && phones[0] && typeof phones[0] === 'object') {
      const phone = phones[0] as Record<string, unknown>;
      return phone.e164Phone ?? phone.phone ?? phone.formattedPhone;
    }
    return getPathValue(contact, 'primaryInfo.phone') ?? getPathValue(contact, 'primaryPhone');
  }

  if (wixField === 'primaryInfo.email' || wixField === 'email') {
    const emails = getPathValue(contact, 'info.emails.items');
    if (Array.isArray(emails) && emails[0] && typeof emails[0] === 'object') {
      return (emails[0] as Record<string, unknown>).email;
    }
    return getPathValue(contact, 'primaryInfo.email') ?? getPathValue(contact, 'primaryEmail.email');
  }

  if (wixField === 'info.name.first' || wixField === 'firstName') {
    return getPathValue(contact, 'info.name.first') ?? getPathValue(contact, 'name.first');
  }

  if (wixField === 'info.name.last' || wixField === 'lastName') {
    return getPathValue(contact, 'info.name.last') ?? getPathValue(contact, 'name.last');
  }

  return direct;
}

function applyTransform(value: unknown, transform?: string): unknown {
  if (value == null || transform == null || transform === '') {
    return value;
  }
  if (typeof value !== 'string') {
    return value;
  }
  switch (transform) {
    case 'trim':
      return value.trim();
    case 'lowercase':
      return value.trim().toLowerCase();
    default:
      return value;
  }
}

export function mapWixContactToHubSpot(
  contact: Record<string, unknown>,
  mappings: FieldMappingRecord[],
): Record<string, string> {
  const properties: Record<string, string> = {};

  for (const mapping of mappings) {
    if (mapping.direction === 'hubspot_to_wix') {
      continue;
    }
    const raw = resolveWixContactField(contact, mapping.wixField);
    const transformed = applyTransform(raw, mapping.transform);
    if (transformed != null && transformed !== '') {
      properties[mapping.hubspotProperty] = String(transformed);
    }
  }

  return properties;
}

export function mapHubSpotContactToWixInfo(
  properties: Record<string, string>,
  mappings: FieldMappingRecord[],
): contacts.ContactInfo {
  const info: contacts.ContactInfo = { name: {} };
  const extendedItems: Record<string, unknown> = {};

  for (const mapping of mappings) {
    if (mapping.direction === 'wix_to_hubspot') {
      continue;
    }
    const raw = properties[mapping.hubspotProperty];
    const transformed = applyTransform(raw, mapping.transform);
    if (transformed == null || transformed === '') {
      continue;
    }
    applyHubSpotValueToWixContact(info, extendedItems, mapping.wixField, String(transformed));
  }

  if (Object.keys(extendedItems).length > 0) {
    info.extendedFields = { items: extendedItems };
  }

  return info;
}

function applyHubSpotValueToWixContact(
  info: contacts.ContactInfo,
  extendedItems: Record<string, unknown>,
  wixField: string,
  value: string,
): void {
  switch (wixField) {
    case 'info.name.first':
    case 'firstName':
      info.name = { ...info.name, first: value };
      break;
    case 'info.name.last':
    case 'lastName':
      info.name = { ...info.name, last: value };
      break;
    case 'primaryInfo.email':
    case 'email':
      info.emails = { items: [{ email: value, tag: contacts.EmailTag.MAIN }] };
      break;
    case 'primaryInfo.phone':
    case 'phone':
      info.phones = { items: [{ phone: value, tag: contacts.PhoneTag.MAIN }] };
      break;
    case 'info.company':
    case 'company':
      info.company = value;
      break;
    case 'info.jobTitle':
    case 'jobtitle':
      info.jobTitle = value;
      break;
    default:
      extendedItems[wixField.replace(/\./g, '_')] = value;
      break;
  }
}

export function hashProperties(properties: Record<string, unknown>): string {
  return JSON.stringify(Object.keys(properties).sort().map((key) => [key, properties[key]]));
}

export function extractSubmissionFields(submissions: Record<string, unknown>): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(submissions)) {
    if (value == null) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      flat[key] = String(value);
    }
  }
  return flat;
}

export function mapFormSubmissionToHubSpot(
  submissions: Record<string, unknown>,
  mappings: FieldMappingRecord[],
): Record<string, string> {
  const flat = extractSubmissionFields(submissions);
  const properties: Record<string, string> = {};

  for (const mapping of mappings) {
    if (mapping.direction === 'hubspot_to_wix') {
      continue;
    }
    const raw =
      getPathValue(submissions, mapping.wixField) ??
      flat[mapping.wixField] ??
      flat[mapping.wixField.toLowerCase()];
    const transformed = applyTransform(raw, mapping.transform);
    if (transformed != null && transformed !== '') {
      properties[mapping.hubspotProperty] = String(transformed);
    }
  }

  if (!properties.email) {
    properties.email =
      flat.email ?? flat.Email ?? flat.emailAddress ?? flat.email_address ?? '';
  }
  if (!properties.firstname) {
    properties.firstname =
      flat.firstName ?? flat.firstname ?? flat.first_name ?? '';
  }
  if (!properties.lastname) {
    properties.lastname = flat.lastName ?? flat.lastname ?? flat.last_name ?? '';
  }
  if (!properties.phone) {
    properties.phone = flat.phone ?? flat.phoneNumber ?? flat.phone_number ?? '';
  }

  return properties;
}

export function normalizeEmail(email?: string): string | undefined {
  return email?.trim().toLowerCase();
}
