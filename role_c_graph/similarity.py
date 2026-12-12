"""Adapt Role B wording matches to the proposed Role C graph input."""

from collections.abc import Mapping

from role_b_detection import analysis


def normalize_similarity_links(links, report_ids, *, threshold=None):
    """Keep the strongest valid match per undirected graph pair."""
    if not isinstance(links, (list, tuple)):
        return []

    if threshold is None:
        threshold = analysis.SIMILARITY_THRESHOLD
    known_ids = set(report_ids)
    best_by_pair = {}
    for link in links:
        if not isinstance(link, dict):
            continue
        source = link.get("source")
        target = link.get("target")
        score = link.get("similarity")
        if (
            not isinstance(source, (str, int))
            or isinstance(source, bool)
            or not isinstance(target, (str, int))
            or isinstance(target, bool)
            or source == target
            or source not in known_ids
            or target not in known_ids
            or not isinstance(score, (int, float))
            or isinstance(score, bool)
            or not threshold <= score <= 1
        ):
            continue

        pair = frozenset((source, target))
        if pair not in best_by_pair or score > best_by_pair[pair]["similarity"]:
            best_by_pair[pair] = {"source": source, "target": target, "similarity": score}
    return list(best_by_pair.values())


def similarity_links_from_matches(matches_by_source, report_ids):
    """Convert a mapping of source report IDs to Role B result lists."""
    if not isinstance(matches_by_source, Mapping):
        return []

    links = [
        {"source": source, "target": match.get("report_id"), "similarity": match.get("similarity")}
        for source, matches in matches_by_source.items()
        if isinstance(matches, (list, tuple))
        for match in matches
        if isinstance(match, dict)
    ]
    return normalize_similarity_links(links, report_ids)


def find_graph_similarity_links(reports):
    """Use Role B to compare each report with the remaining reports once."""
    reports = list(reports)
    matches_by_source = {
        report["id"]: analysis.find_similar(report, reports[index + 1:])
        for index, report in enumerate(reports[:-1])
    }
    return similarity_links_from_matches(matches_by_source, (report["id"] for report in reports))
