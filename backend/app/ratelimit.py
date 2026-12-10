"""In-memory rate limit for anonymous submissions. Nothing here is written to disk;
keys are salted hashes that only exist while the server runs."""
import hashlib
import os
import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app import config
from app.errors import APIError


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window = window_seconds
        self._salt = os.urandom(8)
        self._hits = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, client: str) -> bool:
        key = hashlib.sha256(self._salt + client.encode()).hexdigest()
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                return False
            hits.append(now)
            return True


limiter = RateLimiter(config.RATE_LIMIT, config.RATE_WINDOW_SECONDS)


def enforce_rate_limit(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    if not limiter.allow(client):
        raise APIError(429, "rate_limited", "Too many reports in a short time. Please wait a minute and try again.")
