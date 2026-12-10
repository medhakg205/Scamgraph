# ScamGraph full-system QA

## Executive summary

**PASS — controlled live hackathon demonstration**, using an isolated SQLite database, FastAPI, Vite, and a narrowly scoped unpacked Chrome extension. The live extension displayed the API’s measured 73/100 assessment. **BLOCKED — real sentence embeddings on this Windows host.** **NOT TESTED — production abuse resistance, load, and full accessibility conformance.** The system remains a local heuristic demonstration.

## Baseline and architecture

The clean previous integration checkout was at `787e2f6`. After fetching, `origin/feature/scamgraph-backend` was at `aa7b537`, exactly one descendant commit ahead. QA branched directly at that commit on `codex/scamgraph-qa`. No merge, source commit, or push was performed. The original `mahak` and integration worktrees were preserved.

| Fetched ref | Tip |
| --- | --- |
| `origin/main` | `53de1d5` |
| `origin/feature/scamgraph-backend` | `aa7b537` |
| `origin/role-c-graph` | `54ab782` |
| `origin/role-b-detection-scoring` | `4617cac` |
| `origin/codex/scamgraph-integration` | `787e2f6` |
| `origin/mahak` | `72263fc` |

**PASS — source and tests:** FastAPI exposes six routes. SQLite persists report and derived state. Role B implements URL structure, behaviour and scoring. Role C implements exact-evidence graphs and campaign clustering. The six canonical categories and ten API seed reports were verified. The standalone graph fixture has 26 fictional reports. The two named PDF documents were absent from the supplied attachments and project paths checked. **BLOCKED — PDF reconciliation.** The local demo guide and actual code were reviewed.

## Test inventory and results

| Verification | Baseline | Final | Method |
| --- | --- | --- | --- |
| Python environment, declared dependencies, pip check | PASS | PASS | Isolated Python 3.13.12 environment shared by FastAPI, scoring and NetworkX |
| Dataset validator | PASS | PASS | Independent 26-report graph fixture |
| Role B tests | PASS · 23 | PASS · 23 | Unit, mocked embedding path and fallback |
| Role C tests | PASS · 16 | PASS · 16 | Unit, including determinism, isolation, no self-loops and immutability |
| Backend suite | PASS · 21 | PASS · 78 | HTTP TestClient with temporary SQLite, 57 additional regression cases |
| First regression batch on pristine export | FAIL · 19 of 48 | PASS · 48 | Reproduced old defects without changing the original checkout |
| npm ci | PASS | PASS · same lockfile/environment | Rollup WASM preserved |
| Typecheck, ESLint, production build, extension syntax | PASS | PASS | Standard package commands |
| Frontend API contract tests | PASS · 7 | PASS · 7 | Fixture-based decoder and error tests |
| Worker same-URL regression | FAIL · superseded request remained active | PASS · 1 | Node worker harness with a controlled stale response |
| npm audit | PASS · 0 vulnerabilities | PASS · 0 vulnerabilities | Registry audit |
| git diff --check | PASS | PASS | Worktree whitespace |
| Six API routes, persisted state and restart | NOT TESTED in browser baseline | PASS | Real Uvicorn, SQLite, Vite and Chrome |
| Responsive horizontal overflow | NOT TESTED | PASS · 28 route/viewport combinations | Chrome, live dashboard, report form, network and archive |
| Landing book, scroll story, keyboard navigation and reduced motion | FAIL · chapter input during animation | PASS | Browser with default WebGL and forced fallback |
| Actual embedding inference | BLOCKED by unavailable model in pristine probe | BLOCKED by Windows policy | Separate real import probe |
| Lexical fallback and repeat import avoidance | PASS | PASS | Real fallback, first call 27.741 s, immediate repeat, same 0.875 score |

## Issue register

All fixes remain local. Backend regressions are in `backend/tests/test_qa_regressions.py`. The prior API expectations were updated where the corrected contract intentionally changed.

