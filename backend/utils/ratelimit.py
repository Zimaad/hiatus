"""Small in-memory limiter. Enough to stop one visitor draining the shared LLM quota."""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


class RateLimit:
    def __init__(self, calls: int, seconds: int):
        self.calls, self.seconds = calls, seconds
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def __call__(self, request: Request):
        # The last X-Forwarded-For entry is the one our own proxy added; earlier ones can be forged.
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[-1].strip()
        client = forwarded or (request.client.host if request.client else "unknown")
        now = time.monotonic()
        with self.lock:
            hits = self.hits[client]
            while hits and hits[0] <= now - self.seconds:
                hits.popleft()
            if len(hits) >= self.calls:
                wait = int(self.seconds - (now - hits[0])) + 1
                raise HTTPException(429, f"Too many requests. Try again in {wait} seconds.", {"Retry-After": str(wait)})
            hits.append(now)
            if len(self.hits) > 5000:
                self.hits = defaultdict(deque, {k: v for k, v in self.hits.items() if v and v[-1] > now - self.seconds})
