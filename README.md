# ScamGraph

ScamGraph is an anonymous scam-reporting and investigation frontend. The repository is intentionally split so team members can develop independently.

## Frontend

From a Windows PowerShell terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

The frontend runs in mock mode by default. It does not make production detection claims and uses only fictional demo reports.

Set `VITE_API_BASE_URL` to the backend origin and `VITE_USE_MOCK_API=false` when live endpoints are available. The frontend currently defines a replaceable provider in `src/services.ts`.

Commands:

```powershell
npm run dev
npm run typecheck
npm run lint
npm run check:extension
npm audit
npm run build
npm run preview
```

`npm run typecheck` runs TypeScript independently from `npm run lint`, which uses ESLint and TypeScript ESLint. The TypeScript version is kept within the supported range of TypeScript ESLint.

The Vite toolchain uses the official `@rollup/wasm-node` package through the `rollup` npm alias. This avoids loading the native Rollup binary blocked by the current Windows Application Control policy, without changing that policy or weakening system security. Vite development and production builds use this Rollup-compatible WASM implementation.

The frontend selects mock mode by default. To use the backend, set `VITE_API_BASE_URL` and `VITE_USE_MOCK_API=false`; the API adapter is separate from the mock provider and uses `POST /reports`, `GET /reports`, `GET /reports/{id}`, `GET /graph`, and `GET /check?url=...`. Live failures are surfaced and never replaced with mock results.

The frontend currently expects `POST /reports` to return a complete report object, `GET /reports` to return an array of report objects, `GET /reports/{id}` to return a report object (or `404` when absent), `GET /graph` to return `{ nodes, edges, campaigns }`, and `GET /check?url=...` to return `{ level, score, reasons }`. Confirm these response shapes, the submission request body (`{ category, text, url? }`), and browser CORS policy with the backend team before connecting a live service.

## Chrome extension

The Manifest V3 source is in `extension/`.

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked**.
4. Select the `extension/` directory.

The extension checks only the controlled demo hostname using the API origin configured in `extension/config.js`. Its manifest host permissions must be updated if that API origin changes. It does not assess other sites or redirect to a warning page; the toolbar popup clearly reports unassessed and unavailable states.

Controlled demo URL:

```text
https://controlled.fake-demo.example
```

## Design references

The approved visual source of truth is `design-reference/ScamGraph-Full-Silk-Landing.html`. The public landing page integrates PatternWaves from React Bits, with a static fallback for browsers without WebGL2. PatternWaves and the related shader code are subject to the MIT + Commons Clause License Condition v1.0; see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for attribution and full terms. Standalone copies of the upstream component are intentionally not committed.

## Backend boundary

The repository does not modify backend database logic, detection algorithms, risk scoring or campaign clustering. Production graph integration belongs to Member C and is represented by a replaceable mock graph adapter.
