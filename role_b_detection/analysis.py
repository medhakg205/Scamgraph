"""Local, explainable detection helpers for ScamGraph Role B."""

from difflib import SequenceMatcher
import ipaddress
import math
import re
import warnings
from urllib.parse import urlsplit


SIMILARITY_THRESHOLD = 0.78
DEFAULT_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
SCORING_WEIGHTS = {
    "url_max": 30,
    "behaviour_max": 35,
    "similarity_max": 8,
    "shared_phone": 24,
    "shared_payment_id": 25,
    "shared_email": 10,
    "shared_url": 10,
    "corroborated_score_cap": 100,
    "uncorroborated_score_cap": 69,
}

_SHORTENERS = {
    "bit.ly", "cutt.ly", "goo.gl", "is.gd", "ow.ly", "rebrand.ly",
    "t.co", "tinyurl.com",
}
_SUSPICIOUS_TLDS = {"xyz", "top", "click", "work", "loan", "online", "site", "icu", "buzz", "cfd"}
_URL_LURE_KEYWORDS = (
    "login", "verify", "kyc", "bank", "secure", "account", "update", "pay",
    "free", "offer", "intern", "claim", "reward", "prize", "refund", "wallet",
    "confirm", "deposit", "otp",
)
_BRAND_TOKENS = (
    "amazon", "apple", "facebook", "google", "instagram", "microsoft",
    "netflix", "paypal", "whatsapp",
)
_MODEL_CACHE = {}
_MODEL_FAILURES = {}
_EMBEDDING_CACHE = {}


def _level(score):
    if score >= 70:
        return "dangerous"
    if score >= 40:
        return "suspicious"
    return "low"


def analyze_url(url):
    """Score URL structure locally; this function never requests the URL.

    The findings are structural heuristics, not verified reputation results.
    """
    raw_url = url if isinstance(url, str) else ""
    candidate = raw_url.strip()
    findings = []
    score = 0

    def add(points, reason):
        nonlocal score
        if reason not in findings:
            findings.append(reason)
            score += points

    if not candidate:
        return {"url": raw_url, "score": 0, "level": "low", "reasons": ["No URL was supplied."]}

    try:
        parsed = urlsplit(candidate)
        hostname = parsed.hostname
        parsed.port
    except ValueError:
        parsed = None
        hostname = None
        add(25, "The URL is malformed or contains an invalid port.")

    if parsed is not None:
        scheme = parsed.scheme.lower()
        if scheme not in {"http", "https"}:
            add(25, "The URL uses a non-web or unusual scheme.")
        elif scheme == "http" and parsed.netloc and hostname:
            add(12, "The URL uses unencrypted HTTP instead of HTTPS.")
        if not parsed.scheme or not parsed.netloc or not hostname:
            add(25, "The URL is malformed or has no hostname.")
        if any(character.isspace() for character in candidate):
            add(10, "The URL contains unescaped whitespace.")
        if parsed.username is not None or parsed.password is not None or "@" in parsed.netloc:
            add(18, "The URL contains user information that can obscure its destination.")

        if hostname:
            normalized_host = hostname.rstrip(".").lower()
            try:
                ipaddress.ip_address(normalized_host)
            except ValueError:
                pass
            else:
                add(25, "The URL uses an IP address instead of a hostname.")

            labels = normalized_host.split(".")
            if len(labels) > 5:
                add(15, "The hostname has an unusually large number of subdomains.")
            if len(normalized_host) > 50 or any(len(label) > 30 for label in labels):
                add(10, "The hostname is unusually long.")
            if normalized_host.startswith("xn--") or ".xn--" in normalized_host:
                add(18, "The hostname contains an internationalized punycode label.")
            if any(ord(character) > 127 for character in normalized_host):
                add(15, "The hostname contains non-ASCII characters that may be hard to distinguish.")
            if re.search(r"%[0-9a-f]{2}", parsed.netloc, re.IGNORECASE):
                add(20, "The hostname contains percent-encoded characters.")
            if normalized_host.count("-") >= 2:
                add(8, "The hostname contains multiple hyphens.")
            tld = labels[-1] if len(labels) > 1 else ""
            if tld in _SUSPICIOUS_TLDS:
                add(15, f"Domain ends in .{tld}, a TLD common in throwaway scam sites.")

            for index, label in enumerate(labels[:-1]):
                normalized_label = label.translate(str.maketrans({"0": "o", "1": "l", "3": "e", "5": "s"}))
                for brand in _BRAND_TOKENS:
                    looks_like_brand = (
                        (brand in normalized_label and normalized_label != brand)
                        or (
                            normalized_label != brand
                            and SequenceMatcher(None, brand, normalized_label).ratio() >= 0.84
                        )
                        or (normalized_label == brand and index < len(labels) - 2)
                    )
                    if looks_like_brand:
                        add(18, "A hostname label resembles a well-known brand; verify the registered domain.")
                        break
                if findings and findings[-1].startswith("A hostname label resembles"):
                    break

            if normalized_host in _SHORTENERS:
                add(10, "The URL uses a link-shortening service; its destination is unverified.")
            else:
                lure_hits = [
                    kw for kw in _URL_LURE_KEYWORDS
                    if kw in f"{normalized_host}{parsed.path}".lower()
                ]
                if lure_hits:
                    add(
                        min(10 * len(lure_hits), 25),
                        "The URL contains high-risk lure terms: " + ", ".join(lure_hits[:4]) + ".",
                    )

        encoded_separators = re.search(r"%(?:2f|5c|2e|40|00)", candidate, re.IGNORECASE)
        if encoded_separators or len(re.findall(r"%[0-9a-f]{2}", candidate, re.IGNORECASE)) >= 3:
            add(15, "The URL uses substantial or delimiter-like percent encoding.")
        if candidate.count("/") > 8 or "\\" in candidate:
            add(10, "The URL has an unusually complex path structure.")

    if not findings:
        findings.append("No notable structural URL heuristic was detected; reputation was not checked.")
    bounded_score = max(0, min(100, score))
    return {"url": raw_url, "score": bounded_score, "level": _level(bounded_score), "reasons": findings}


