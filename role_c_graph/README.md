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

- Pass `[]` for `similar_links` during exact matching. The argument is
  currently ignored until Role B confirms the format and threshold. Exact
  phone and payment matches independently create edges. Similar wording
  cannot create an edge.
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
