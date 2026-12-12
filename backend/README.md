# ScamGraph backend (Role A)

FastAPI + SQLite. Receives anonymous reports, extracts evidence, links reports into
campaigns, scores risk, and serves the dashboard and browser extension.

It runs end to end today. The three files in `app/integrations/` are working
**baseline versions** that Role B and Role C replace with their real code.

## Folder structure

```
backend/
├── main.py                      App entry point, CORS, startup
├── requirements.txt
├── pytest.ini
├── data/
│   └── demo_reports.json        Demo reports loaded when the database is empty
├── app/
│   ├── config.py                Settings (env vars), categories, shared-service list
│   ├── models.py                Request/response shapes (the agreed JSON formats)
│   ├── errors.py                One error format for every failure
│   ├── database.py              SQLite storage (no IPs or user IDs stored)
│   ├── extraction.py            URLs, phones, emails, payment IDs + normalisation
│   ├── pipeline.py              Glue: extract -> analyse -> link -> graph -> score
│   ├── ratelimit.py             In-memory rate limit for anonymous submissions
│   ├── utils.py                 Risk levels, timestamps
│   ├── routes/
│   │   ├── reports.py           POST /reports, GET /reports, GET /reports/{id}
│   │   ├── graph.py             GET /graph
│   │   └── check.py             GET /check?url=...
│   └── integrations/
│       ├── url_analysis.py      ROLE B   analyze_url()
│       ├── similarity.py        ROLE B   find_similar()
│       ├── scoring.py           ROLE B   score_report()
│       └── graph_builder.py     ROLE C   build_graph()
└── tests/                       pytest suite (19 tests)
```

## Run it

Needs Python 3.10 or newer.

```bash
cd backend
python -m venv .venv

# macOS / Linux
source .venv/bin/activate
# Windows (PowerShell)
.venv\Scripts\Activate.ps1

pip install -r requirements.txt
uvicorn main:app --reload --port 8000 --no-access-log
```

- API: http://localhost:8000
- Interactive docs (try every endpoint in the browser): http://localhost:8000/docs
- Health check: http://localhost:8000/health

`--no-access-log` matters: it stops the server printing client IP addresses, which keeps
reporting anonymous.

On first start the database (`data/scamgraph.db`) is created and filled with the demo
reports. To reset: stop the server, delete `data/scamgraph.db`, start again.

Run the tests: `pytest`

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/reports` | Submit `{category, text, url?}`. Returns the full analysed report (201). |
| GET | `/reports` | Array of all reports. |
| GET | `/reports/{id}` | One report, or 404. |
| GET | `/graph` | `{nodes, edges, campaigns}` |
| GET | `/check?url=...` | `{url, known, score, level, reasons}` for the extension. |
| GET | `/health` | `{status, reports}` |

**Categories:** `internship`, `phishing`, `rental`, `payment`, `event`, `other`

**Risk levels:** 0-39 `low`, 40-69 `suspicious`, 70-100 `dangerous`

**Errors** always look like this, with a matching HTTP status (404, 422, 429, 500):
```json
{"error": {"code": "not_found", "message": "Report r99 not found"}}
```

**Unknown URLs** on `/check` still return 200 with `"known": false` and a score from the
live URL analysis. The extension should warn only when `level` is `suspicious` or `dangerous`.

**CORS** is open (`*`) for the hackathon. The extension manifest must list
`http://localhost:8000/*` under `host_permissions`.

### Try it

```bash
curl -X POST http://localhost:8000/reports \
  -H "Content-Type: application/json" \
  -d '{"category":"internship","text":"Asked to pay Rs 1500 fee. Call +91 90000 11111","url":"http://apply-internship-portal.example/x"}'

curl http://localhost:8000/graph
curl "http://localhost:8000/check?url=http://secure-bank-kyc-verify.example/login"
```

## What happens on every new report

1. `extraction.py` pulls out URLs, phones, emails and payment IDs and normalises them
   (so `+91 90000 11111` and `090000-11111` become the same phone number).
2. `analyze_url()` (B) scores each URL.
3. The report is saved.
4. `find_similar()` (B) finds reports with similar wording.
5. `build_graph()` (C) links reports with exact identifiers and groups those
   edges into suspected campaigns. Valid wording matches add evidence to
   existing exact edges.
6. `score_report()` (B) re-scores **every** report, because a new report changes the
   evidence for older ones.

## Plugging in your code (Roles B and C)

Edit only your own files and keep the function signatures. The docstring at the top of
each file states the exact input and output.

| File | Owner | Signature |
| --- | --- | --- |
| `integrations/url_analysis.py` | B | `analyze_url(url) -> {"score": 0-100, "reasons": [...]}` |
| `integrations/similarity.py` | B | `find_similar(report, others) -> [{"report_id", "similarity"}]` |
| `integrations/scoring.py` | B | `score_report(url_result, similar_links, campaign) -> {"score", "level", "reasons"}` |
| `integrations/graph_builder.py` | C | `build_graph(reports, similar_links) -> {"nodes", "edges", "campaigns"}` |

Notes:
- `find_similar` and `score_report` run for every report on every submission. Cache any
  embeddings so this stays fast.
- C: to use your own demo reports, replace `data/demo_reports.json`
  (`[{"category", "text", "url"?, "created_at"?}]`), delete the `.db` file and restart.
- Shared domains (bit.ly, forms.gle, ...) are listed in `config.SHARED_SERVICES`. Add more there.

## Settings (environment variables, all optional)

| Variable | Default | Meaning |
| --- | --- | --- |
| `SCAMGRAPH_DB` | `data/scamgraph.db` | Database file |
| `SCAMGRAPH_SEED` | `1` | Load demo reports when the database is empty |
| `SCAMGRAPH_COUNTRY_CODE` | `91` | Added to phone numbers that have no country code |
| `SCAMGRAPH_RATE_LIMIT` | `10` | Reports per client per window |
| `SCAMGRAPH_RATE_WINDOW` | `60` | Window in seconds |
| `SCAMGRAPH_SIMILARITY` | `0.78` | Minimum score for Role B matching and supporting wording annotations on existing exact edges |

The API graph wrapper retains category labels, report campaign IDs, and
edge weights. Weight counts distinct displayed evidence clauses, including
a wording annotation when present. The scoring pipeline still receives
per-report similarity separately from exact edge evidence. Campaign IDs
are sequential and may change when exact links change the components.

## Troubleshooting

- **`ModuleNotFoundError: app`**: run commands from inside the `backend` folder.
- **Port already in use**: use `--port 8001` and tell the team.
- **Frontend gets CORS errors**: confirm the server is running and the URL is `http://localhost:8000`.
- **429 Too many reports** while testing: set `SCAMGRAPH_RATE_LIMIT=1000` before starting.
- **Changed `demo_reports.json` but nothing changed**: the file is only read when the database is empty.
