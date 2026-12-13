"""Remotive: free public API of hand-screened remote jobs (listings arrive about 24 hours late).

Docs: https://github.com/remotive-com/remote-jobs-api . Terms: link back to Remotive and credit it.
"""

from __future__ import annotations

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime

API = "https://remotive.com/api/remote-jobs"
CATEGORIES = ("software-development", "artificial-intelligence", "data", "qa", "devops")


class Remotive(Source):
    name = "remotive"

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        jobs: dict[str, RawJob] = {}
        for category in CATEGORIES:
            data = get_with_retry(client, API, params={"category": category}).json()
            for item in data.get("jobs") or []:
                job = self._parse(item)
                if job:
                    jobs.setdefault(job.source_id, job)
        return list(jobs.values())

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("publication_date"))
        if not posted or not item.get("url") or not item.get("title"):
            return None
        return RawJob(
            source=self.name,
            source_id=str(item.get("id") or item["url"]),
            title=item["title"].strip(),
            company=(item.get("company_name") or "Unknown").strip(),
            url=item["url"],
            company_logo=item.get("company_logo_url") or item.get("company_logo"),
            posted_at=posted,
            description=html_to_text(item.get("description")),
            location_text=(item.get("candidate_required_location") or "").strip(),
            tags=list(item.get("tags") or []),
            employment_type=(item.get("job_type") or "").replace("_", " ").title() or None,
        )
