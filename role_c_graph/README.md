# Role C threat correlation

`build_graph(reports, similar_links)` converts report dictionaries into a
JSON-ready dictionary with `nodes`, `edges`, and `campaigns`. Import it from
`role_c_graph.correlation`.

## Setup and verification

From the repository root in PowerShell, run:

```powershell
python -m venv role_c_graph/.venv
role_c_graph/.venv/Scripts/python.exe -m pip install -r role_c_graph/requirements.txt
role_c_graph/.venv/Scripts/python.exe demo_data/validate_dataset.py
role_c_graph/.venv/Scripts/python.exe -m unittest discover -s role_b_detection -v
role_c_graph/.venv/Scripts/python.exe -m unittest discover -s role_c_graph -v
```

The virtual environment and pinned NetworkX dependency are scoped to Role C.
The tests use Python's built-in `unittest`. The existing fictional dataset
produces 26 nodes, 30 edges, three campaigns of seven reports each, and five
isolated reports.

To print the campaign output from the repository root, run:

```powershell
role_c_graph/.venv/Scripts/python.exe -c "import json; from pathlib import Path; from role_c_graph.correlation import build_graph; reports = json.loads(Path('demo_data/reports.json').read_text(encoding='utf-8')); print(json.dumps(build_graph(reports, [])['campaigns'], indent=2))"
```

## How correlation works

1. Add each report as a NetworkX node. The node uses the report ID, the
   type `report`, the report text as its label, and a copy of its risk value.
2. Index phones, payment IDs, emails, and URLs by their exact values after
   trimming surrounding whitespace. Skip missing and blank entries. A URL
   must include an HTTP(S) scheme, a hostname, and either a non-root path or
   a query. The full value must match, so different paths on the same service
   produce no edge.
3. Connect each distinct pair of reports that shares an indexed indicator.
   The undirected NetworkX graph holds one edge per pair. The edge's
   `reason` lists every shared indicator, starting with phones and payment
   IDs. For example, reports `r17` and `r18` share the full simulated form URL.

Only tests load the answer key in `demo_data/expected_campaigns.json`. The
engine works on the provided reports in memory and leaves them unchanged.
URL checking reads the supplied strings locally.

## Campaign clustering

NetworkX's `connected_components()` finds groups of reports that can reach
each other by following existing edges. If A shares an indicator with B and B
shares another with C, all three belong to the same group. The A and C pair
needs no direct edge. Each group of at least two reports becomes a suspected
campaign. Reports with zero edges remain graph nodes outside the campaign list.

Each entry in `campaigns` includes four fields.

| Field | Meaning |
| --- | --- |
| `id` | Sequential ID such as `c1`. |
| `label` | Display label such as `Suspected campaign 1`. |
| `report_ids` | Member report IDs in lexicographic order. |
| `report_count` | Number of member reports. |

Campaigns are ordered by their smallest report ID in lexicographic order.
The same graph produces the same campaign IDs and membership order even when
the input reports are reordered. Sequential IDs may change when reports are
added or campaigns merge, so they are suitable for a single graph snapshot.

## Integration

- Pass `[]` for exact-only graph building. The standalone visualization's
  exporter uses this mode.
- Indicator matching is case-sensitive and uses the upstream representations
  as supplied. Agree on any additional normalization with the report owner.
- Risk is passed through as supplied. The fixture uses `unknown` for
  pending scoring, while the handoff lists `low`, `suspicious`, and
  `dangerous`. Confirm how to represent pending risk before API integration.
- Campaigns represent suspected relationships based on indicator matches. A
  single bridging report can join groups, so membership alone does not establish
  a confirmed fraud operation.
- The engine returns campaign membership in `campaigns`. Persisting a report's
  `campaign_id` is deferred to backend integration.

### Proposed similarity interface

Pass a list of `{"source": report_id, "target": report_id, "similarity": score}`
records as the second argument to `build_graph`. IDs must match the reports in
the same graph. Scores must be numeric and fall within the inclusive range
from Role B's configured threshold (default `0.78`) to `1.0`. Invalid records,
unknown IDs, and self-links are skipped. Duplicate pairs in either direction
use the highest valid score.

