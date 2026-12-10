"""Role B risk scoring (URL + behaviour + similarity + campaign evidence) wired into the backend."""
from role_b_detection import score_report as _role_b_score_report


def score_report(url_result, similar_links, campaign, behaviour_result=None) -> dict:
    normalized_links = []
    for link in similar_links or []:
        if not isinstance(link, dict):
            continue
        peer = link.get("report_id") or link.get("source") or link.get("target")
        if peer is not None and "similarity" in link:
            normalized_links.append({"report_id": peer, "similarity": link["similarity"]})
    return _role_b_score_report(url_result, normalized_links, campaign, behaviour_result=behaviour_result)
