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
produces 26 nodes, 30 edges, three suspected campaigns of seven reports
each, and five isolated reports.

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

## Integration

- Pass `[]` for exact matching, or pass graph-wide links such as
  `{"source": "r17", "target": "r18", "similarity": 0.91}`. Each valid match
  adds supporting wording evidence when the report pair already shares an
  exact identifier. Exact edges determine all campaign memberships. Reports
  are ordered naturally in campaigns, so `r2` comes before `r10`.
- Indicator matching is case-sensitive and uses the upstream representations
  as supplied. Agree on any additional normalization with the report owner.
- Risk is passed through as supplied. The fixture uses `unknown` for
  pending scoring, while the handoff lists `low`, `suspicious`, and
  `dangerous`. Confirm how to represent pending risk before API integration.
### Wording evidence handoff

`similarity_links_from_matches(matches_by_source, report_ids)` converts
Role B's per-report `{"report_id": ..., "similarity": ...}` results into
graph-wide links. `find_graph_similarity_links(reports)` runs Role B's
matcher on each report pair once. The backend already collects matching
pairs in its pipeline and passes them through its graph wrapper.

The graph validates report IDs and numeric scores, skips self-matches, and
keeps the highest valid score per pair. The default threshold is Role B's
`0.78`. The backend supplies its configured `SCAMGRAPH_SIMILARITY` threshold.
The match records carry no model provenance. The graph labels either a
Transformer or lexical fallback score as wording similarity.



## Integrated Network Explorer

The live React route `/workspace/network` uses the corrected exact-edge
topology and the existing Cytoscape.js dependency. Campaign groups and
isolates come from each API snapshot. Group colour encodes campaign
membership. The inspector shows report details and risk separately.
The keyboard Inspect selector, graph filters and viewport controls work
with the same visible reports and edges.

See [the Role C handoff](HANDOFF.md) for launch and verification commands,
the repeatable fictional demonstration, performance measurements, and
remaining integration decisions.
