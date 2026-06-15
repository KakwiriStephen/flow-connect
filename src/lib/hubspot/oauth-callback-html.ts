export function hubSpotOAuthCallbackHtml(options: {
  code?: string | null;
  error?: string | null;
  connected?: boolean;
  message?: string;
}): string {
  const { code, error, connected, message } = options;
  const codeJson = JSON.stringify(code ?? null);
  const errorJson = JSON.stringify(error ?? null);

  let bodyMessage = message ?? 'Completing HubSpot connection…';
  if (error) {
    bodyMessage = 'HubSpot authorization failed. Close this tab and try again in the dashboard.';
  } else if (connected) {
    bodyMessage = 'HubSpot connected successfully. You can close this tab.';
  } else if (code) {
    bodyMessage = 'HubSpot authorized. Close this tab and return to the FlowConnect dashboard.';
  } else if (!message) {
    bodyMessage = 'Missing authorization code. Close this tab and try again.';
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>FlowConnect — HubSpot</title>
</head>
<body>
  <p id="message">${bodyMessage}</p>
  <script>
    const params = new URLSearchParams(window.location.search);
    const code = ${codeJson} ?? params.get('code');
    const error = ${errorJson} ?? params.get('error');
    const message = document.getElementById('message');

    if (window.opener && code && !${connected ? 'true' : 'false'}) {
      window.opener.postMessage(
        { type: 'flowconnect-hubspot-oauth', code: code, error: error },
        '*',
      );
    }

    if (error) {
      message.textContent = 'HubSpot authorization failed. Close this tab and try again in the dashboard.';
    } else if (${connected ? 'true' : 'false'}) {
      setTimeout(function () { window.close(); }, 2000);
    } else if (code) {
      setTimeout(function () { window.close(); }, 2000);
    }
  </script>
</body>
</html>`;
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
