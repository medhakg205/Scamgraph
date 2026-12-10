# ScamGraph demo guide

Run these commands from the integration worktree in PowerShell.

## Frontend

```powershell
Set-Location frontend
npm ci
$env:VITE_USE_MOCK_API = 'true'
npm run dev -- --strictPort
```

Open the Vite URL, normally `http://localhost:5173`. Open the workspace, review the dashboard counts, choose **New report**, then **Use demo message** and **Submit report**. Explain the score out of 100 using the listed reasons, then show the extracted indicator fields. Open **Network**, select an edge to read its connection reason, and try the payment and campaign filters. In **Campaigns**, open the illustrative campaign and one member report. The archive supports text and ID search and category and risk filters. Mock submissions are in memory and do not recalculate the sample graph or campaign.

For live mode, stop Vite and start it again from `frontend` with these process-local settings. Existing environment files can stay as they are.

```powershell
$env:VITE_USE_MOCK_API = 'false'
$env:VITE_API_BASE_URL = 'http://localhost:8000'
npm run dev -- --strictPort
```

Live mode reports API failures explicitly. An empty campaign list displays **No campaigns available**. Start Role A’s service separately when it is available and use its documented startup commands.

## Controlled Chrome demo

From the repository root in another terminal:

```powershell
node demo_extension/server.mjs
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select this checkout’s `extension` directory. Pin ScamGraph from the extensions menu. If it was already loaded, click **Reload** on its card. Open `http://127.0.0.1:4174/` and choose a scenario, then click the ScamGraph toolbar icon.

- **Suspicious** shows an unseen structural assessment, a warning and a `?` badge. Expand **View fixture reasons**, then choose **Continue on this website**. Reopening the popup retains the assessment and hides the warning actions for that assessment.
- **Dangerous** shows a previously reported fixture, a warning and a `!` badge. Choose **Leave website** to open a new-tab page in place of the test website.
- **Low** shows a low-risk assessment without warning controls. **Unavailable** shows **Check unavailable**. Open `about:blank` for **Not assessed**.
- To demonstrate sanitisation, open `http://127.0.0.1:4174/suspicious?token=fictional#test`. The fixture accepts the exact origin and path, so the result verifies that the query and fragment were stripped. Use fictional parameters only.

The local server binds to loopback and publishes clearly labelled fictional responses. It has no forms, payment links or production storage. The toolbar popup is the warning surface. Navigation never redirects to a warning page. The loopback origin is checked in code at port 4174. Chrome host permissions cover the loopback host because its match patterns do not scope to a specific port.

## Python modules

From the repository root, reuse the ignored virtual environment or create it if absent.

```powershell
if (-not (Test-Path role_c_graph/.venv/Scripts/python.exe)) { python -m venv role_c_graph/.venv }
$python = '.\role_c_graph\.venv\Scripts\python.exe'
& $python -m pip install -r role_b_detection/requirements.txt -r role_c_graph/requirements.txt
& $python demo_data/validate_dataset.py
& $python -m unittest discover -s role_b_detection -v
& $python -m unittest discover -s role_c_graph -v
& $python -c 'import json; import networkx as nx; from pathlib import Path; from role_c_graph.correlation import build_graph; from role_b_detection import analyze_url, detect_behaviour, score_report; reports=json.loads(Path("demo_data/reports.json").read_text(encoding="utf-8")); rows=[dict(r, risk=score_report(analyze_url(next(iter(r["indicators"]["urls"]), "")), [], None, detect_behaviour(r["text"]))) for r in reports]; graph=build_graph(rows, []); topology=nx.Graph(); topology.add_nodes_from(n["id"] for n in graph["nodes"]); topology.add_edges_from((e["source"], e["target"]) for e in graph["edges"]); print("Nodes, edges, isolated, campaigns:", len(graph["nodes"]), len(graph["edges"]), len(list(nx.isolates(topology))), len(graph["campaigns"])); print("Example assessed risk:", rows[0]["risk"])'
```

This short Python demo runs actual URL and behaviour scoring on fictional reports, then builds the exact-match graph. The separate combined pipeline verification also fed shared graph evidence back into scoring and produced 26 scored reports, 30 explained edges, five isolated reports and zero emitted campaigns. Role B’s 23 and Role C’s 11 tests passed. Windows Application Control blocked a model dependency on the demo host. The lexical fallback ran, and real embeddings remain unverified on this host.

## Verified checks

Chrome for Testing loaded the unpacked Manifest V3 extension and opened its action popup. The fixture checks passed for suspicious, dangerous, low, unavailable and unsupported states, including the Leave and Continue actions, reason disclosure, and URL sanitisation. The browser also passed the landing page and every workspace route in mock mode. A live-mode browser test used actual Python graph output as a fixture and verified 26 report nodes, 30 edges, an empty campaigns state and an explicit API error state. Frontend typecheck, lint, production build, seven API contract tests and extension syntax checks passed. npm audit reported zero vulnerabilities.

## Demo fallback and handoff

Show the **mock frontend** for submission, campaign navigation and report details. Show the **local extension fixture** for the warning experience. Run the **actual Python modules** separately for detection and graph output. The fetched branches have no runnable Role A API. The graph code in this demo checkpoint returns no campaigns. Role C published campaign clustering separately at `cc9ef4c`, and the fixture category mapping remains pending.
