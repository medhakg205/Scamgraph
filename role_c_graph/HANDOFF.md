# Role C graph and campaigns handoff

## Review scope

The backend correction at `4677445` is a separate commit based on `aa7b537`.
The local Network Explorer keeps the team's React routes, styles, navigation,
report pages, and campaign pages. The graph is lazy-loaded as its own route chunk. The standalone explorer remains in the
original `role-c-graph` checkout. The local integration branch uses the
frontend's existing Cytoscape.js dependency.

## Graph and frontend responsibilities

- `role_c_graph/correlation.py` builds an undirected NetworkX graph. An inverted
  index maps each exact indicator type and value to a set of report IDs.
  Pairing the members of each set adds one undirected edge per pair and
  accumulates evidence clauses. Full resource URLs qualify, including an
  HTTP(S) URL with a path or query. A shared service hostname alone supplies
  no edge. A report that shares no exact indicator stays isolated.
- Connected components with at least two reports are suspected campaigns.
  Natural report ID ordering makes the sequential campaign IDs deterministic
  for a fixed snapshot. An exact connection joining components can change them.
- `role_c_graph/similarity.py` validates graph-wide matches, drops invalid and
  below-threshold records, and retains the strongest match per pair. Wording
  contributes a note on an existing exact edge. The backend wrapper enriches
  labels, category, membership and edge weights. It preserves the separate
  weak per-report similarity input for Role B risk scoring.
- `frontend/src/NetworkExplorer.tsx`, `network-model.ts`, and
  `network-explorer.css` replace the graph panel and inspector. Campaigns use
  coloured box groups and stable report IDs. Sparse layouts start at lower
  degree nodes and put connected reports next to each other on rings. Larger
  groups and isolates use grids. The inspector fetches the selected report's
  details and keeps connection evidence distinct from wording support.
- `frontend/src/types.ts` and `services.ts` retain optional category,
  campaign ID, and edge weight from the API. Campaign links derive from each
  campaign's actual member list, which also supports graphs without that
  optional node metadata. Edges use endpoint-pair keys. The keyboard Inspect
  selector operates the same selection path as canvas clicks.
- The graph refresh replaces the renderer and its event listeners and clears
  the selection. Filters reuse the renderer, and reset restores initial
  positions. The observer refits the canvas when the viewport changes.

## Recorded verification

| Real backend replay | Reports | Edges | Campaign sizes | Isolates |
| --- | ---: | ---: | --- | ---: |
| Default backend seed | 10 | 6 | 4, 3, 2 | 1 |
| Structured Role C fixture with original indicators | 26 | 30 | 7, 7, 7 | 5 |
| Three React submissions sharing one exact phone | 13 | 9 | 4, 3, 2, 3 | 1 |
| Wording-only bridge before correction | 12 | 11 | 9, 2 | 1 |
| Same bridge after correction | 12 | 10 | 5, 4, 2 | 1 |
| Separate generated performance fixture | 340 | 1120 | 40 groups of 8 | 20 |

The 26-report fixture uses fictional indicators and expected memberships.
The test loader maps categories to the backend enum at the insertion
boundary. The structured reports and the backend seed files remain separate.

Dataset validation, 25 Role C tests in the integration worktree, one exporter
test, 23 Role B tests, 25 backend tests, four standalone JavaScript tests,
and 13 frontend tests passed. TypeScript, ESLint, Vite build, and extension
syntax checks also passed. The exporter and standalone checks ran from the
original checkout. Backend tests emitted the existing HTTPX deprecation
warning.

The approved extension fixture returned the expected suspicious, dangerous,
and low assessments. The popup automation could not finish because Chrome
for Testing logged a Windows sandbox filesystem access denial (0x5) for
its executable. The Chrome sandbox remained enabled.

Headless Chrome verified the dashboard, report forms, analysis, archive,
details, campaign navigation, controlled URL assessment, and the live graph.
Canvas interaction checks covered node and edge clicks, duplicate reason
strings, exact and wording sections, filters, zoom, pan, drag, fit, reset,
refresh cleanup, and 390 px layout. Live empty graphs, single and multiple
isolates, and an unavailable API were also checked. Missing optional fields,
unassessed risk and malformed responses have automated regression coverage.

The separate model environment loaded Role B's
`sentence-transformers/all-MiniLM-L6-v2` and encoded three fictional messages.
The related and unrelated comparisons scored 0.8347 and 0.0307.
On the 26-report fixture it found 16 pairs and annotated three exact edges,
while the graph still had 30 edges and five isolates. The live SQLite previews
used lexical fallback. The live bridge score was 0.9122 from lexical fallback.

On this machine, after warm-up, the 340-report exact graph took 4.12 ms median
and 8.15 ms p95 over 30 runs. The projection took 3.64 ms median and 10.55 ms
p95 over 20 runs. Headless Cytoscape mounting took 23.62 ms median and 34.47 ms
p95. One headless filter and neighbour lookup took about 0.10 ms median, and
instance cleanup took 0.23 ms median. These exclude API startup, similarity
inference, and canvas rendering. The moderate live browser graph loaded,
filtered and selected reports, and destroyed each replaced instance on three
successive refreshes. Dense components can still contain crossings. The full
graph requires zoom or a filter at larger sizes.

