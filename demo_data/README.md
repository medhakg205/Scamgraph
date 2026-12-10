# Role C demo dataset

These 26 reports are simulated hackathon data. They describe invented scenarios and do not represent detected threats. All URLs use reserved `.example` domains. Phone numbers use an invalid all-zero national prefix, and the email addresses and payment handles use reserved demo domains. Treat the indicators as test strings.

## Files

- `reports.json` contains the input reports. Every `campaign_id` is `null` because a report starts unassigned. Risk has a score of `0`, a level of `unknown`, and a reason saying scoring is pending. The score is a placeholder.
- `expected_campaigns.json` contains the answer key for validation. Keep it out of the inputs to `build_graph` and `GET /graph`.
- `validate_dataset.py` checks the report structure, demo indicator namespaces, and the answer key using only the Python standard library.

## What the fixture demonstrates

| Expected group | Reports | Evidence |
| --- | --- | --- |
| Suspected campaign 1 | `r1`?`r7` | Two shared phone numbers. `r7` lists both and links the two sets of reports. |
| Suspected campaign 2 | `r8`?`r14` | Two shared payment identifiers. `r14` lists both and links the two sets of reports. |
| Suspected campaign 3 | `r15`?`r21` | A chain of shared phone, email, full URL, payment ID, phone, and email indicators, with similar attendee-verification wording. The end reports share no exact indicator. |
| Unrelated | `r22`?`r26` | `r22` and `r23` reuse the simulated shortener domain. `r24` and `r25` reuse the simulated form-builder domain. Their URL paths differ. `r22` resembles the campaign 3 wording and `r26` resembles `r1`. |

For graph integration, prioritize exact phone and payment matches over wording. A shared service hostname alone should create no edge. `r17` and `r18` share the same full simulated form URL, including its path. The similarity cases are represented by report text while Role B confirms the `similar_links` contract.

## Run the checks

From the repository root, run:

```powershell
python demo_data/validate_dataset.py
```

A passing run prints the report count, campaign sizes, and unrelated count. The checks run offline and do not visit any URLs. Category and pending risk values are fixture conventions to confirm with the report and scoring owners before integration.