| ID / severity | Reproduction and expected behaviour | Actual baseline and root cause | Fix / files / regression | Status |
| --- | --- | --- | --- | --- |
| QA-01 / P0 | Fail graph rebuild during a second POST. A 500 must leave the database and graph intact. | The second report was committed before rebuild, which also wrote derived fields in separate transactions. | One SQLite transaction covers insert and all derived writes. Publish graph only after commit. `database.py`, `pipeline.py`. Rollback and concurrent submissions tests. | PASS |
| QA-02 / P1 | Give two separately linked campaigns similar wording. Preserve both groups. | The wrapper inserted a wording-only bridge and recomputed components over it. | Build membership from Role C exact edges only. Remove wording corroboration from the live pipeline. `graph_builder.py`, `pipeline.py`. Two-campaign bridge regression. | PASS |
| QA-03 / P1 | Repeat identical and lightly modified anonymous submissions with identical indicators. Preserve storage without adding corroboration. | Duplicates created edges and increased campaign-size points. | Keep submissions visible and suppress additional near-duplicate evidence. Remove campaign-size score bonuses. Pass typed, unique exact evidence to Role B. `pipeline.py`, `analysis.py`. Four-submission and score-invariance regressions. | PASS |
| QA-04 / P1 | Check another path or query on a previously reported host. Expect unseen unless the exact resource matches. | Hostname-wide matching inherited the unrelated report’s score. | Match the canonical full resource. Treat a sanitized query-specific lookup as unseen with structural assessment. `pipeline.py`, extraction and HTTP tests. | PASS |
| QA-05 / P1 | Exercise malformed hosts, invalid ports/schemes, credentials, encoded paths, international hosts and invoice numbers. | Optional URL input accepted invalid resources, credentials could enter URL indicators, and labelled monetary/reference numbers became phone indicators. | Validate HTTP(S), strip userinfo and fragments, canonicalize hostname/port and preserve path/query identity. Exclude labelled unrelated numbers. Retain email/payment distinction. `extraction.py`, `models.py`, table-driven tests. | PASS |
| QA-06 / P1 | Submit safety advisories, a published event fee, and an indirect interview charge. Check an HTTP credential path hosted on a reputable domain. | Negations and fee metadata raised findings, an indirect charge was missed, and trusted host shortcuts returned unconditional zero. | Add contextual handling and use Role B structural checks for all hosts. `analysis.py`, `url_analysis.py`, labelled regressions. | PASS |
| QA-07 / P1 | Preflight from the Vite origin and an unrelated origin, then exceed the live route limiter. | Any browser origin got a preflight grant. | Allow Vite loopback origins with the required methods/headers. HTTP test verifies disallowed origin and structured 429. `main.py`. | PASS |
| QA-08 / P2 | Submit the form twice in one event turn. Expect a single report. Test 5–5,000 characters. | Frontend had a lower maximum and relied on render-state alone to disable rapid repeats. | Synchronous in-flight guard, timer cleanup and aligned length. `App.tsx`. Live browser double-submit and boundary tests. | PASS |
| QA-09 / P1 | Navigate away and back or close a tab during a check. Stale requests must not publish the warning. | Baseline checked URL string equality only, leaving a same-URL race. | Cancel superseded requests and check request identity. Keep fixture/live modes explicit on the same scoped loopback origin. `background.js`, `config.js`. `extension/test/background.test.mjs` reproduces a superseded request returning after the replacement. | PASS — worker and Chrome tests |
| QA-10 / P1 | Look up a campaign after an unrelated campaign is removed or inserted. The link must not resolve to a different group. | Sequential IDs were reassigned from a sorted component list. | Anchor the API ID to the lowest member report ID. Merged campaigns retain the earliest member's ID and retire the other. `graph_builder.py`, ID stability regression. | PASS |
| QA-12 / P3 | Follow the guide with current backend code. | Guide described the API and clustering as unavailable and backend README suggested deleting a database. | Document current startup, unique database paths and fixture/live distinction. | PASS |
| QA-11 / P2 | Click chapter buttons during an animated book turn. The animation lock should be explicit. | Enabled chapter buttons silently dropped clicks while turning. | Disable page and chapter controls while the animation is active. `App.tsx`, browser regression. | PASS |

## Detection calibration and graph

| Input | Baseline low / suspicious / dangerous | Final low / suspicious / dangerous | Final graph |
| --- | --- | --- | --- |
| Independent 26-report fixture, Role B score over Role C exact edges | 6 / 3 / 17 | 23 / 3 / 0 · range 0–63 | 26 nodes, 30 edges, three groups of seven, five isolates |
| 10-report API seed | 3 / 5 / 2 | 8 / 2 / 0 | 10 nodes, 6 edges, 3 campaigns |