_BEHAVIOUR_PATTERNS = (
    (
        "upfront_fee",
        28,
        re.compile(
            r"\b(?:pay|send|transfer|asked for|requests?|requires?|demand(?:s|ed)?|"
            r"must pay|told me to pay)\b.{0,60}\b"
            r"(?:registration fee|processing fee|application fee|reservation fee|interview fee|"
            r"training fee|onboarding fee|booking fee|confirmation fee|verification fee|"
            r"refundable deposit|advance deposit|upfront fee|activation fee|holding deposit|"
            r"security deposit|refundable registration fee)\b"
            r"|\b(?:pay|transfer)\s+(?:to\s+(?:activate|reserve|release|confirm|hold)|"
            r"for\s+mandatory\s+onboarding)\b"
            r"|\b(?:pay|send|transfer)\s+(?:(?:rs\.?|inr|usd)\s*|[₹$]\s*)?\d[\d,]*"
            r"(?:\s+(?:rupees|dollars))?\s+to\s+(?:get|be)\s+(?:shortlisted|selected|hired)\b",
            re.IGNORECASE,
        ),
        "Requests an upfront, deposit, or registration-related fee.",
    ),
    (
        "advance_fee",
        44,
        re.compile(
            r"\b(?:pay|send|transfer|deposit|provide)\b.{0,110}\b"
            r"(?:to|before (?:you (?:can|will) )?)\s+(?:receive|release|unlock|collect|claim|access)\b"
            r".{0,45}\b(?:funds?|money|payment|scholarship|grant|refund|prize|payout)\b"
            r"|\b(?:pay|send|transfer|deposit)\b.{0,45}\b"
            r"(?:refundable verification (?:amount|fee|payment)|scholarship release fee)\b",
            re.I,
        ),
        "Requests an advance payment to release money or verify eligibility.",
    ),
    (
        "time_pressure",
        10,
        re.compile(r"\b(?:within|in)\s+\d+\s+(?:minutes?|hours?)\b|"
                   r"\b(?:act now|immediately|final warning|last chance)\b", re.I),
        "Uses a short deadline or immediate pressure.",
    ),
    (
        "urgent_payment",
        14,
        re.compile(
            r"\b(?:urgent(?:ly)?|immediately|asap|act\s+now|within\s+\d+\s+"
            r"(?:minutes?|hours?|days?)|today)\b.{0,80}\b(?:pay|payment|transfer|"
            r"deposit|fee|send\s+(?:money|funds))\b|\b(?:pay|payment|transfer|deposit|fee)\b"
            r".{0,80}\b(?:urgent(?:ly)?|immediately|asap|act\s+now|within\s+\d+\s+"
            r"(?:minutes?|hours?|days?)|today)\b",
            re.IGNORECASE,
        ),
        "Combines time pressure with a request to send money.",
    ),
    (
        "otp_request",
        28,
        re.compile(
            r"\b(?:share|send|provide|tell|reply\s+with|forward|give|enter|submit|disclose|read\s+out|ask(?:ed)?(?:\s+me)?\s+for)\b"
            r".{0,45}\b(?:otp|one[- ]time\s+(?:password|code)|verification\s+code)\b",
            re.IGNORECASE,
        ),
        "Requests a one-time password or verification code.",
    ),
    (
        "credential_request",
        30,
        re.compile(
            r"\b(?:share|send|provide|tell|enter|submit|disclose|reply\s+with|give|ask(?:ed)?(?:\s+me)?\s+for)\b"
            r".{0,55}\b(?:password|credentials|bank(?:ing)?\s+(?:details|information|credentials)|account\s+(?:number|details)|card\s+details|"
            r"cvv|pin)\b",
            re.IGNORECASE,
        ),
        "Requests a password or banking/card credential.",
    ),
    (
        "guaranteed_offer",
        16,
        re.compile(
            r"\b(?:guaranteed\s+(?:jobs?|employment|placements?|rewards?|prizes?|returns?)|"
            r"(?:jobs?|employment|placements?|rewards?|prizes?)\s+are?\s+guaranteed)\b",
            re.IGNORECASE,
        ),
        "Promises a guaranteed job, placement, reward, or prize.",
    ),
    (
        "suspicious_payment_method",
        20,
        re.compile(
            r"\b(?:gift\s+cards?|cryptocurrency|bitcoin|wire\s+transfer|friends\s+and\s+family)\b"
            r".{0,45}\b(?:pay|payment|send|transfer|deposit)\b|\b(?:pay|send|transfer)\b"
            r".{0,45}\b(?:gift\s+cards?|cryptocurrency|bitcoin|personal\s+wallet|"
            r"friends\s+and\s+family)\b",
            re.IGNORECASE,
        ),
        "Directs payment through an unusually hard-to-reverse method.",
    ),
    (
        "sensitive_personal_data",
        20,
        re.compile(
            r"\b(?:send|share|provide|upload|submit|give|ask(?:ed)?(?:\s+me)?\s+for)\b.{0,55}\b(?:social\s+security\s+"
            r"number|national\s+id|passport|date\s+of\s+birth|full\s+address|"
            r"identity\s+documents?|aadhaar(?:\s+number)?|pan\s+card)\b",
            re.IGNORECASE,
        ),
        "Requests sensitive personal or identity information.",
    ),
    (
        "coercive_threat",
        16,
        re.compile(
            r"\b(?:(?:pay|send|transfer|provide|complete)\b.{0,40}\b(?:or|otherwise)\b.{0,60}\b"
            r"(?:account|job|reservation|application|seat)\b.{0,30}\b(?:suspended|cancelled|terminated|frozen|blocked|lose)|"
            r"unless\s+(?:you|i)\s+(?:pay|send|transfer|provide|complete)|(?:account|job|reservation|"
            r"application)\s+(?:will\s+be|is\s+being|has\s+been)\s+(?:suspended|cancelled|terminated|frozen|blocked)|"
            r"we\s+will\s+(?:report|arrest|prosecute))\b",
            re.IGNORECASE,
        ),
        "Uses a threat or coercive consequence to demand action.",
    ),
)


