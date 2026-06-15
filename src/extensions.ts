import { app } from '@wix/astro/builders';
import myPage from './extensions/dashboard/pages/my-page/my-page.extension.ts';

import dataCollections from './extensions/backend/data-collections/data-collections.extension.ts';

import contactUpdated from './extensions/backend/events/contact-updated/contact-updated.extension.ts';

import contactCreated from './extensions/backend/events/contact-created/contact-created.extension.ts';

import formSubmissionCreated from './extensions/backend/events/form-submission-created/form-submission-created.extension.ts';

import utmCapture from './extensions/site/embedded-scripts/utm-capture/utm-capture.extension.ts';

export default app()
  .use(myPage).use(dataCollections).use(contactUpdated).use(contactCreated).use(formSubmissionCreated).use(utmCapture);
