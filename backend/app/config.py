"""Settings. Override any of these with environment variables."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

DB_PATH = os.environ.get("SCAMGRAPH_DB", str(BASE_DIR / "data" / "scamgraph.db"))
SEED_FILE = os.environ.get("SCAMGRAPH_SEED_FILE", str(BASE_DIR / "data" / "demo_reports.json"))
SEED_ON_EMPTY = os.environ.get("SCAMGRAPH_SEED", "1") == "1"

# Used to complete phone numbers written without a country code.
DEFAULT_COUNTRY_CODE = os.environ.get("SCAMGRAPH_COUNTRY_CODE", "91")

# Anonymous submission rate limit (kept in memory only, never written to disk).
RATE_LIMIT = int(os.environ.get("SCAMGRAPH_RATE_LIMIT", "10"))
RATE_WINDOW_SECONDS = int(os.environ.get("SCAMGRAPH_RATE_WINDOW", "60"))

# Minimum text similarity (0-1) for two reports to be linked by wording.
SIMILARITY_THRESHOLD = float(os.environ.get("SCAMGRAPH_SIMILARITY", "0.78"))

CATEGORIES = ["internship", "phishing", "rental", "payment", "event", "other"]

# Shared services must never link two reports on their own.
SHARED_SERVICES = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd",
    "forms.gle", "docs.google.com", "forms.office.com",
    "wa.me", "t.me", "linktr.ee",
}

# Risk levels: 0-39 low, 40-69 suspicious, 70-100 dangerous.
SUSPICIOUS_FROM = 40
DANGEROUS_FROM = 70
