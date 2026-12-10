# ScamGraph demonstration guide

## Live API and frontend

Use two PowerShell terminals from the checkout. The API command creates a new temporary database and leaves existing databases intact. Set `SCAMGRAPH_SEED=0` for a blank database or `1` for ten fictional reports.

```powershell
python -m venv backend/.venv
$python = (Resolve-Path backend/.venv/Scripts/python.exe).Path
& $python -m pip install -r backend/requirements.txt -r role_b_detection/requirements.txt -r role_c_graph/requirements.txt
& $python -m pip check
$env:SCAMGRAPH_DB = Join-Path ([IO.Path]::GetTempPath()) ("scamgraph-demo-" + [guid]::NewGuid() + ".db")
$env:SCAMGRAPH_SEED = '1'
Set-Location backend
& $python -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

In the second terminal:

```powershell
Set-Location frontend
npm ci
$env:VITE_USE_MOCK_API = 'false'
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000'
npm run dev -- --host 127.0.0.1 --strictPort
```

Open [the workspace](http://127.0.0.1:5173/workspace). If the frontend shows an API error, check `http://127.0.0.1:8000/health` and confirm Vite is on port 5173. Retain the same `SCAMGRAPH_DB` variable to verify persistence across restarts. Run one API worker for a coherent in-memory graph and rate limiter. To switch to mock mode, stop Vite, set `VITE_USE_MOCK_API=true` in the terminal, and restart Vite. Mock changes stay in browser memory. Live failures are shown explicitly.

## Demonstration flow

For an exact scored walkthrough, start with a fresh database and `SCAMGRAPH_SEED=0`:

1. Submit the first three entries in [the approved fictional scenarios](../backend/tests/manual_scenarios.json), using each entry's category, message and optional URL. The initial scores are **42**, **43**, and **69**. Reopen the first analysis to see **67** after genuine shared-payment evidence.
2. Submit the fourth entry, the library reminder. It scores **0** and remains unlinked. To show duplicate handling, submit the seventh entry, then confirm the original is still **67** and the duplicate is unlinked.
3. Open **Network**, select a shared-payment edge, zoom or pan, and choose **Fit to view**. The campaign contains the first three reports. Open a campaign member from **Campaigns** and find the same report in **All reports**.
4. For a genuine Chrome warning, submit an internship report with the message `Pay the onboarding fee within 15 minutes to confirm your job.` and URL `http://127.0.0.1:4174/suspicious`. With the live extension configuration below, the known path shows **53/100 suspicious**. The separate `/low` resource is unseen and showed **37/100 low**. Use a clean QA database for these expected results.

Risk is heuristic. A single urgent confirmation fee or credential request paired with coercion can warrant a suspicious warning. The score panel gives band-specific advice and explains the contribution categories. Reload an earlier analysis after related reports arrive to see the recalculated result. The same in-form retry uses one submission key, so retrying after a lost response returns the previously committed report. Campaign size and wording similarity do not add credibility to a live score. A shared indicator can link reports, but anonymous reporter independence remains unknown. A submission or controlled website can assess as low risk even where a demo fixture deliberately displays a warning.

## Chrome

Start the isolated fictional website from the repository root:

```powershell
node demo_extension/server.mjs
```

**Fixture demonstration.** In Chrome, open `chrome://extensions`, enable Developer mode, and load the checkout's `extension` directory unpacked. Open `http://127.0.0.1:4174/` and select the suspicious, dangerous, low, or unavailable fixture. Click ScamGraph's toolbar icon. Expand **View fixture reasons**, then try **Continue on this website** or **Leave website**. Open a different origin for **Not assessed**. The fixture uses assigned scores.

**Live demonstration.** Copy the `extension` directory to a temporary folder, set `loopbackMode: 'live'`, `apiBaseUrl: 'http://127.0.0.1:8000'` and `frontendBaseUrl: 'http://127.0.0.1:5173'` in the copy's `config.js`, and load that copy in an isolated profile. Keep the site server running. The service worker sends checks to FastAPI at port 8000. Visit the exact path you submitted. The popup indicates whether that resource is known and displays the API's actual assessment. Credentials, query strings, and fragments are omitted from requests. Query-specific resources can appear unseen when those parameters are removed. Use fictional content only.

## Verification and limitations

Run the validator and Python tests from the repository root using the same virtual environment. Run frontend typecheck, lint, build, contract tests, extension checks, and npm audit from `frontend`. The independent dataset has 26 reports and is used for graph checks. The API uses a separate ten-report seed. See the [QA report](QA_REPORT.md) for results, model availability, and the remaining test gaps.

For the verified before/after scores, use the Prompt 016 section of the [QA report](QA_REPORT.md). If port 8000 is occupied, start your isolated API on an unused port and set that port in `VITE_API_BASE_URL` and the isolated extension copy’s `apiBaseUrl`. The QA replay used port 8026.

The Prompt 017 section of the [QA report](QA_REPORT.md) records the process restart, exact scoring formula, and final release checks.
