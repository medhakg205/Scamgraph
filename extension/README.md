# ScamGraph Chrome extension

This Manifest V3 demonstration checks only the controlled URL `https://controlled.fake-demo.example/`. It does not intercept navigation, redirect users, or assess other websites. A low result is risk context, not a guarantee of safety; failed and unassessed checks are shown explicitly.

## Configure the services

Edit [`config.js`](./config.js) to set:

- `apiBaseUrl`: the backend origin, default `http://localhost:8000`.
- `frontendBaseUrl`: the frontend origin used by the report link, default `http://localhost:5173`.

The backend base URL is also the default in `frontend/.env.example`. The frontend starts in mock mode; set `VITE_USE_MOCK_API=false` in a local `.env.local` only when the live API is available. Live failures do not switch to mock results.

The `/check` response is `{ url, known, score, level, reasons }`. `known: true` is a previously reported website; `known: false` is a previously unseen website with a structural assessment, not a safe result. The popup distinguishes these assessments, unsupported scope, and API unavailability. Only `suspicious` and `dangerous` assessments receive warning badges; low results remain risk context and are not described as safe.

Do not change `controlledDemoHost` without also updating the fixed allowlist in the workspace preview and the exact host permission in `manifest.json`. The manifest already grants only `http://localhost:8000/*` for the local API and the exact controlled demo host; no broad browsing permission is used. If you change the API host, update its exact manifest origin too. In production, use HTTPS. The service worker strips credentials, query strings, and fragments before sending `/check`, and only stores the sanitized origin and path in session state.

## Install in Chrome

1. Start the frontend with `cd frontend` and `npm run dev`.
2. Start the backend at the configured API origin.
3. In Chrome, open `chrome://extensions` and enable **Developer mode**.
4. Choose **Load unpacked** and select `C:\Projects\Internal-hack\extension`.
5. Open only the approved controlled demo site: `https://controlled.fake-demo.example/`.
6. Open the ScamGraph toolbar icon to view the result. If the demo site or backend is unavailable, the extension reports that it could not assess the site.

On any site outside the allowlist, the popup says **Not assessed** with an unsupported-scope explanation and the extension does not send its URL to the API. There is no separate interstitial warning page; warnings are shown in the toolbar badge and popup. A backend or malformed-response failure is shown as **Check unavailable**, never as a mock or low-risk result.

The extension uses `activeTab` for the user-opened popup and `storage` for per-tab session results. Its only persistent host permissions are the exact controlled demo host and configured local API origin.