**PASS — calibration reproduced.** The baseline independent dataset’s 17 dangerous results depended on the additional size points. The fix removed size bonuses rather than targeting a class count. Exact indicator weights remain and a real live case still produced a dangerous result. The expected campaign answer key was used for verification only. The independent fixture category vocabulary is separate from the API seed and was not silently mapped.

**PASS — limited labelled controls.** A deliberately small set of ten messages initially produced 3 true positives, 4 true negatives, 2 false positives and 1 false negative. The false positives were an educational example and published event fee. The false negative was an indirect interview charge. Final results on these controls were 4 true positives and 6 true negatives. This set tests specific behaviours and is not a general detection accuracy estimate.

**BLOCKED — all-MiniLM-L6-v2 inference.** Windows Application Control blocked the `murmurhash` DLL. No protection was disabled. The Role B lexical fallback returned consistently, and the failed load was cached. The live pipeline does not use wording to manufacture evidence.

## API and live browser results

**PASS — automated HTTP:** health count, 201 for all six valid categories, 404/422/429/500 envelopes, message length boundaries, UTC timestamp suffix, validation of optional URL, bare report arrays, graph/DB consistency, safe report duplication, exact query/path lookup, structured malformed URL errors, CORS, concurrency, rollback, and non-duplicated seeds after restart.

**PASS — real local browser traffic:** The test sent requests to FastAPI with no API interception. The Vite/API run used `127.0.0.1` on ports 5173/8000 after the initial browser attempt through `localhost` timed out. The Chrome extension’s verification copy used the same IP address and the existing loopback host permission.

| Live step | Observed scores and membership |
| --- | --- |
| Internship | `r1=21`, no campaign |
| Event with shared fictional payment ID and URL | `r1=56`, `r2=73`, both in `c-r1` |
| Payment request | `r3=59`, all three linked by three exact-evidence edges |
| Benign unrelated control | `r4=0`, no campaign |
| Known website check | 73/100, dangerous, known, actual FastAPI response |
| API stop and restart | Clear live errors with no mock fallback. Reports, graph and dashboard recovered with identical stored data. |

The landing browser check verified all chapters, the page-turn animation, scroll reveal, the PatternWaves canvas, fallback with WebGL disabled, reduced motion, and keyboard access to the mobile form. Landing, dashboard, submission, analysis, network, campaign list/detail, report archive/detail and extension workspace page were exercised. Verified the API score and reason in analysis, keyboard edge inspection, graph campaign filter, report search, all six archive category filters, all three risk filters, a combined empty result, campaign navigation, and literal rendering of submitted markup. **NOT TESTED:** every possible filter combination and keyboard path, every node and edge, performance on a large production graph, and all 404 or retry UI permutations.

## Chrome extension runtime

**PASS — separate fictional fixture:** unpacked Manifest V3 startup, action popup, suspicious/dangerous badges, low without warning, unsupported scope, API unavailable, malformed response, five-second timeout, Leave, Continue, reason disclosure, and report link destination. Rapid navigation, two simultaneous tabs, closing a tab during a request, and restarting the browser were verified. The same-URL navigation probe passed. Captured target URLs and the worker regression omitted credentials, queries, and fragments. Chrome’s action opened through the browser APIs. A physical toolbar click and extension reload via the management page were **NOT TESTED**.

**PASS — real API:** an isolated copy with the existing loopback origin in live mode returned the exact FastAPI `/check` response for the controlled site. The popup displayed the known 73/100 assessment without a fixture badge. No browsing permissions were added. The fixture website remained fictional while the assessment came from the real backend.

## Security and privacy

**PASS — targeted checks:** no hostname-wide verdict propagation, no wording-only campaign bridge, ordinary local CORS boundaries, structured errors without paths or traceback in the response, parameterized report persistence, synthetic test URLs only, and sanitized extension requests. The backend analyses submitted URLs locally. User text and reasons are rendered as text in React and the popup. Source inspection found no persistent client IP, user-agent or user-ID columns, and the rate limiter uses process-local salted keys. Access logs were disabled in live QA.