def detect_behaviour(text):
    """Return contextual scam-behaviour indicators found in report text."""
    content = text if isinstance(text, str) else ""
    indicators = []
    reasons = []
    score = 0
    clauses = re.split(r"[;\n]+|[.!?]+(?=\s|$)|,?\s+\b(?:but|however|yet)\b", content)
    for name, points, pattern, reason in _BEHAVIOUR_PATTERNS:
        for clause in clauses:
            if re.match(r"\s*(?:security awareness|training material|educational example)\b.{0,50}"
                        r"\b(?:explains|describes|discusses)\b", clause, re.I):
                continue
            for match in pattern.finditer(clause):
                prefix = clause[:match.start()]
                if re.search(r"\b(?:never|do not|does not|don’t|don't|doesn't|no|not|avoid)\b"
                             r"(?:\s+[\w’'-]+){0,6}\s*$", prefix, re.I):
                    continue
                if re.match(r"\s+(?:is|are|will be)\s+(?:not|never)\s+required", clause[match.end():], re.I):
                    continue
                if name == "upfront_fee" and re.match(
                    r"\s+(?:is|are)\s+(?:listed|published|posted)\b", clause[match.end():], re.I
                ):
                    continue
                indicators.append(name)
                reasons.append(reason)
                score += points
                break
            if name in indicators:
                break
    if "time_pressure" in indicators and (
        "urgent_payment" in indicators or not set(indicators) & {
            "otp_request", "credential_request", "coercive_threat", "upfront_fee",
            "advance_fee", "suspicious_payment_method", "sensitive_personal_data",
        }
    ):
        index = indicators.index("time_pressure")
        indicators.pop(index)
        reasons.pop(index)
        score -= 10
    if "advance_fee" in indicators and "upfront_fee" in indicators:
        index = indicators.index("upfront_fee")
        indicators.pop(index)
        reasons.pop(index)
        score -= 28
    if {"otp_request", "credential_request"} <= set(indicators):
        score -= 18  # One request for multiple secrets is overlapping evidence.
    payment_context = bool(re.search(r"\b(?:internship|job|interview|scholarship|grant|"
                                     r"funds|payout|reserved|registration|confirmation)\b", content, re.I))
    score = min(100, score)
    if not reasons:
        reasons.append("No targeted scam-behaviour pattern was detected.")
    return {"indicators": indicators, "score": score, "reasons": reasons,
            "payment_context": payment_context}


