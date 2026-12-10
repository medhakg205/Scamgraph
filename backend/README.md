# ScamGraph backend

FastAPI and SQLite serve the React workspace and the controlled Chrome extension. For isolated startup and demonstration instructions, use the [demo guide](../docs/DEMO_GUIDE.md). Set `SCAMGRAPH_DB` explicitly for automated or destructive tests. Retain existing databases.

| Method and route | Purpose |
| --- | --- |
| `GET /health` | Status and submission count |
| `POST /reports` | Accept `{category, text, url?}` and return the persisted, rescored report with HTTP 201 |
| `GET /reports` | Bare array of reports in newest-first insertion order |
| `GET /reports/{id}` | One report or a structured 404 |
| `GET /graph` | Report nodes, exact-evidence edges and suspected campaigns |
| `GET /check?url=…` | Exact-resource lookup and local URL heuristics, returning `{url, known, score, level, reasons}` |

The six categories are `internship`, `phishing`, `rental`, `payment`, `event` and `other`. The text limit is 5–5,000 characters. Report scores use low at 0–39, suspicious at 40–69 and dangerous at 70–100. API errors use `{error: {code, message}}`. CORS accepts `http://localhost:5173` and `http://127.0.0.1:5173`. The extension accesses the API through its host permission.

An optional `Idempotency-Key` replays the same report for an unchanged payload and returns 409 if reused with a changed payload. The web form reuses the key when retrying unchanged input. Separately submitted anonymous duplicates remain visible without creating additional corroboration.

Each submission and its derived scores and campaign memberships are written in one SQLite transaction. Reports with near-identical text and the same message-derived indicator set remain in storage and appear as unlinked nodes. The optional form URL does not determine whether copies qualify as distinct corroboration. The graph and scores use exact shared evidence among the remaining representatives. Campaign IDs use the lowest member report ID. When campaigns merge, the surviving ID denotes a campaign that retains that original member. Retired IDs no longer resolve. Run one worker because graph and rate-limit state are process-local.

`/check` matches canonical HTTP(S) resources, including a nonempty query when supplied. It removes userinfo and fragments and does not propagate risk across paths on a host. Role B analyses URL structure locally. The backend does not visit submitted sites. Standalone Role B similarity can use embeddings or a lexical fallback. The live submission pipeline does not use wording to form campaigns or corroborate risk.

| Setting | Default |
| --- | --- |
| `SCAMGRAPH_DB` | `backend/data/scamgraph.db` |
| `SCAMGRAPH_SEED` | `1` to seed an empty database |
| `SCAMGRAPH_COUNTRY_CODE` | `91` |
| `SCAMGRAPH_RATE_LIMIT` | `10` submissions per window |
| `SCAMGRAPH_RATE_WINDOW` | `60` seconds |

Start Uvicorn with `--no-access-log` to avoid logging raw client IPs and query strings. The limiter holds salted client keys in memory. SQLite stores submitted report text and evidence, so only send fictional or deliberately shareable information during the demo.
