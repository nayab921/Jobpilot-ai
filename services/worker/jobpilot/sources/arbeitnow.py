"""Arbeitnow: free job-board API (mostly Europe). Only listings marked remote are kept."""

from __future__ import annotations

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime

API = "https://www.arbeitnow.com/api/job-board-api"


class Arbeitnow(Source):
    name = "arbeitnow"
    drop_unknown_locations = True  # "Remote" on this mostly-German board usually means remote in Germany

    def __init__(self, max_age_days: int = 21, pages: int = 3) -> None:
        super().__init__(max_age_days)
        self.pages = pages

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        jobs: list[RawJob] = []
        for page in range(1, self.pages + 1):
            data = get_with_retry(client, API, params={"page": page}).json()
            for item in data.get("data") or []:
                if item.get("remote") is not True:
                    continue
                job = self._parse(item)
                if job:
                    jobs.append(job)
            if not (data.get("links") or {}).get("next"):
                break
        return jobs

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("created_at"))
        if not posted or not item.get("url") or not item.get("title"):
            return None
        return RawJob(
            source=self.name,
            source_id=str(item.get("slug") or item["url"]),
            title=item["title"].strip(),
            company=(item.get("company_name") or "Unknown").strip(),
            url=item["url"],
            posted_at=posted,
            description=html_to_text(item.get("description")),
            location_text=(item.get("location") or "").strip(),
            tags=list(item.get("tags") or []),
            employment_type=", ".join(item.get("job_types") or []) or None,
        )
