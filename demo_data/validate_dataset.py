"""Check the Role C demo fixture locally without contacting any indicators."""

import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

DIRECTORY = Path(__file__).resolve().parent
REPORT_FIELDS = {"id", "category", "text", "indicators", "risk", "campaign_id", "created_at"}
INDICATOR_FIELDS = {"urls", "phones", "emails", "payment_ids"}
CATEGORIES = {
    "internship", "rental_advertisement", "event_registration", "phishing_message",
    "scholarship", "fraudulent_payment_request", "job_offer", "marketplace_scam",
}
PENDING_RISK = {
    "score": 0,
    "level": "unknown",
    "reasons": ["Simulated report. Risk scoring pending."],
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_json(filename):
    return json.loads((DIRECTORY / filename).read_text(encoding="utf-8"))


def check_indicator(kind, value):
    if kind == "urls":
        url = urlsplit(value)
        require(
            url.scheme == "https"
            and re.fullmatch(r"[a-z0-9-]+\.example", url.netloc)
            and re.fullmatch(r"/[a-z0-9-]+", url.path)
            and not url.query and not url.fragment,
            f"URL outside the demo namespace: {value}",
        )
        return
    patterns = {
        "phones": r"\+910000000[0-9]{3}",
        "emails": r"[a-z0-9-]+@demo-mail\.example",
        "payment_ids": r"[a-z0-9-]+@demo-pay\.example",
    }
    require(re.fullmatch(patterns[kind], value), f"Non-demo {kind} indicator: {value}")


def check_reports(reports):
    require(isinstance(reports, list) and len(reports) == 26, "Expected 26 reports")
    ids = set()
    categories = set()
    owners = defaultdict(set)
    for report in reports:
        require(isinstance(report, dict) and report.keys() == REPORT_FIELDS,
                "A report does not match the handoff fields")
        report_id = report["id"]
        require(isinstance(report_id, str) and re.fullmatch(r"r[1-9][0-9]*", report_id)
                and report_id not in ids, f"Invalid or duplicate report ID: {report_id}")
        ids.add(report_id)
        categories.add(report["category"])
        require(isinstance(report["text"], str) and report["text"].strip(),
                f"{report_id} needs report text")
        require(report["campaign_id"] is None, f"{report_id} leaks a campaign assignment")
        require(report["risk"] == PENDING_RISK and type(report["risk"]["score"]) is int,
                f"{report_id} needs pending risk values")
        datetime.strptime(report["created_at"], "%Y-%m-%dT%H:%M:%SZ")
        indicators = report["indicators"]
        require(isinstance(indicators, dict) and indicators.keys() == INDICATOR_FIELDS,
                f"{report_id} has incorrect indicator fields")
        for kind, values in indicators.items():
            require(isinstance(values, list) and all(isinstance(v, str) for v in values)
                    and len(values) == len(set(values)), f"{report_id} has invalid {kind}")
            for value in values:
                check_indicator(kind, value)
                owners[kind, value].add(report_id)
    require(categories == CATEGORIES, "Expected all eight demo categories")
    return ids, owners


def check_expected(expected, report_ids, owners):
    require(expected.keys() == {"campaigns", "unrelated_report_ids"},
            "Incorrect ground-truth fields")
    campaigns = expected["campaigns"]
    require(isinstance(campaigns, dict) and len(campaigns) == 3, "Expected three campaigns")
    assigned = set()
    for name, members in campaigns.items():
        require(isinstance(members, list) and len(members) == len(set(members)) == 7,
                f"{name} must contain seven distinct report IDs")
        require(not assigned.intersection(members), f"{name} overlaps another campaign")
        assigned.update(members)
    unrelated = expected["unrelated_report_ids"]
    require(isinstance(unrelated, list) and len(unrelated) == len(set(unrelated)) == 5,
            "Expected five distinct unrelated IDs")
    require(not assigned.intersection(unrelated), "An unrelated ID belongs to a campaign")
    require(assigned.union(unrelated) == report_ids,
            "Ground truth must cover every report ID exactly once")
    groups = [set(members) for members in campaigns.values()]
    for indicator, matching_ids in owners.items():
        if len(matching_ids) > 1:
            require(any(matching_ids <= group for group in groups),
                    f"Exact indicator {indicator} links across expected groups")


def main():
    try:
        report_ids, owners = check_reports(read_json("reports.json"))
        check_expected(read_json("expected_campaigns.json"), report_ids, owners)
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        raise SystemExit(f"Dataset validation failed: {error}") from None
    print("Dataset validation passed: 26 reports, 3 campaigns of 7, 5 unrelated reports.")


if __name__ == "__main__":
    main()
