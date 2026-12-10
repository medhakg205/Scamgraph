# ScamGraph Chrome extension

The Manifest V3 extension checks the controlled HTTPS origin `https://controlled.fake-demo.example` and the fictional loopback fixture at `http://127.0.0.1:4174`. Start the fixture and load the extension using the [demo guide](../docs/DEMO_GUIDE.md).

The service worker sends only the website origin and path to `/check`. Credentials, query parameters and fragments are stripped. The result is stored in Chrome session storage for the active tab and cleared on navigation or tab removal. Chrome grants a host match for loopback. The code restricts fixture checks to port 4174.

The toolbar popup shows the assessed website, risk score, classification, prior-report status and any reasons returned by the service. Only suspicious and dangerous assessments show warning actions. **Leave website** takes the tab to a new-tab page. **Continue on this website** dismisses the warning for the current assessment without navigating. Low, unavailable and out-of-scope states remain explicit.

The controlled HTTPS site uses `apiBaseUrl` in [config.js](config.js), defaulting to `http://localhost:8000`. The expected response is `{url, known, score, level, reasons}`. The loopback site uses its own explicitly labelled fixture by default. In an isolated copy of the extension, set `loopbackMode: 'live'` to use FastAPI for the same controlled origin. The [demo guide](../docs/DEMO_GUIDE.md) gives the verified loopback configuration. The report link uses `frontendBaseUrl`, defaulting to `http://localhost:5173`. Update the scoped host permissions if the configured API host changes.
