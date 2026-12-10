# ScamGraph frontend

The React/Vite frontend defaults to the isolated in-memory mock provider. It does not silently switch to mock data when the live API is unavailable.

## Windows setup

From the repository root in PowerShell:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

The Vite server prints its local URL when ready.

## API configuration

The shared backend origin is `http://localhost:8000`. The checked-in `.env.example` uses this origin and enables mock mode:

```text
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
```

To try the live API, create `.env.local` only if it does not already exist, then set `VITE_USE_MOCK_API=false`. Keep local credentials and configuration out of Git. Live API errors, timeouts, and malformed responses remain errors; they never trigger mock fallback.

The safe PowerShell copy command is:

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

The frontend uses `POST /reports`, `GET /reports`, `GET /reports/{id}`, `GET /graph`, and `GET /check?url=...`. URL checks remove credentials, query strings, and fragments before sending the target.

## Synchronized contracts

Report categories accepted by the API are `internship`, `phishing`, `rental`, `payment`, `event`, and `other`. The UI and mock provider preserve these values as-is.

Member C's current fixture has eight distinct values: `internship`, `job_offer`, `scholarship`, `rental_advertisement`, `marketplace_scam`, `fraudulent_payment_request`, `event_registration`, and `phishing_message`. Only `internship` matches the API category list exactly. The frontend rejects unsupported report categories instead of silently mapping them. The team must agree whether to normalize, rename, or extend the API categories before loading the full dataset.

Campaigns use `{ id, label, report_ids, report_count }`. Campaign pages display membership from `report_ids` and do not infer missing members from report text or graph connectivity.

`GET /graph` returns `{ nodes, edges, campaigns }`. Nodes include `id`, `type`, `label`, and `risk`; edges include `source`, `target`, and `reason`. The adapter accepts report-to-report edges, nodes without indicator nodes, isolated report nodes, and the graph branch's pending-risk object (`score: 0`, `level: "unknown"`, and `reasons`). Layout and rendering remain presentation-only; the frontend does not implement correlation or campaign clustering.

Member C's current NetworkX fixture produces 26 report nodes and 30 report-to-report edges, with five isolated reports. Its campaign list is empty while clustering is pending.

Website checks return `{ url, known, score, level, reasons }`. `known: true` means previously reported; `known: false` means a previously unseen URL received a structural assessment, not that it is safe. Unsupported scope and API unavailability are distinct from an assessment.

Structured API errors use `{ "error": { "code": "...", "message": "..." } }`. The client preserves status, code, and a bounded plain-text message, including 404 `not_found` and 422 validation failures.

## Validation

```powershell
npm run typecheck
npm run lint
npm run test:contracts
npm run build
npm audit
npm run check:extension
```