`find_graph_similarity_links(reports)` calls Role B's `find_similar` with each
report and its remaining candidates, comparing every pair once. For callers
that already have Role B results, `similarity_links_from_matches(matches_by_source,
report_ids)` converts a mapping of source IDs to lists of
`{"report_id": target_id, "similarity": score}` records.

This PowerShell example uses the real demo graph and a mock Role B result.
It exercises the adapter without loading a model.

```powershell
@'
import json
from pathlib import Path
from role_c_graph.correlation import build_graph
from role_c_graph.similarity import similarity_links_from_matches

reports = json.loads(Path("demo_data/reports.json").read_text(encoding="utf-8"))
matches = {"r17": [{"report_id": "r18", "similarity": 0.91}]}
links = similarity_links_from_matches(matches, [report["id"] for report in reports])
graph = build_graph(reports, links)
for edge in graph["edges"]:
    if "Supporting wording similarity" in edge["reason"]:
        print(json.dumps(edge))
'@ | role_c_graph/.venv/Scripts/python.exe -
```

The matching edge retains its original reason and adds one supporting note.

```json
{"source": "r17", "target": "r18", "reason": "Shared full URL https://form-builder.example/attendee-check. Supporting wording similarity (score 0.91)."}
```

To opt into Role B detection locally, install its dependencies.

```powershell
role_c_graph/.venv/Scripts/python.exe -m pip install -r role_b_detection/requirements.txt
```

Then replace the mock conversion with `find_graph_similarity_links(reports)`
imported from `role_c_graph.similarity`. Role B loads its model lazily and may
download it on the first comparison.
If the model is unavailable or fails during inference, Role B warns and uses
lexical fallback. The current result format carries no method metadata, so
the graph describes either score as wording similarity. Comparing every
pair has quadratic cost in the number of reports.

Exact shared identifiers determine graph connectivity and campaign membership.
Similarity adds a note to the existing edge reason field. Role B scoring can
read the exact evidence from that reason, and its separate similarity score
input uses the original per-report matches. The graph-wide format is proposed
for team review before any production backend wiring.

## Standalone graph visualization

Install Python and Node.js with npm. From the repository root in PowerShell,
run the following commands. Skip the first two commands if the Role C virtual
environment already has its dependencies installed.

```powershell
python -m venv role_c_graph/.venv
role_c_graph/.venv/Scripts/python.exe -m pip install -r role_c_graph/requirements.txt
npm.cmd --prefix role_c_graph/visualization ci
role_c_graph/.venv/Scripts/python.exe -m role_c_graph.visualization.export_graph
role_c_graph/.venv/Scripts/python.exe -m http.server 8000 --bind 127.0.0.1 --directory role_c_graph/visualization
```

Open [the local dashboard](http://127.0.0.1:8000/) in a browser. The server
listens on port 8000 and can be stopped with Ctrl+C. The exporter rebuilds
`visualization/graph.json` from the fictional demo reports whenever it runs.
The generated JSON and installed npm packages are ignored by Git. The browser
loads the locally installed Cytoscape.js version pinned in the npm lockfile.

Select a node for the report text, campaign membership, and risk details.
Select a connection for the shared-indicator evidence. Use the Show filter to
view one suspected campaign, isolated reports, or the full graph. Drag nodes
to reposition them, drag the background to pan, and scroll or use the zoom
buttons. Fit frames the visible reports. The summary cards show dataset
totals, and the graph header shows counts for the current filter. Node
colours indicate campaign membership. Pending risk appears as “Unassessed”.

Run the additional exporter and visualization tests after generating the data.

```powershell
role_c_graph/.venv/Scripts/python.exe -m unittest role_c_graph.visualization.test_export_graph -v
npm.cmd --prefix role_c_graph/visualization test
```

For frontend integration, pass the future `/graph` URL to the startup call in
`visualization/app.mjs`, or reuse `loadGraph` and `prepareGraph` from
`graph-data.mjs` and `mountNetwork` from `graph-view.mjs`. The renderer accepts
Cytoscape elements built from the existing `{nodes, edges, campaigns}` response.
Serve the dashboard and API from the same origin, or configure the API's
cross-origin policy for the frontend origin. For a bundled frontend, import
Cytoscape.js through the project's npm module resolver.
