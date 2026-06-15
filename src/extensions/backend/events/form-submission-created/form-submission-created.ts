import { submissions } from '@wix/forms';
import { pushFormSubmissionToHubSpot } from '../../../../lib/sync/engine';

function extractUtm(submissionFields: Record<string, unknown>) {
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
  const utm: Record<string, string | undefined> = {};
  for (const key of keys) {
    const value = submissionFields[key];
    if (value != null && value !== '') {
      utm[key] = String(value);
    }
  }
  return utm;
}

export default submissions.onSubmissionCreated(async (event) => {
  const entity = event.entity;
  const submissionFields = entity.submissions ?? {};
  const utm = extractUtm(submissionFields);

  try {
    await pushFormSubmissionToHubSpot({
      submissions: submissionFields,
      formId: entity.formId,
      pageUrl: submissionFields.page_url != null ? String(submissionFields.page_url) : undefined,
      referrer: submissionFields.referrer != null ? String(submissionFields.referrer) : undefined,
      utm,
    });
  } catch {
    // Error recorded in sync engine; keep form pipeline non-blocking.
  }
});