def _record_parts(record):
    if isinstance(record, str):
        return None, record.strip()
    if not isinstance(record, dict):
        return None, ""
    report_id = record.get("id", record.get("report_id"))
    text = record.get("text")
    return report_id, text.strip() if isinstance(text, str) else ""


def _load_transformer_model(model_name):
    if model_name in _MODEL_CACHE:
        return _MODEL_CACHE[model_name]
    if model_name in _MODEL_FAILURES:
        return None
    try:
        from sentence_transformers import SentenceTransformer

        model = SentenceTransformer(model_name)
    except Exception as error:
        _MODEL_FAILURES[model_name] = error
        return None
    _MODEL_CACHE[model_name] = model
    return model


def _fallback_similarity(left, right):
    """Lexical-only fallback; these scores are not Transformer embeddings."""
    left_tokens = set(re.findall(r"[a-z0-9]+", left.lower()))
    right_tokens = set(re.findall(r"[a-z0-9]+", right.lower()))
    if not left_tokens or not right_tokens:
        return 0.0
    overlap = len(left_tokens & right_tokens) / len(left_tokens | right_tokens)
    sequence = SequenceMatcher(None, left.lower(), right.lower()).ratio()
    return max(overlap, sequence)


def _encode_with_cache(model, model_name, texts):
    cache_key_prefix = id(model)
    uncached = [t for t in dict.fromkeys(texts) if (cache_key_prefix, model_name, t) not in _EMBEDDING_CACHE]
    if uncached:
        vectors = model.encode(uncached, normalize_embeddings=True)
        for text, vec in zip(uncached, vectors):
            _EMBEDDING_CACHE[(cache_key_prefix, model_name, text)] = (
                vec.tolist() if hasattr(vec, "tolist") else list(vec)
            )
    return [_EMBEDDING_CACHE[(cache_key_prefix, model_name, t)] for t in texts]