**NOT TESTED — full penetration testing, Python vulnerability advisory scan, exhaustive input fuzzing, rate-limit memory under sustained distributed abuse, and multi-worker consistency.** Heuristics and near-duplicate detection do not authenticate reporters or prevent deliberately varied anonymous reports. The database intentionally retains submitted report content and extracted evidence. Use one local API worker. URL query stripping can leave a known query-specific resource unseen. Supplement any production deployment with separate abuse and privacy controls.

## Screenshots and startup

The browser checked 1920, 1440, 1366, 1024, 768, 390 and 360 px for horizontal page overflow on dashboard, form, graph and archive. Screenshots of dashboard, graph and archive at 1440 and 390 px, the landing page at 1440 px, and the form at 360 px are in `C:/Users/mahak/.codex/visualizations/2026/12/10/01a25ee2-099e-7b01-bce5-ac28f9a6b982/scamgraph-qa/`.

After installing the Python and npm dependencies as documented in the [demo guide](DEMO_GUIDE.md), start the API from the checkout root:

```powershell
$env:SCAMGRAPH_DB = Join-Path ([IO.Path]::GetTempPath()) ("scamgraph-qa-" + [guid]::NewGuid() + ".db")
$env:SCAMGRAPH_SEED = '0'
$python = (Resolve-Path backend/.venv/Scripts/python.exe).Path
Set-Location backend
& $python -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

In a separate terminal, from the checkout root:

```powershell
Set-Location frontend
$env:VITE_USE_MOCK_API = 'false'
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000'
npm run dev -- --host 127.0.0.1 --strictPort
```

For the extension, run `node demo_extension/server.mjs` from the checkout root and follow the fixture or live configuration in the demo guide. [Backend README](../backend/README.md) documents the route and storage contract.

## Worktree and verdict

There are 18 QA files in the unstaged worktree. The QA source changes include backend transaction, extraction, graph, scoring, report validation and CORS code, API tests, extension worker/config, frontend submission, and the three documentation files. The QA branch retains `aa7b537` as HEAD with unstaged QA files. The original integration branch and teammate refs were preserved. Temporary databases, the Python environment, dependency folders, and screenshots are outside versioned files.

**Ready for a controlled local demo.** Rehearse from the documented loopback addresses. Present the actual warning measured in live QA and keep the fictional fixture available for the scripted warning walkthrough.

## Prompt 016 — contextual detection, live replay and final QA

The requested checkout was clean on `scamgraph-final-qa` at `aa7b537`. The 18 uncommitted Prompt 015 files were copied from the separate QA worktree after verifying that both used the same baseline. The original checkout, existing databases and teammate branches were preserved. The results below supersede the scoring and UI observations from the preceding pass.

### Nine-scenario live replay

All nine reports were submitted from the browser to actual FastAPI and an empty isolated SQLite database. Recorded scores are the response at each submission. The historical 94 for scenario 7 was the original report's score after duplication, so it is a different row from the new duplicate's own score. The original did not rise on replay.

| Report | Original | Updated | Expected / actual | Detected message behaviour | Membership at submission | Result |
| --- | ---: | ---: | --- | --- | --- | --- |
| Fake internship | 15 | 42 | Suspicious / suspicious | Upfront fee, urgent payment | None, later `c-r1` | PASS |
| Connected event | 50 | 43 | Suspicious / suspicious | Urgent payment | `c-r1` | PASS |
| Scholarship release payment | 53 | 69 | Suspicious / suspicious | Advance fee | `c-r1` | PASS |
| Library reminder | 0 | 0 | Low / low | None | None | PASS |
| Security awareness | 30 | 0 | Low / low | None | None | PASS |
| University event notice | 10 | 0 | Low / low | None | None | PASS |
| Duplicate internship | 94 on original | 42 on duplicate | Suspicious / suspicious | Upfront fee, urgent payment | None | PASS |
| Similar wording, unrelated payment ID | 23 | 42 | Suspicious / suspicious | Upfront fee, urgent payment | None | PASS |
| Password and OTP phishing | 22 | 54 | Suspicious / suspicious | Time pressure, OTP request, credential request, coercive threat | None | PASS |

Genuine shared payment evidence raised the first report from 42 to 67. It stayed at **67** after the duplicate and similar-wording reports. The original nine produced nine graph nodes, three exact payment edges, and one campaign with exactly three distinct report IDs. Every graph node’s campaign ID matched its report.

### Repairs and rationale

| ID | Confirmed problem and cause | Implemented repair and verification |
| --- | --- | --- |
| 016-01 | Fee terminology matched routine announcements, and sensitive request rules missed coordinated password/OTP language. Negation could leak across advisory text. | Require contextual fee requests. Detect pay-to-release and refundable verification patterns. Split protective and genuine clauses, recognize coordinated credential requests and time pressure, and suppress routine deadlines alone. The supplied advisory and workshop score zero, while an independent mixed message still detects the genuine request. |
| 016-02 | Strong standalone requests topped out below a warning, although repeated reports received campaign-size points. | Narrow behaviour floors for contextual combinations. Apply a floor in place of the baseline behaviour contribution. Collapse overlapping fee, urgency and credential evidence. Give separate cap explanations for the 69 and 100 limits. |
| 016-03 | A repeated anonymous submission could raise original risk via shared URL, similar wording, and campaign size. | Preserve 201 and report rows for separately submitted duplicates. Use a SHA-256 fingerprint of Unicode-normalized, case-folded word tokens and sorted indicator values, excluding category. Suppress near copies with the same indicator set. These rows remain visible without campaign evidence. Concurrent formatting/category variants were tested. |
| 016-04 | Wording-only graph bridges incorrectly created campaign links. | Preserved the Prompt 015 exact-evidence-only graph. Similarity adds no live report points or graph edges. An unrelated payment ID remains isolated when only wording matches. |
| 016-05 | A lost submission response could encourage a duplicate retry. The older request path could run a first-use model load. | Preserve the frontend timeout. Store an optional per-submission idempotency key, payload hash and report ID in the same SQLite transaction as the report. The client reuses its key when retrying the same form payload. A reused key with altered payload returns 409. Concurrent identical keys produced one row. A separate browser test dropped the first response **after actual FastAPI commit** and replayed the same key to retrieve the existing ID. |
| 016-06 | Internal rule names appeared in the analysis and users received weak context for low scores. Report sections could touch, and revisiting a receipt could show outdated campaign data. | Human-readable findings, point totals, grouped reason types, risk-coloured score ring, advice for all three levels, URL-reputation context, distinct extraction copy and card spacing. Analysis and report detail load the current report from the API. |
| 016-07 | Small networks crowded the top-left and selection colour resembled high risk. | Centre small graphs, fit larger layouts, add zoom, pointer drag, keyboard pan and fit/reset. Use risk fills and separate selection, campaign and isolation outlines. Keep edge reasons, filters, member links and mobile rendering. Live sizes 0, 1, 2, 3, 10 and 26 rendered. |

### Scoring and independent controls

The live score is rounded URL contribution (up to 30), plus message behaviour, plus unique exact shared evidence. The base message contribution is `round(35 × behaviour_score / 100)`. It is raised to at least 44 for advance-fee requests, 48 for credential/OTP requests with coercion or time pressure, or 42 for an upfront fee with urgent payment in the relevant confirmation or money context. Urgent payment in that context without an upfront fee has a floor of 18. Floors replace the base behaviour contribution. They are not additive. One request for both passwords and OTPs contributes overlapping evidence, and the raw behaviour score discounts the overlap.

Exact shared phone/payment/email/resource URL weights remain 24/25/10/10 per unique value, up to two values in each family. No campaign-size bonus applies. Standalone Role B wording comparison remains available, with up to 8 points when explicitly used by that library caller. Live ingestion does not use it. Reports with no exact shared phone or payment ID remain capped at 69, all report scores stay in 0–100, and the 40/70 boundaries are unchanged.

Nine independent controls passed, including invoice and rent reminders, a routine short deadline, protective credential instructions, mixed protective and malicious clauses, a refundable grant verification request, and timed onboarding payment. These checks had six true negatives and three true positives, with zero false positives or false negatives in this small labelled set. They are regression cases rather than an accuracy estimate.

### Network failure and Chrome

The original intermittent failure was not reproduced with the repaired backend. The older path entered similarity during rebuild, and the earlier QA probe took 27.741 s to fail the model import against a 10 s frontend timeout. That is a plausible cause, not a diagnosis of the original request. The current isolated model probe again hit Windows Application Control for the `murmurhash` DLL, took 7.93 s, then returned its cached lexical fallback immediately on repetition. Real embeddings remain blocked. Live ingestion has no model startup dependency. The response-loss browser test verified that the report is created only once even when the client sees a network failure and retries unchanged.

Chrome used an isolated extension copy and actual FastAPI. An explicitly submitted loopback resource showed a **known suspicious 53/100** with the real assessment reasons. A separate path showed **unseen low 37/100** with a limited-assessment explanation. Query and fragment were omitted, and retained worker tests verify credential stripping. Continue, Leave, and API-unavailable states passed. The separate fixture run also passed suspicious, dangerous, low, unavailable and unsupported states and opened the toolbar popup. The manifest was unchanged.

### Validation and artefacts

- PASS — dataset validator, 23 Role B tests, 16 Role C tests, 91 backend tests, 8 frontend contract/layout tests, and 1 extension worker test.
- PASS — pip check, typecheck, lint, build, extension syntax, npm audit with zero vulnerabilities, and git whitespace validation. Rollup WASM remains in use.
- PASS — live nine-case replay, campaign membership, recalculation, timeout-retry simulation, graph sizes, keyboard pan, zoom/reset, and responsive overflow checks on the report and network views.
- BLOCKED — real sentence embeddings on this Windows host. NOT TESTED — distributed reporter identity or abuse resistance, and exhaustive accessibility conformance.
- Screenshots and machine-readable results: `C:/Users/mahak/.codex/visualizations/2026/12/10/01a25ee2-099e-7b01-bce5-ac28f9a6b982/scamgraph-final/`. This directory sits outside the Git checkout.
- No commits or pushes. Prompt 015 and Prompt 016 changes comprise 26 unstaged files in `C:/Projects/ScamGraph-Final`. The changes cover backend persistence, extraction, wrappers and API tests, Role B analysis/tests, the web workspace and layout, extension worker/config/tests, and the QA/demo documentation. The branch HEAD remains `aa7b537`. Port 8000 was in use during QA, so the isolated live run used port 8026 and left the existing listener alone.

## Prompt 017 — release review

**Verdict: ready for the controlled local demonstration and checkpoint review.** The scope is 26 unstaged files on `scamgraph-final-qa` at `aa7b537`. No staging, commit, push or merge was performed. No teammate graph source, third-party attribution, package manifest, lockfile or extension permission was changed. The candidate inventory contains no databases, generated files, environment files, dependencies or secret-pattern matches.

### Release review fixes

- **Duplicate metadata bypass.** A copied report with minor wording changes and a different optional form URL previously added a payment edge and raised the original score from 42 to 67. Duplicate matching now derives its indicator grouping from the message text, excluding the optional form URL. Genuine reports still use the optional URL as evidence. The reproduced case now leaves the original score at 42 and the copy outside the campaign.
- **Stale extension badge.** The prior worker rechecked request ownership before writing the assessment. Navigation during the asynchronous storage write could still restore a stale dangerous badge on an unsupported tab. The worker now checks ownership again before badge text and colour updates. The deterministic storage-delay regression failed before the repair and passes afterward.

### Exact released report scoring formula

Let `U` be the highest structural score across normalized report URLs, or zero. Let `B` be the sum of the contextual rule values, at most one finding per rule.

| Behaviour rule | Raw points |
| --- | ---: |
| Upfront fee request | 28 |
| Advance fee to release money or verify eligibility | 44 |
| Time pressure in a qualifying context | 10 |
| Urgent payment | 14 |
| OTP request | 28 |
| Credential request | 30 |
| Guaranteed offer | 16 |
| Hard-to-reverse payment method | 20 |
| Sensitive personal data request | 20 |
| Coercive threat | 16 |

Use 0–100 for the raw behaviour value after adjustments. Remove the separate time-pressure finding when urgent payment already accounts for it, or when none of the qualifying sensitive, fee, threat or suspicious-payment findings exists. Keep the advance-fee finding in preference to the overlapping upfront-fee finding. Subtract 18 when both OTP and credential findings describe overlapping secret requests.

`url_points = round(30 × U / 100)`. Start `message_points = round(35 × B / 100)`, then take the maximum of that value and any applicable floor:

- **44** for advance-fee behaviour.
- **48** for an OTP or credential request together with coercion or time pressure.
- **42** for an upfront fee plus urgent payment in a recognised confirmation, registration or money context. That urgent payment context has a floor of **18** without an upfront fee.

Add `24 × min(2, shared phones)`, `25 × min(2, shared payment IDs)`, `10 × min(2, shared emails)` and `10 × min(2, shared full resource URLs)`. Each count uses unique exact indicators directly shared with a qualifying, deduplicated report. The form URL's optional metadata does not determine whether two copies qualify as separate corroboration. Campaign size and wording similarity add zero points in the live pipeline. The standalone similarity helper is outside the live score and campaign model.

Clamp the rounded total to **0–69** when neither exact shared phone nor payment evidence exists, or **0–100** otherwise. The thresholds are **low 0–39**, **suspicious 40–69**, and **dangerous 70–100**. Reasons show the applied contribution categories and points, plus a cap reason when the total was reduced. `/check` separately compares the resource's local structural result with exact matching stored assessments and returns the higher score. For an unseen resource it returns the structural result only.

### Dangerous threshold and process restart

A separate temporary SQLite database seeded **10** fictional rows. A new credential/coercion report scored **48** without a campaign. A distinctly worded second report corroborated one exact phone and one exact payment ID. The first then scored **97** (48 + 24 + 25), and the second scored **49**. Campaign `c-r11` contains exactly `r11` and `r12` with one connecting edge carrying both reasons. A different path on the same host remained unseen.

A new Uvicorn process started against that same temporary database. Before and after restart, the full reports payload and graph payload were identical: **12 reports, 12 nodes, 7 edges, and 4 campaigns**. Report IDs, topology, membership and risk were preserved. The ten seed rows were not duplicated, and replaying the first submission key still returned `r11` without adding a row.

### Final verification and security

**140 automated tests passed:** 23 Role B, 16 Role C, 92 backend, 8 frontend, and 1 extension worker test. The dataset validator, pip check, TypeScript, lint, build, extension syntax and Git whitespace checks passed. npm audit found zero vulnerabilities. An advisory scan with pip-audit against the installed Python package versions found no known vulnerabilities. The audit is of this environment, and the Python requirements use version ranges.

The nine real browser scenarios passed with their documented scores and memberships. The tests also verified the real committed-response retry, current report analysis, and graph sizes 0, 1, 2, 3, 10 and 26. Live Chrome showed the **53/100 suspicious** assessment from FastAPI on the fictional controlled path. The other resource remained unseen at **37/100 low**. The separately labelled fixture verified known warning, low, unsupported and unavailable rendering. Real sentence embeddings remain blocked by Windows Application Control. The lexical fallback was previously verified and does not participate in the live evidence path.

Security inspection and regressions covered parameterized SQLite queries, strict report categories and bounded inputs, plain-text user content and reasons, URL credential/query/fragment stripping in Chrome, exact-resource lookup, existing scoped permissions, structured errors, loopback CORS, in-memory rate limiting, and startup with access logging disabled. XSS review was source-based for this release and does not constitute a penetration test. Database records retain submitted text and evidence. Use fictional reports for live QA.

Remaining limitations are the lack of independent reporter authentication, potential poisoning by deliberately distinct anonymous reports, the process-local rate limiter and graph cache, and the absence of a production load and access-control review. Run one loopback API worker for the demo.

### Proposed staging scope

Stage only the following files after approval. Suggested commit message is `fix(scoring): stabilize ScamGraph reporting and release demo`.

```text
backend/README.md
backend/app/database.py
backend/app/extraction.py
backend/app/integrations/graph_builder.py
backend/app/integrations/url_analysis.py
backend/app/models.py
backend/app/pipeline.py
backend/app/routes/reports.py
backend/main.py
backend/tests/manual_scenarios.json
backend/tests/test_api.py
backend/tests/test_manual_scenarios.py
backend/tests/test_qa_regressions.py
docs/DEMO_GUIDE.md
docs/QA_REPORT.md
extension/README.md
extension/background.js
extension/config.js
extension/test/background.test.mjs
frontend/src/App.css
frontend/src/App.tsx
frontend/src/network-layout.ts
frontend/src/services.ts
frontend/test/api-contracts.test.mjs
role_b_detection/analysis.py
role_b_detection/test_analysis.py
```
