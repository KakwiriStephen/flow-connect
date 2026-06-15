# FlowConnect — Reviewer Guide

Wix app that connects HubSpot to a Wix site: contacts sync both ways, and form submissions land in HubSpot with campaign attribution.

**Repository:** https://github.com/KakwiriStephen/flow-connect  
**App owner (Wix):** kakwiristephen@gmail.com — request a site collaborator invite to use the demo site below.

---

## Install

**[Install FlowConnect on your Wix site](https://www.wix.com/app-installer?appId=ffe87949-830a-4130-a586-a42a8284ecf1&versionOverrideId=e2bb852a-b761-4823-900b-860379ab4753&postInstallationUrl=https%3A%2F%2Fdev.wix.com%2Fwix-cli-redirect-service%2Fredirect%3Fplatform%3Ddashboard%26versionOverrideId%3De2bb852a-b761-4823-900b-860379ab4753)**

1. Open the link while logged into Wix.
2. Pick a site → **Add to Site**.
3. Wix Dashboard → **Apps** → **FlowConnect**.

**Demo site (collaborator access required):**

- [FlowConnect dashboard](https://dev.wix.com/wix-cli-redirect-service/redirect?platform=dashboard&versionOverrideId=87122ba7-18e2-4bf4-b797-7331a79d5d06&tenantId=e50008c7-2f2e-476f-b605-af21681d401e&appId=ffe87949-830a-4130-a586-a42a8284ecf1)
- [Live site](https://dev.wix.com/wix-cli-redirect-service/redirect?platform=site&versionOverrideId=87122ba7-18e2-4bf4-b797-7331a79d5d06&tenantId=e50008c7-2f2e-476f-b605-af21681d401e&appId=ffe87949-830a-4130-a586-a42a8284ecf1)

---

## Connect HubSpot

1. FlowConnect dashboard → **Connect HubSpot**.
2. Sign in to HubSpot in the popup → **Authorize**.
3. Dashboard shows connected status and portal ID.

Use **Disconnect** to remove the connection. No API keys are entered manually.

---

## Tests

### 1 — Wix → HubSpot

1. Wix **Contacts** → create or edit a contact (name or email).
2. Wait 10 seconds.
3. HubSpot **Contacts** → search by email.

Match: same name, email, phone on mapped fields.

### 2 — HubSpot → Wix

1. HubSpot → edit a contact’s last name → save.
2. FlowConnect dashboard → **Sync from HubSpot now**.
3. Wix **Contacts** → find by email.

Match: Wix shows the HubSpot change. One edit should not bounce back and forth.

### 3 — Form submission

1. Open the live site.
2. Optional UTM test — append to the page URL: `?utm_source=test&utm_medium=email&utm_campaign=review`
3. Submit a form with an email field.
4. HubSpot **Contacts** → search that email.

Match: contact exists. HubSpot may show Wix attribution fields (`wix_utm_source`, `wix_page_url`, etc.).

### 4 — Field mappings

1. FlowConnect → **Field mappings**.
2. Change a row → **Save mappings**.

Match: saves without error; next sync uses the new mapping.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| HubSpot won’t connect | Complete the authorize step in the popup |
| HubSpot → Wix not updating | Click **Sync from HubSpot now**; keep dashboard open up to 3 min |
| Form not in HubSpot | Connect HubSpot first; form must include an email field |
| Can’t open demo site | Email kakwiristephen@gmail.com for collaborator invite |

Sync errors appear under **Recent sync issues** in the dashboard.

---

## Technical reference

| Doc | Purpose |
|-----|---------|
| [API_PLAN.md](./API_PLAN.md) | APIs used per feature |
| [README.md](./README.md) | Developer setup |
| [ACCEPTANCE_TESTS.md](./ACCEPTANCE_TESTS.md) | Test checklist |