## Run the complete app on Windows

The tested checkout is `$env:TEMP/ScamGraph-role-c-final`. The optional artifacts
folder is `$env:TEMP/ScamGraph-Role-C-Handoff`. Install dependencies in this
worktree once, from its root.

~~~powershell
Set-Location "$env:TEMP/ScamGraph-role-c-final"
python -m venv backend/.venv
& .\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt -r role_c_graph/requirements.txt
npm.cmd --prefix frontend ci
~~~

In terminal 1 run the backend with a fresh fictional database.

~~~powershell
Set-Location "$env:TEMP/ScamGraph-role-c-final/backend"
$env:SCAMGRAPH_DB = Join-Path $env:TEMP ("scamgraph-role-c-" + [guid]::NewGuid() + ".sqlite3")
$env:SCAMGRAPH_SEED = '1'
$env:SCAMGRAPH_SIMILARITY = '0.78'
$env:HF_HUB_OFFLINE = '1'
& .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8768 --no-access-log
~~~

In terminal 2 run React with its API provider enabled.

~~~powershell
Set-Location "$env:TEMP/ScamGraph-role-c-final/frontend"
$env:VITE_USE_MOCK_API = 'false'
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8768'
npm.cmd run dev -- --host 127.0.0.1 --port 5178 --strictPort
~~~

Open the network at `http://127.0.0.1:5178/workspace/network` or API docs at
`http://127.0.0.1:8768/docs`. Stop foreground commands with Ctrl+C. The local
handoff artifacts also contain a stop script for the background instances.
For the 26-report scenario, set a fresh database path, set
`SCAMGRAPH_SEED=0`, then pipe `seed-structured.py` from the artifacts folder
to the backend Python interpreter before starting Uvicorn on port 8769.
Point React at port 8769 and serve it on 5179.

## Independently verify the code

~~~powershell
Set-Location "$env:TEMP/ScamGraph-role-c-final"
$py = (Resolve-Path .\backend\.venv\Scripts\python.exe).Path
& $py demo_data/validate_dataset.py
& $py -m unittest discover -s role_c_graph -v
& $py -m unittest discover -s role_b_detection -v
Push-Location backend
& $py -m pytest -q
Pop-Location
npm.cmd --prefix frontend run test:contracts
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run check:extension

Set-Location 'D:\ScamGraph\Scamgraph'
& $py -m unittest role_c_graph.visualization.test_export_graph -v
& $py -m role_c_graph.visualization.export_graph
npm.cmd --prefix role_c_graph/visualization ci
npm.cmd --prefix role_c_graph/visualization test
~~~

## Three-minute demonstration

1. Start the seed preview and show its three suspected campaigns and one
   isolate. Select an edge to read its indicator evidence.
2. In New report submit three fictional cases with categories Internship,
   Event, and Payment. Include the same fictional number,
   `+91 00000 00123`, in each. Use an application fee, booking deposit,
   and payment request as the three descriptions.
3. Open each analysis page, then open Network and refresh. The three new
   reports form a campaign connected by the exact phone number. Select a node
   to inspect its neighbours, open its campaign, and inspect one connection.
4. Explain that exact evidence and campaign size can affect the backend risk
   score. Wording may add weak scoring support. Its presence on a connection
   depends on an exact indicator already joining the pair.
5. Run `node demo_extension/server.mjs` separately and open
   `http://127.0.0.1:4174/` for the approved fictional warning scenarios. The
   fixture returns suspicious, dangerous, low, and unavailable responses.
   The workspace extension page uses the real backend for its controlled URL
   check. Treat these as distinct demonstrations.

## Review questions

- **Why use an inverted index?** It creates candidate pairs from the reports
  sharing a value. A value with n reports can still create n(n−1)/2 edges.
- **Why use connected components?** They capture indirect chains of exact
  evidence. Exact bridges can join groups and they remain suspected campaigns.
- **Why keep similarity as support?** Shared templates can resemble each
  other across unrelated groups. The controlled bridge reproduced that error.
- **Why use three forms of inspection?** Canvas clicks locate nearby
  evidence, the keyboard selector reaches every visible item, and report
  detail requests supply text, indicators, and risk unavailable in a compact
  graph node.
- **Why can scores differ after adopting the correction?** Campaign size is
  recalculated after a graph rebuild, and Role B still weighs wording
  independently of exact evidence.

## Decisions for team review

Confirm the exact-topology policy and agree how wording scores should appear
in risk explanations when Role B falls back to lexical matching. Agree on
the production category mapping and whether persistent campaign identifiers
are needed across graph snapshots. Validate the renderer on target mobile
devices and assistive technology before making broader accessibility claims.
Review the backend correction and the frontend change independently.
