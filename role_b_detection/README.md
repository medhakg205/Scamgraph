# Role B: Detection and risk scoring

Role B is an independent Python package. It does not import Role A's API or
modify Role C's graph builder. All URL checks are local: no supplied URL is
visited, redirected, or checked against a reputation service.

## Setup and tests

From the repository root in PowerShell:

```powershell
py -m pip install -r role_b_detection/requirements.txt
py -m pip install -r role_c_graph/requirements.txt
py -m unittest discover -s role_b_detection -v
py -m unittest discover -s role_c_graph -v
py demo_data/validate_dataset.py
```

`sentence-transformers` downloads its configured pretrained model on the first
non-empty similarity comparison. Model loading is lazy; importing the package
does not download it. If the package or model cannot load, `find_similar`
emits a `RuntimeWarning` and uses lexical overlap/string similarity. Those
fallback values are not Transformer embeddings. Tests can run without loading
the model.

## Integration functions

Import from `role_b_detection`:

```python
from role_b_detection import analyze_url, detect_behaviour, find_similar, score_report
```

### `analyze_url(url)`

Accepts a URL string and returns `{"url": str, "score": int, "level": str,
"reasons": list[str]}`. Scores use the shared 0-39 low, 40-69 suspicious,
70-100 dangerous bands. Structural findings are heuristics, not verified
reputation results. Shorteners are cautions because their destinations are
unknown, not proof of maliciousness. An ordinary-looking URL receives no
positive reputation claim.

### `detect_behaviour(text)`

Accepts report text and returns `{"indicators": list[str], "score": int,
"reasons": list[str]}`. Indicators identify contextual fee, urgency-plus-
payment, OTP, credential, guaranteed-offer, suspicious-payment-method,
sensitive-data, and coercion patterns. A word such as “payment”, “urgent”, or
“verification” alone does not trigger a finding.

### `find_similar(report, others, threshold=None, model_name=DEFAULT_MODEL_NAME)`

`report` and `others` are dictionaries with `id` (or `report_id`) and `text`.
Returns a similarity-descending list of `{"report_id": str, "similarity":
float}`. The default threshold is `0.78`; change the argument or the exported
`SIMILARITY_THRESHOLD` value for local tuning. `DEFAULT_MODEL_NAME` is also
exported. Empty text, the same report
ID, and repeated candidate IDs are skipped/deduplicated. Similarity is wording
evidence only and does not establish a shared campaign.

### `score_report(url_result, similar_links, campaign, behaviour_result=None)`

Returns `{"score": int, "level": str, "reasons": list[str]}`. `url_result`
and `behaviour_result` use the shapes above. `similar_links` is the output of
`find_similar`. `campaign` may be a Role C explained edge (`{"source": id,
"target": id, "reason": "Shared phone number ..."}`), or a per-report
summary with `shared_indicators` containing `phones`, `payment_ids`, `emails`,
and/or `urls` lists. Pass only evidence relevant to the report being scored.
Exact shared phone/payment evidence receives the strongest weights; email and
full-URL evidence are weaker. Generic cluster membership or text similarity
alone does not qualify as exact campaign evidence.

`SCORING_WEIGHTS` is an exported mutable mapping for tuning. Initial weights
are: URL up to 30 points, behaviour up to 35, semantic similarity up to 8,
exact shared phone 24, payment identifier 25, email 10, and full URL 10. Each
evidence family is deduplicated/capped. Without exact shared phone or payment
evidence, the total is capped at 69 so one anonymous report cannot be marked
dangerous by uncorroborated heuristics. These are starting heuristics, not
scientifically validated probabilities.

## Role A and Role C handoff

Role A can import the functions directly without adding or changing FastAPI
routes. A report can be assessed with `analyze_url(report_url)` and
`detect_behaviour(report_text)`, compared with `find_similar(report, others)`,
then passed with the relevant campaign evidence to `score_report(...)`.

Role C currently accepts `build_graph(reports, similar_links)` and ignores
`similar_links`. When graph integration is agreed, Role C can consume the
`find_similar` list for candidate links, while keeping semantic similarity
separate from exact phone/payment evidence and explaining the source of each
edge. Role B does not alter current graph behavior or the demo dataset.

The agreed incoming report categories are `internship`, `phishing`, `rental`,
`payment`, `event`, and `other`; Role B does not rewrite category values.

## Limitations

- URL checks are static heuristics; they do not resolve DNS, follow redirects,
  or verify domain ownership/reputation. False positives and false negatives
  are expected.
- The pretrained model requires its package and a model download/cache. The
  lexical fallback is less capable and is explicitly warned about.
- Behaviour patterns are intentionally conservative and English-focused.
- Risk weights and thresholds need validation against reviewed, appropriately
  governed data before operational use; scores are not probabilities.
- Similar wording can occur in unrelated reports and is never sufficient on
  its own to assert campaign membership.