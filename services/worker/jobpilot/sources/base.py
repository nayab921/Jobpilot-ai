"""Shared pieces for job sources: an HTTP client with polite defaults and a common interface."""

from __future__ import annotations

import logging
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

import httpx

from jobpilot.models import RawJob

log = logging.getLogger(__name__)

USER_AGENT = "JobPilotAI/0.1 (personal job-search assistant; +https://github.com/nayab921/Jobpilot-ai)"


def make_client(timeout: float = 30.0) -> httpx.Client:
    return httpx.Client(
        timeout=timeout,
        follow_redirects=True,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json, application/rss+xml, */*"},
    )


def get_with_retry(
    client: httpx.Client,
    url: str,
    *,
    params: dict | None = None,
    headers: dict | None = None,
    attempts: int = 3,
) -> httpx.Response:
    """GET with a short back-off on network errors, 429 and 5xx responses."""
    delay = 2.0
    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            response = client.get(url, params=params, headers=headers)
            if response.status_code == 429 or response.status_code >= 500:
                raise httpx.HTTPStatusError(f"HTTP {response.status_code}", request=response.request, response=response)
            response.raise_for_status()
            return response
        except (httpx.TransportError, httpx.HTTPStatusError) as exc:
            last_error = exc
            status = getattr(getattr(exc, "response", None), "status_code", None)
            if status is not None and 400 <= status < 500 and status != 429:
                break
            if attempt < attempts:
                time.sleep(delay)
                delay *= 2
    assert last_error is not None
    raise last_error


@dataclass
class FetchResult:
    source: str
    jobs: list[RawJob] = field(default_factory=list)
    error: str | None = None


class Source(ABC):
    """A job source. `fetch` must never raise; errors are reported in the result."""

    name: str = "source"
    #: True when an empty structured location list means "anywhere" for this source.
    empty_location_means_worldwide: bool = False
    #: True when an unrecognised place name on this board means "on-site / this country only".
    drop_unknown_locations: bool = False

    def __init__(self, max_age_days: int = 21) -> None:
        self.max_age_days = max_age_days
        self.cutoff = datetime.now(UTC) - timedelta(days=max_age_days)

    def fetch(self, client: httpx.Client) -> FetchResult:
        try:
            jobs = [job for job in self._fetch(client) if job.posted_at >= self.cutoff]
            log.info("%s: %d recent jobs", self.name, len(jobs))
            return FetchResult(self.name, jobs)
        except Exception as exc:  # one broken source must not stop the run
            log.warning("%s failed: %s", self.name, exc)
            return FetchResult(self.name, [], error=f"{type(exc).__name__}: {exc}"[:300])

    @abstractmethod
    def _fetch(self, client: httpx.Client) -> list[RawJob]: ...
