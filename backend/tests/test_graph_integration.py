import json
from pathlib import Path

from app import config, database, pipeline
from app.integrations.graph_builder import build_graph
from app.integrations.scoring import score_report


DEMO_DATA = Path(__file__).resolve().parents[2] / "demo_data"
CATEGORY_MAP = {
    "internship": "internship",
    "phishing_message": "phishing",
    "rental_advertisement": "rental",
    "fraudulent_payment_request": "payment",
    "event_registration": "event",
    "job_offer": "other",
    "scholarship": "other",
    "marketplace_scam": "other",
}


def mock_similarity(monkeypatch, scores):
    def find_similar(report, others):
        matches = []
        for other in others:
            pair = frozenset((report["id"], other["id"]))
            if pair in scores and scores[pair] >= config.SIMILARITY_THRESHOLD:
                matches.append({"report_id": other["id"], "similarity": scores[pair]})
        return matches

    monkeypatch.setattr(pipeline, "find_similar", find_similar)


def submit(client, category, text):
    response = client.post("/reports", json={"category": category, "text": text})
    assert response.status_code == 201, response.text
    return response.json()


def test_wording_bridge_leaves_campaigns_separate_and_persists_membership(client, monkeypatch):
    monkeypatch.setattr(config, "SEED_ON_EMPTY", True)
    mock_similarity(monkeypatch, {frozenset(("r11", "r12")): 0.9122})
    assert pipeline.seed_if_empty() == 10

    wording = "Fictional QA control message. The blue folder is beside the wooden bench. Reference contact:"
    first = submit(client, "internship", f"{wording} +91 90000 11111.")
    second = submit(client, "rental", f"{wording} owner.rentals@mailbox.example.")

    graph = client.get("/graph").json()
    assert len(graph["nodes"]) == 12
    assert len(graph["edges"]) == 10
    assert {c["id"]: c["report_ids"] for c in graph["campaigns"]} == {
        "c1": ["r1", "r2", "r3", "r4", "r11"],
        "c2": ["r5", "r6", "r10", "r12"],
        "c3": ["r7", "r8"],
    }
    assert [first["id"], second["id"]] == ["r11", "r12"]
    assert [first["campaign_id"], second["campaign_id"]] == ["c1", "c2"]
    assert ("r11", "r12") not in {(e["source"], e["target"]) for e in graph["edges"]}
    assert any("reports contributed" in reason for reason in second["risk"]["reasons"])

    reports = {r["id"]: r for r in client.get("/reports").json()}
    for node in graph["nodes"]:
        report = reports[node["id"]]
        assert (node["campaign_id"], node["risk"]) == (report["campaign_id"], report["risk"])
        assert client.get(f"/reports/{node['id']}").json() == report
    assert reports["r9"]["campaign_id"] is None


def test_annotated_edge_keeps_api_shape_and_only_exact_evidence_counts_as_exact(client, monkeypatch):
    mock_similarity(monkeypatch, {})
    submit(client, "internship", "Fictional phone test: +91 90000 11111.")
    submit(client, "event", "Synthetic callback number: +91 90000 11111.")
    baseline = client.get("/graph").json()["edges"][0]
    assert baseline["weight"] == 1

    mock_similarity(monkeypatch, {frozenset(("r1", "r2")): 0.91})
    pipeline.rebuild_all()
    graph = client.get("/graph").json()
    assert graph["campaigns"] == [{
        "id": "c1", "label": "Campaign c1: internship, event (2 reports)",
        "report_ids": ["r1", "r2"], "report_count": 2,
    }]
    assert graph["edges"] == [{
        "source": "r1", "target": "r2",
        "reason": "Shared phone number: +919000011111; Supporting wording similarity (score 0.91)",
        "weight": 2,
    }]
    edge = graph["edges"][0]
    assert score_report(None, [], edge) == score_report(None, [], baseline)
    wording_reason = edge["reason"].split("; ", 1)[1]
    assert score_report(None, [], {"reason": wording_reason}) == score_report(None, [], None)

    report = client.get("/reports/r1").json()
    assert graph["nodes"][0] == {
        "id": "r1", "type": "report", "label": "internship \u00b7 r1",
        "risk": report["risk"], "category": "internship", "campaign_id": "c1",
    }


def test_backend_similarity_threshold_controls_annotations(monkeypatch):
    reports = [
        {"id": report_id, "category": "other", "indicators": {"phones": ["+910000000001"]}}
        for report_id in ("r2", "r10")
    ]
    link = {"source": "r10", "target": "r2", "similarity": 0.75}

    monkeypatch.setattr(config, "SIMILARITY_THRESHOLD", 0.75)
    accepted = build_graph(reports, [link])
    monkeypatch.setattr(config, "SIMILARITY_THRESHOLD", 0.76)
    rejected = build_graph(reports, [link])

    assert accepted["campaigns"] == rejected["campaigns"]
    assert accepted["campaigns"][0]["report_ids"] == ["r2", "r10"]
    assert accepted["edges"][0]["reason"].endswith("Supporting wording similarity (score 0.75)")
    assert accepted["edges"][0]["weight"] == 2
    assert rejected["edges"][0]["weight"] == 1


def test_structured_fixture_retains_all_expected_edges_campaigns_and_isolates(client, monkeypatch):
    reports = json.loads((DEMO_DATA / "reports.json").read_text(encoding="utf-8"))
    expected = json.loads((DEMO_DATA / "expected_campaigns.json").read_text(encoding="utf-8"))
    mock_similarity(monkeypatch, {
        frozenset(("r1", "r26")): 0.92,
        frozenset(("r15", "r22")): 0.94,
        frozenset(("r17", "r18")): 0.91,
    })
    for report in reports:
        assert database.insert_report(
            CATEGORY_MAP[report["category"]], report["text"], report["indicators"],
            pipeline.analyze_urls(report["indicators"]["urls"]), report["created_at"],
        ) == report["id"]

    pipeline.rebuild_all()
    graph = client.get("/graph").json()
    assert len(graph["nodes"]) == 26
    assert len(graph["edges"]) == 30
    assert [c["report_count"] for c in graph["campaigns"]] == [7, 7, 7]
    assert {c["id"]: c["report_ids"] for c in graph["campaigns"]} == expected["campaigns"]
    connected = {edge[key] for edge in graph["edges"] for key in ("source", "target")}
    assert {node["id"] for node in graph["nodes"]} - connected == set(expected["unrelated_report_ids"])
    assert {r["id"]: r["indicators"] for r in client.get("/reports").json()} == {
        report["id"]: report["indicators"] for report in reports
    }
    annotated = [edge for edge in graph["edges"] if "Supporting wording similarity" in edge["reason"]]
    assert [(edge["source"], edge["target"], edge["weight"]) for edge in annotated] == [("r17", "r18", 2)]