def find_similar(report, others, threshold=None, model_name=DEFAULT_MODEL_NAME):
    """Find similar report IDs with cosine similarity and a configurable threshold.

    The pretrained model is loaded on first non-empty comparison. If it cannot
    be loaded, lexical overlap is used with a RuntimeWarning; fallback values
    are not represented as Transformer embeddings.
    """
    if threshold is None:
        threshold = SIMILARITY_THRESHOLD
    if not 0 <= threshold <= 1:
        raise ValueError("threshold must be between 0 and 1")
    report_id, query = _record_parts(report)
    if not query:
        return []

    candidates = {}
    for candidate in others or []:
        candidate_id, text = _record_parts(candidate)
        if (
            not text
            or isinstance(candidate_id, bool)
            or not isinstance(candidate_id, (str, int))
            or candidate_id == report_id
        ):
            continue
        if candidate_id not in candidates:
            candidates[candidate_id] = text
    if not candidates:
        return []

    ids = list(candidates)
    texts = [candidates[cid] for cid in ids]
    model = _load_transformer_model(model_name)
    if model is not None:
        try:
            vectors = _encode_with_cache(model, model_name, [query, *texts])
            query_vector = vectors[0]
            similarities = [
                sum(a * b for a, b in zip(query_vector, candidate_vector))
                for candidate_vector in vectors[1:]
            ]
        except Exception as error:
            warnings.warn(
                f"Sentence Transformer comparison failed ({error}); using lexical-only fallback.",
                RuntimeWarning,
                stacklevel=2,
            )
            similarities = [_fallback_similarity(query, text) for text in texts]
    else:
        error = _MODEL_FAILURES.get(model_name)
        detail = f" ({error})" if error else ""
        warnings.warn(
            "Sentence Transformer model unavailable" + detail + "; using lexical-only fallback.",
            RuntimeWarning,
            stacklevel=2,
        )
        similarities = [_fallback_similarity(query, text) for text in texts]

    matches = []
    for candidate_id, similarity in zip(ids, similarities):
        bounded = max(-1.0, min(1.0, float(similarity)))
        if math.isfinite(bounded) and bounded >= threshold:
            matches.append({"report_id": candidate_id, "similarity": round(bounded, 4)})
    return sorted(matches, key=lambda match: (-match["similarity"], str(match["report_id"])))


def _similarity_evidence(similar_links):
    if not isinstance(similar_links, (list, tuple)):
        return 0.0
    distinct = {}
    for link in similar_links:
        if not isinstance(link, dict):
            continue
        report_id = link.get("report_id")
        similarity = link.get("similarity")
        if (
            isinstance(report_id, bool)
            or not isinstance(report_id, (str, int))
            or isinstance(similarity, bool)
        ):
            continue
        try:
            value = float(similarity)
        except (TypeError, ValueError):
            continue
        if math.isfinite(value) and SIMILARITY_THRESHOLD <= value <= 1:
            distinct[report_id] = max(value, distinct.get(report_id, 0.0))
    if not distinct:
        return 0.0
    return SCORING_WEIGHTS["similarity_max"] * max(distinct.values())


def _campaign_evidence(campaign):
    evidence = {"phone": set(), "payment_id": set(), "email": set(), "url": set()}
    if not isinstance(campaign, dict):
        return evidence

    aliases = {
        "phone": ("phones", "shared_phones", "shared_phone_numbers"),
        "payment_id": ("payment_ids", "shared_payment_ids", "shared_payment_identifiers"),
        "email": ("emails", "shared_emails"),
        "url": ("urls", "shared_urls", "full_urls"),
    }
    shared = campaign.get("shared_indicators")
    sources = [campaign]
    if isinstance(shared, dict):
        sources.append(shared)
    for source in sources:
        for kind, keys in aliases.items():
            for key in keys:
                values = source.get(key)
                if isinstance(values, str):
                    values = [values]
                if isinstance(values, (list, tuple, set)):
                    evidence[kind].update(value.strip() for value in values if isinstance(value, str) and value.strip())

    reason_values = []
    for key in ("reason", "reasons", "evidence"):
        value = campaign.get(key)
        if isinstance(value, str):
            reason_values.append(value)
        elif isinstance(value, (list, tuple)):
            reason_values.extend(item for item in value if isinstance(item, str))
    for entry in reason_values:
        for part in re.split(r"(?:\.\s+|;\s+)", entry):
            match = re.match(
                r"^\s*shared\s+(phone\s+number|payment\s+(?:identifier|id)|email\s+address|full\s+url|website)\s*:?\s*(.*)$",
                part.strip().rstrip("."),
                re.IGNORECASE,
            )
            if not match:
                continue
            label = match.group(1).lower()
            kind = (
                "phone" if label.startswith("phone")
                else "payment_id" if label.startswith("payment")
                else "email" if label.startswith("email")
                else "url"
            )
            value = match.group(2).strip()
            evidence[kind].add(value or "reported shared indicator")
    return evidence


