import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from role_b_detection import detect_behaviour, score_report

SCENARIOS = json.loads(Path(__file__).with_name("manual_scenarios.json").read_text(encoding="utf-8"))


def payload(scenario):
    return {name: scenario[name] for name in ("category", "text", "url")}


def test_original_live_scenarios(client):
    ids = []
    initial = None
    after_third = None
    for index, scenario in enumerate(SCENARIOS, start=1):
        findings = detect_behaviour(scenario["text"])
        assert set(findings["indicators"]) == set(scenario["findings"]), index
        response = client.post("/reports", json=payload(scenario))
        assert response.status_code == 201, response.text
        report = response.json()
        assert report["risk"]["level"] == scenario["expected"], (index, report["risk"])
        assert all(name not in " ".join(report["risk"]["reasons"]) for name in scenario["findings"])
        if index in (4, 5, 6):
            assert report["risk"]["score"] == 0
        if index in (7, 8, 9):
            assert report["campaign_id"] is None
        ids.append(report["id"])
        first = client.get("/reports/" + ids[0]).json()
        if index == 1:
            initial = first["risk"]["score"]
        if index == 3:
            after_third = first["risk"]["score"]
            assert after_third > initial
        if index >= 7:
            assert first["risk"]["score"] == after_third
    graph = client.get("/graph").json()
    assert len(graph["nodes"]) == 9
    assert len(graph["edges"]) == 3
    assert len(graph["campaigns"]) == 1
    campaign = graph["campaigns"][0]
    assert campaign["report_ids"] == ids[:3]
    assert campaign["report_count"] == 3
    for node in graph["nodes"]:
        report = client.get("/reports/" + node["id"]).json()
        assert node["campaign_id"] == report["campaign_id"]
        assert node["risk"] == report["risk"]


def test_formatting_and_category_cannot_inflate_concurrent_duplicates(client):
    scenario = payload(SCENARIOS[0])
    variants = [scenario, {**scenario, "text": scenario["text"].upper() + " !!!", "category": "other"}]
    with ThreadPoolExecutor(max_workers=2) as pool:
        reports = list(pool.map(lambda body: client.post("/reports", json=body).json(), variants))
    assert len({report["id"] for report in reports}) == 2
    assert not client.get("/graph").json()["edges"]
    assert not client.get("/graph").json()["campaigns"]
    assert all(report["risk"]["level"] != "dangerous" for report in client.get("/reports").json())


def test_same_retry_key_returns_same_report_without_another_row(client):
    body = payload(SCENARIOS[0])
    headers = {"Idempotency-Key": "test-retry-key-0001"}
    with ThreadPoolExecutor(max_workers=2) as pool:
        requests = list(pool.map(lambda _: client.post("/reports", json=body, headers=headers), range(2)))
    assert all(response.status_code == 201 for response in requests)
    assert requests[0].json()["id"] == requests[1].json()["id"]
    assert client.get("/health").json()["reports"] == 1
    conflict = client.post("/reports", json={**body, "category": "other"}, headers=headers)
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "submission_conflict"


@pytest.mark.parametrize(("text", "findings", "expected"), [
    ("Never provide your password. But submit your password and your OTP immediately to keep access.",
     {"credential_request", "otp_request", "time_pressure"}, "suspicious"),
    ("Please pay your normal invoice by Thursday through our usual billing portal.", set(), "low"),
    ("The apartment rent is due on the first. Your invoice is attached.", set(), "low"),
    ("The library closes in 15 minutes. Bring your book tomorrow.", set(), "low"),
    ("Our organisation does not charge a processing fee.", set(), "low"),
    ("Do not disclose your password.", set(), "low"),
    ("We will never ask for your credentials.", set(), "low"),
    ("Send a refundable verification payment to unlock your grant funds.", {"advance_fee"}, "suspicious"),
    ("Pay the onboarding fee within 15 minutes to confirm your job.", {"upfront_fee", "urgent_payment"}, "suspicious"),
])
def test_independent_context_controls(text, findings, expected):
    behaviour = detect_behaviour(text)
    assert set(behaviour["indicators"]) == findings
    result = score_report({}, [], None, behaviour_result=behaviour)
    assert result["level"] == expected
    assert result["score"] <= 69


def test_cap_reason_distinguishes_safety_cap_from_maximum_score():
    corroborated = score_report({"score": 100}, [],
                               {"phones": ["first", "second"], "payment_ids": ["one", "two"]},
                               {"score": 100})
    assert corroborated["score"] == 100
    assert corroborated["level"] == "dangerous"
    assert corroborated["reasons"][-1] == "Combined contributions are capped at 100 points."
    uncorroborated = score_report({"score": 100}, [],
                                 {"urls": ["https://resource.example/a"]}, {"score": 100})
    assert uncorroborated["score"] == 69
    assert uncorroborated["level"] == "suspicious"
    assert "no exact shared phone or payment identifier" in uncorroborated["reasons"][-1]

def test_optional_url_cannot_turn_copied_text_into_corroboration(client):
    body = payload(SCENARIOS[0])
    original = client.post("/reports", json=body).json()
    duplicate = client.post("/reports", json={
        **body, "text": body["text"] + " Please.", "category": "other",
        "url": "https://different-controlled.example/form",
    }).json()
    assert original["id"] != duplicate["id"]
    assert client.get("/reports/" + original["id"]).json()["risk"] == original["risk"]
    assert duplicate["campaign_id"] is None
    assert client.get("/graph").json()["edges"] == []
