"""Remote OK: free public JSON feed of the latest remote jobs.

Terms (from the feed itself): link back to the Remote OK job URL and mention Remote OK as the source.
"""

from __future__ import annotations

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime, to_float

API = "https://remoteok.com/api"


class RemoteOK(Source):
    name = "remoteok"

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        data = get_with_retry(client, API, headers={"Accept": "application/json"}).json()
        jobs = []
        for item in data:
            if not isinstance(item, dict) or "id" not in item:
                continue  # the first element is the legal notice
            job = self._parse(item)
            if job:
                jobs.append(job)
        return jobs

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("epoch") or item.get("date"))
        title = (item.get("position") or "").strip()
        url = item.get("url") or item.get("apply_url")
        if not posted or not title or not url:
            return None
        return RawJob(
            source=self.name,
            source_id=str(item["id"]),
            title=title,
            company=(item.get("company") or "Unknown").strip(),
            url=url,
            apply_url=item.get("apply_url"),
            company_logo=item.get("company_logo") or item.get("logo") or None,
            posted_at=posted,
            description=html_to_text(item.get("description")),
            location_text=(item.get("location") or "").strip(),
            tags=list(item.get("tags") or []),
            salary_min=to_float(item.get("salary_min")),
            salary_max=to_float(item.get("salary_max")),
            salary_currency="USD" if to_float(item.get("salary_min")) else None,
            salary_period="annual" if to_float(item.get("salary_min")) else None,
        )
