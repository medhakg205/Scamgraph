from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app import pipeline, ratelimit
from app.extraction import extract_indicators, normalize_url
from app.integrations.graph_builder import build_graph
from app.integrations.url_analysis import analyze_url
from main import app
from role_b_detection import detect_behaviour, score_report


def submit(client, text, url=None, category="other"):
    return client.post("/reports", json={"category": category, "text": text, "url": url})


def test_similarity_cannot_bridge_campaigns():
    reports = [
        {"id": rid, "category": "other", "indicators": {"payment_ids": [handle]}}
        for rid, handle in (("r1", "first@upi"), ("r2", "first@upi"),
                            ("r3", "second@upi"), ("r4", "second@upi"))
    ]
    graph = build_graph(reports, [{"source": "r2", "target": "r3", "similarity": 0.99}])
    assert len(graph["edges"]) == 2
    assert [c["report_ids"] for c in graph["campaigns"]] == [["r1", "r2"], ["r3", "r4"]]
    assert build_graph(reports[2:], [])["campaigns"][0]["id"] == graph["campaigns"][1]["id"]


def test_failed_rebuild_rolls_back_submission(client, monkeypatch):
    assert submit(client, "Existing report on a fictional notice").status_code == 201
    original_graph = client.get("/graph").json()
    original_reports = client.get("/reports").json()

    def fail(*args, **kwargs):
        raise RuntimeError("fictional internal error")

    monkeypatch.setattr(pipeline, "build_graph", fail)
    failing_client = TestClient(app, raise_server_exceptions=False)
    failed = submit(failing_client, "A second fictional notice")
    assert failed.status_code == 500
    assert failed.json()["error"] == {"code": "internal_error", "message": "Something went wrong on the server"}
    assert client.get("/reports").json() == original_reports
    assert client.get("/graph").json() == original_graph
    assert client.get("/health").json()["reports"] == 1


def test_anonymous_duplicates_are_stored_without_creating_corroboration(client):
    text = "Pay the registration fee urgently to repeat@upi to secure your position."
    first = submit(client, text, "https://fictional.example/apply").json()
    for phrasing in (text, text + " Please!", text.upper()):
        assert submit(client, phrasing, "https://fictional.example/apply").status_code == 201
    assert client.get("/health").json()["reports"] == 4
    assert client.get("/graph").json()["edges"] == []
    assert client.get("/graph").json()["campaigns"] == []
    assert client.get("/reports/" + first["id"]).json()["risk"] == first["risk"]


def test_campaign_size_does_not_add_risk():
    shared = {"payment_ids": ["fictional@upi"]}
    assert score_report({}, [], {"shared_indicators": shared, "report_count": 9}) == score_report(
        {}, [], {"shared_indicators": shared, "report_count": 2}
    )


def test_check_matches_resource_and_query_conservatively(client):
    assert submit(client, "Fictional credential request", "https://form.example/form?id=1").status_code == 201
    for target, known in (
        ("https://form.example/form?id=1#fragment", True),
        ("https://form.example/form?id=2", False),
        ("https://form.example/form", False),
        ("https://form.example/other", False),
    ):
        response = client.get("/check", params={"url": target})
        assert response.status_code == 200
        assert response.json()["known"] is known


@pytest.mark.parametrize("category", ["internship", "phishing", "rental", "payment", "event", "other"])
def test_all_categories_accept_valid_submission(client, category):
    response = submit(client, "Fictional test report", category=category)
    assert response.status_code == 201
    assert response.json()["category"] == category


@pytest.mark.parametrize("raw, expected", [
    (" HTTPS://User:Pass@ÜBER.example:443/A%2Fb?q=Case#part ", "https://xn--ber-goa.example/A%2Fb?q=Case"),
    ("http://EXAMPLE.example:8080/a/", "http://example.example:8080/a/"),
    ("www.example.example/", "http://www.example.example"),
    ("https://example.example/a?q=x!", "https://example.example/a?q=x!"),
    ("ftp://example.example/resource", None),
    ("https://example..example", None),
    ("http://example.example:70000", None),
    ("http://bad host.example", None),
])
def test_canonical_url(raw, expected):
    assert normalize_url(raw) == expected


def test_report_rejects_invalid_optional_url(client):
    assert submit(client, "Fictional report", "ftp://fictional.example").status_code == 422
    assert client.get("/health").json()["reports"] == 0


def test_indicators_ignore_unrelated_numbers_and_urls():
    report = extract_indicators(
        "Call +91 (90000) 11111 or 090000-11111. Invoice 1234567890. "
        "Paid INR 1234567890. https://host.example/1234567890?to=inside@upi "
        "Mail HELP@SITE.EXAMPLE or pay Name@UPI."
    )
    assert report["phones"] == ["+919000011111"]
    assert report["emails"] == ["help@site.example"]
    assert report["payment_ids"] == ["name@upi"]


