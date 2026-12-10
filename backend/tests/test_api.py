from app.ratelimit import RateLimiter
from app.utils import level_for


def post(client, category, text, url=None):
    body = {"category": category, "text": text}
    if url:
        body["url"] = url
    return client.post("/reports", json=body)


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_create_report_shape(client):
    r = post(client, "internship", "Pay Rs 1500 fee. Call +91 90000 11111 or visit https://apply-intern.example/x")
    assert r.status_code == 201
    body = r.json()
    assert body["id"] == "r1"
    assert set(body) == {"id", "category", "text", "indicators", "risk", "campaign_id", "created_at"}
    assert body["indicators"]["phones"] == ["+919000011111"]
    assert set(body["risk"]) == {"score", "level", "reasons"}


def test_shared_phone_links_reports_into_campaign(client):
    post(client, "internship", "Fake internship fee, call +91 90000 11111")
    r2 = post(client, "event", "Workshop payment demanded, helpline 90000 11111").json()
    assert r2["campaign_id"] == "c-r1"
    graph = client.get("/graph").json()
    assert len(graph["nodes"]) == 2
    assert graph["edges"][0]["reason"].startswith("Shared phone number: +919000011111")
    assert graph["campaigns"][0]["report_count"] == 2
    assert client.get("/reports/r1").json()["campaign_id"] == "c-r1"


def test_shortener_does_not_link_reports(client):
    post(client, "phishing", "Click http://bit.ly/aaa to claim your prize")
    post(client, "rental", "Deposit needed, details at http://bit.ly/bbb")
    assert client.get("/graph").json()["edges"] == []


def test_single_report_never_dangerous(client):
    r = post(client, "phishing", "Verify your bank KYC at http://secure-bank-kyc-verify.xyz/login").json()
    assert r["risk"]["level"] != "dangerous"
    assert r["risk"]["score"] <= 69


def test_not_found_uses_error_format(client):
    r = client.get("/reports/r99")
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "not_found", "message": "Report r99 not found"}}


def test_validation_error_format(client):
    r = client.post("/reports", json={"category": "nonsense", "text": "hi"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation_error"


def test_list_reports(client):
    post(client, "other", "Something suspicious happened here")
    assert len(client.get("/reports").json()) == 1


def test_check_unknown_url(client):
    r = client.get("/check", params={"url": "http://totally-new-login-verify.xyz/account"})
    body = r.json()
    assert r.status_code == 200
    assert body["known"] is False
    assert body["level"] in ("low", "suspicious", "dangerous")
    assert body["reasons"]


def test_check_known_url(client):
    post(client, "phishing", "Fake KYC page http://secure-bank-kyc-verify.example/login")
    post(client, "phishing", "Same fake page again http://secure-bank-kyc-verify.example/login asked OTP")
    body = client.get("/check", params={"url": "http://secure-bank-kyc-verify.example/login"}).json()
    assert body["known"] is True
    assert body["reasons"][0].startswith("Matched 2 stored report")


def test_check_invalid_url(client):
    r = client.get("/check", params={"url": "not a url"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_url"


def test_rate_limiter():
    limiter = RateLimiter(limit=2, window_seconds=60)
    assert limiter.allow("a") and limiter.allow("a")
    assert not limiter.allow("a")
    assert limiter.allow("b")


def test_graph_node_risk_shape_and_payment_identifier_edge(client):
    post(client, "internship", "Pay registration fee to demohr@upi", url="https://controlled.fake-demo.example/intern")
    post(client, "event", "Pay booking fee to demohr@upi")
    post(client, "payment", "Urgent transfer to demohr@upi today to hold your seat")
    graph = client.get("/graph").json()
    assert len(graph["campaigns"]) == 1
    assert graph["campaigns"][0]["report_count"] == 3
    assert any("Shared payment identifier: demohr@upi" in e["reason"] for e in graph["edges"])
    for node in graph["nodes"]:
        assert isinstance(node["risk"], dict)
        assert set(node["risk"]) == {"score", "level", "reasons"}
        assert 25 <= node["risk"]["score"] <= 69
        assert node["risk"]["level"] == level_for(node["risk"]["score"])
    checked = client.get("/check", params={"url": "https://controlled.fake-demo.example/intern"}).json()
    assert checked["known"] is True
    assert checked["score"] == graph["nodes"][0]["risk"]["score"]
    assert checked["level"] == level_for(checked["score"])


def test_check_shared_service_requires_exact_url(client):
    post(client, "phishing", "Click http://bit.ly/scam123 to claim prize")
    other = client.get("/check", params={"url": "http://bit.ly/different"}).json()
    assert other["known"] is False
    same = client.get("/check", params={"url": "http://bit.ly/scam123"}).json()
    assert same["known"] is True

