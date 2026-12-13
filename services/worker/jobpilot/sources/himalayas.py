"""Himalayas: free public remote-jobs API with structured country and time-zone limits.

Docs: https://himalayas.app/docs/remote-jobs-api . `country=PK` returns only jobs open to Pakistan.
"""

from __future__ import annotations

import time

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime, to_float

API = "https://himalayas.app/jobs/api/search"

QUERIES = (
    "software engineer",
    "developer",
    "frontend",
    "backend",
    "full stack",
    "react",
    "python",
    "javascript",
    "mobile developer",
    "machine learning",
    "data engineer",
    "qa engineer",
    "devops",
)


class Himalayas(Source):
    name = "himalayas"
    empty_location_means_worldwide = True

    def __init__(self, max_age_days: int = 21, pages_per_query: int = 3, pause_seconds: float = 0.5) -> None:
        super().__init__(max_age_days)
        self.pages_per_query = pages_per_query
        self.pause_seconds = pause_seconds

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        jobs: dict[str, RawJob] = {}
        for query in QUERIES:
            for page in range(1, self.pages_per_query + 1):
                params = {"q": query, "country": "PK", "sort": "recent", "page": page}
                data = get_with_retry(client, API, params=params).json()
                batch = data.get("jobs") or []
                oldest_in_page = None
                for item in batch:
                    job = self._parse(item)
                    if job:
                        jobs.setdefault(job.source_id, job)
                        oldest_in_page = job.posted_at
                time.sleep(self.pause_seconds)
                if len(batch) < 20 or (oldest_in_page and oldest_in_page < self.cutoff):
                    break
        return list(jobs.values())

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("pubDate"))
        guid = item.get("guid") or item.get("applicationLink")
        if not posted or not guid or not item.get("title"):
            return None
        countries = item.get("locationRestrictions") or []
        return RawJob(
            source=self.name,
            source_id=str(guid),
            title=item["title"].strip(),
            company=(item.get("companyName") or "Unknown").strip(),
            url=str(guid),
            apply_url=item.get("applicationLink"),
            company_logo=item.get("companyLogo"),
            posted_at=posted,
            expires_at=parse_datetime(item.get("expiryDate")),
            description=html_to_text(item.get("description") or item.get("excerpt")),
            location_text=", ".join(countries) if countries else "Anywhere",
            allowed_countries=countries,
            allowed_utc_offsets=item.get("timezoneRestrictions") or [],
            tags=[c.replace("-", " ") for c in (item.get("categories") or [])],
            source_seniority=item.get("seniority") or [],
            employment_type=item.get("employmentType"),
            salary_min=to_float(item.get("minSalary")),
            salary_max=to_float(item.get("maxSalary")),
            salary_currency=item.get("currency"),
            salary_period=item.get("salaryPeriod"),
        )