@pytest.mark.parametrize("text", [
    "Never share your OTP.",
    "We will never ask for your password.",
    "No registration fee is required.",
    "Please pay your normal rent invoice.",
    "Security awareness training explains why scammers ask you to pay an upfront fee.",
    "The official public event registration fee is listed on the organizer's schedule.",
    "Never share an OTP; they asked me to send a registration fee.",
])
def test_security_advice_is_not_a_scam_request(text):
    expected = ["upfront_fee"] if "they asked" in text else []
    assert detect_behaviour(text)["indicators"] == expected


def test_reputable_hostname_does_not_bypass_structural_analysis():
    result = analyze_url("http://github.com/login/verify/account")
    assert result["score"] > 0
    assert result["reasons"]


def test_cors_and_http_rate_limit(client, monkeypatch):
    monkeypatch.setattr(ratelimit, "limiter", ratelimit.RateLimiter(1, 60))
    headers = {"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
               "Access-Control-Request-Headers": "Content-Type"}
    assert client.options("/reports", headers=headers).status_code == 200
    assert client.options("/reports", headers={**headers, "Origin": "https://other.example"}).status_code == 400
    assert submit(client, "First fictional report").status_code == 201
    limited = submit(client, "Second fictional report")
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "rate_limited"


def test_concurrent_submissions_are_committed_as_complete_snapshots(client):
    texts = ["First fictional request asking for a booking fee",
             "Other fictional detail about a reported internship"]
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda text: submit(client, text), texts))
    assert all(r.status_code == 201 for r in responses)
    listed = {r["id"]: r for r in client.get("/reports").json()}
    nodes = {n["id"]: n for n in client.get("/graph").json()["nodes"]}
    assert len(listed) == len(nodes) == 2
    assert all(listed[i]["risk"] == n["risk"] for i, n in nodes.items())

@pytest.mark.parametrize("text, expected", [
    ("Pay the registration fee before your interview.", "upfront_fee"),
    ("Send 5000 rupees to get shortlisted for interview.", "upfront_fee"),
    ("Please send a refundable deposit to reserve the listing.", "upfront_fee"),
    ("Please send your OTP to confirm the transfer.", "otp_request"),
    ("Provide your password to unlock the account.", "credential_request"),
    ("Guaranteed job placement if you pay the registration fee.", "guaranteed_offer"),
    ("Pay using gift cards to complete your booking.", "suspicious_payment_method"),
    ("Upload your passport to verify your identity.", "sensitive_personal_data"),
    ("Pay immediately or your account will be suspended.", "coercive_threat"),
])
def test_synthetic_positive_behaviour(text, expected):
    assert expected in detect_behaviour(text)["indicators"]


@pytest.mark.parametrize("url, clue", [
    ("http://192.0.2.1/a", "IP address"),
    ("https://a.b.c.d.e.f.example/", "subdomains"),
    ("https://paypa1-secure.example/", "resembles"),
    ("https://xn--ber-goa.example/", "punycode"),
    ("https://user:pass@site.example/", "user information"),
    ("https://ordinary.example/verify/bank", "lure terms"),
    ("https://ordinary.example/a/b/c/d/e/f/g/h/i/j", "complex path"),
])
def test_structural_findings_for_reserved_targets(url, clue):
    assert any(clue in reason for reason in analyze_url(url)["reasons"])


@pytest.mark.parametrize("value", [-1, float("inf"), float("nan"), 1000])
def test_score_bounds_for_invalid_or_excessive_evidence(value):
    result = score_report({"score": value}, [{"similarity": 1}],
                          {"report_count": 100}, {"score": value})
    assert 0 <= result["score"] <= 69
    assert result["level"] == ("suspicious" if result["score"] >= 40 else "low")



@pytest.mark.parametrize("text, status", [
    ("    ", 422), ("abcd", 422), ("abcde", 201),
    ("x" * 5000, 201), ("x" * 5001, 422),
])
def test_report_length_boundaries(client, text, status):
    response = submit(client, text)
    assert response.status_code == status
    if status == 201:
        assert response.json()["created_at"].endswith("Z")
    else:
        assert response.json()["error"]["code"] == "validation_error"


def test_seed_does_not_duplicate_after_restart(monkeypatch, tmp_path):
    from app import config

    monkeypatch.setattr(config, "DB_PATH", str(tmp_path / "isolated-seed.db"))
    monkeypatch.setattr(config, "SEED_ON_EMPTY", True)
    with TestClient(app) as first:
        reports = first.get("/reports").json()
        graph = first.get("/graph").json()
        assert len(reports) == first.get("/health").json()["reports"] == 10
    with TestClient(app) as restarted:
        assert restarted.get("/reports").json() == reports
        assert restarted.get("/graph").json() == graph
