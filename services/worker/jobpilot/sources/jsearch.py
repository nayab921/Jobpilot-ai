"""JSearch (OpenWeb Ninja, via RapidAPI): Google for Jobs results, which include LinkedIn, Indeed,
Glassdoor and company career pages. This is how LinkedIn postings reach JobPilot without scraping
LinkedIn itself.

Optional: runs only when JSEARCH_API_KEY is set. The free plan has a small monthly request cap, so
each run makes exactly len(QUERIES) requests (4 a day is about 120 a month).
"""

from __future__ import annotations

import os
import re

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime, to_float

API = "https://jsearch.p.rapidapi.com/search-v2"
HOST = "jsearch.p.rapidapi.com"

# (query, country code for Google for Jobs). "pk" finds remote roles that list Pakistan.
QUERIES: tuple[tuple[str, str], ...] = (
    ("junior software engineer remote", "pk"),
    ("frontend react developer remote", "pk"),
    ("software engineer remote worldwide", "us"),
    ("junior developer remote work from anywhere", "gb"),
)

_ANYWHERE = re.compile(
    r"(work from anywhere|anywhere in the world|remote[,\s-]+(?:worldwide|global)|"
    r"fully remote \(global\)|open to candidates worldwide)",
    re.IGNORECASE,
)


class JSearch(Source):
    name = "jsearch"

    def __init__(self, max_age_days: int = 21, api_key: str | None = None) -> None:
        super().__init__(max_age_days)
        self.api_key = (api_key if api_key is not None else os.getenv("JSEARCH_API_KEY", "")).strip()

    @property
    def enabled(self) -> bool:
        return bool(self.api_key)

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        if not self.enabled:
            return []
        headers = {"X-RapidAPI-Key": self.api_key, "X-RapidAPI-Host": HOST}
        jobs: dict[str, RawJob] = {}
        date_posted = "week" if self.max_age_days <= 7 else "month"
        for query, country in QUERIES:
            params = {
                "query": query,
                "country": country,
                "page": 1,
                "num_pages": 1,
                "date_posted": date_posted,
                "work_from_home": "true",
                "remote_jobs_only": "true",
            }
            data = get_with_retry(client, API, params=params, headers=headers).json()
            for item in _items(data):
                job = self._parse(item)
                if job:
                    jobs.setdefault(job.source_id, job)
        return list(jobs.values())

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("job_posted_at_datetime_utc") or item.get("job_posted_at_timestamp"))
        url = item.get("job_apply_link") or item.get("job_google_link")
        if not posted or not url or not item.get("job_title") or not item.get("job_id"):
            return None
        description = html_to_text(item.get("job_description"))
        location = item.get("job_location") or ", ".join(
            part for part in (item.get("job_city"), item.get("job_state"), item.get("job_country")) if part
        )
        if _ANYWHERE.search(description[:6000]):
            location = "Anywhere"
        publisher = item.get("job_publisher") or "Google for Jobs"
        return RawJob(
            source=self.name,
            source_id=str(item["job_id"]),
            title=item["job_title"].strip(),
            company=(item.get("employer_name") or "Unknown").strip(),
            url=url,
            apply_url=item.get("job_apply_link"),
            company_logo=item.get("employer_logo"),
            posted_at=posted,
            expires_at=parse_datetime(item.get("job_offer_expiration_datetime_utc")),
            description=description,
            location_text=location,
            tags=[f"via {publisher}"],
            employment_type=(item.get("job_employment_type") or "").replace("_", " ").title() or None,
            salary_min=to_float(item.get("job_min_salary")),
            salary_max=to_float(item.get("job_max_salary")),
            salary_currency="USD" if to_float(item.get("job_min_salary")) else None,
            salary_period=(item.get("job_salary_period") or "").lower() or None,
        )


def _items(data: dict) -> list[dict]:
    """search-v2 may wrap results as {"data": [...]} or {"data": {"jobs": [...]}}."""
    payload = data.get("data")
    if isinstance(payload, dict):
        payload = payload.get("jobs") or payload.get("data")
    return [item for item in payload or [] if isinstance(item, dict)]