def score_report(url_result, similar_links, campaign, behaviour_result=None):
    """Combine local signals into a bounded, explainable risk score.

    The public SCORING_WEIGHTS mapping is intentionally adjustable. Values are
    initial heuristic weights, not calibrated probabilities.
    """
    score = 0.0
    reasons = []
    url_score = url_result.get("score", 0) if isinstance(url_result, dict) else 0
    try:
        url_score = float(url_score)
        url_score = max(0, min(100, url_score)) if math.isfinite(url_score) else 0
    except (TypeError, ValueError):
        url_score = 0
    url_points = round(SCORING_WEIGHTS["url_max"] * url_score / 100)
    if url_points:
        score += url_points
        reasons.append(f"URL structure heuristics contributed {url_points} points; reputation was not verified.")

    behaviour_score = behaviour_result.get("score", 0) if isinstance(behaviour_result, dict) else 0
    try:
        behaviour_score = float(behaviour_score)
        behaviour_score = max(0, min(100, behaviour_score)) if math.isfinite(behaviour_score) else 0
    except (TypeError, ValueError):
        behaviour_score = 0
    behaviour_points = round(SCORING_WEIGHTS["behaviour_max"] * behaviour_score / 100)
    behaviour = behaviour_result if isinstance(behaviour_result, dict) else {}
    indicators = behaviour.get("indicators", [])
    finding_ids = {item for item in indicators if isinstance(item, str)} if isinstance(indicators, list) else set()
    # Floors replace the baseline contribution for strong combinations. They do
    # not add the same evidence a second time.
    if "advance_fee" in finding_ids:
        behaviour_points = max(behaviour_points, 44)
    if finding_ids & {"otp_request", "credential_request"} and finding_ids & {"coercive_threat", "time_pressure"}:
        behaviour_points = max(behaviour_points, 48)
    if behaviour.get("payment_context") and "urgent_payment" in finding_ids:
        behaviour_points = max(behaviour_points, 42 if "upfront_fee" in finding_ids else 18)
    if behaviour_points:
        score += behaviour_points
        reasons.append(f"Message behaviour contributed {behaviour_points} points.")
        findings = behaviour.get("reasons", [])
        if isinstance(findings, list):
            reasons.extend(f"Message behaviour: {reason}" for reason in dict.fromkeys(
                item for item in findings if isinstance(item, str) and item
            ))

    similarity_points = round(_similarity_evidence(similar_links))
    if similarity_points:
        score += similarity_points
        reasons.append(
            f"Weak wording similarity contributed {similarity_points} points. It does not establish campaign membership."
        )

    evidence = _campaign_evidence(campaign)
    strong_campaign_evidence = False
    for kind, weight_key, label, strong in (
        ("phone", "shared_phone", "shared phone number", True),
        ("payment_id", "shared_payment_id", "shared payment identifier", True),
        ("email", "shared_email", "shared email address", False),
        ("url", "shared_url", "shared full URL", False),
    ):
        values = evidence[kind]
        if not values:
            continue
        points = SCORING_WEIGHTS[weight_key] * min(len(values), 2)
        score += points
        reasons.append(f"Exact shared evidence: {label} across distinct reports contributed {points} points.")
        strong_campaign_evidence = strong_campaign_evidence or strong

    unrounded = max(0, score)
    cap_key = "corroborated_score_cap" if strong_campaign_evidence else "uncorroborated_score_cap"
    bounded = min(round(unrounded), SCORING_WEIGHTS[cap_key], 100)
    if bounded < round(unrounded):
        if strong_campaign_evidence:
            reasons.append(f"Combined contributions are capped at {bounded} points.")
        else:
            reasons.append("Score capped at suspicious because no exact shared phone or payment identifier corroborates the report.")
    if not reasons:
        reasons.append("No notable risk evidence was provided.")
    return {"score": int(bounded), "level": _level(int(bounded)), "reasons": reasons}