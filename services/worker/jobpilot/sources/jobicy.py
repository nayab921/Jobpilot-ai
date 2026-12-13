"""Jobicy: free remote-jobs API with a geography field and job level.

Terms: credit Jobicy and point apply buttons at the original listing.
"""

from __future__ import annotations

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime, to_float

API = "https://jobicy.com/api/v2/remote-jobs"
INDUSTRIES = ("dev", "engineering", "data-science")


class Jobicy(Source):
    name = "jobicy"

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        jobs: dict[str, RawJob] = {}
        for industry in INDUSTRIES:
            data = get_with_retry(client, API, params={"count": 100, "industry": industry}).json()
            for item in data.get("jobs") or []:
                job = self._parse(item)
                if job:
                    jobs.setdefault(job.source_id, job)
        return list(jobs.values())

    def _parse(self, item: dict) -> RawJob | None:
        posted = parse_datetime(item.get("pubDate"))
        if not posted or not item.get("url") or not item.get("jobTitle"):
            return None
        job_type = item.get("jobType")
        if isinstance(job_type, list):
            job_type = ", ".join(job_type)
        industry = item.get("jobIndustry") or []
        return RawJob(
            source=self.name,
            source_id=str(item.get("id") or item["url"]),
            title=item["jobTitle"].strip(),
            company=(item.get("companyName") or "Unknown").strip(),
            url=item["url"],
            company_logo=item.get("companyLogo"),
            posted_at=posted,
            expires_at=parse_datetime(item.get("expiryDate")),
            description=html_to_text(item.get("jobDescription") or item.get("jobExcerpt")),
            location_text=(item.get("jobGeo") or "").replace("  ", " ").strip(),
            tags=list(industry) if isinstance(industry, list) else [str(industry)],
            source_seniority=[item.get("jobLevel") or ""],
            employment_type=job_type,
            salary_min=to_float(item.get("salaryMin") or item.get("annualSalaryMin")),
            salary_max=to_float(item.get("salaryMax") or item.get("annualSalaryMax")),
            salary_currency=item.get("salaryCurrency"),
            salary_period=item.get("salaryPeriod"),
        )
