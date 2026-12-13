"""We Work Remotely: public RSS feeds per category, with a region line per job."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET

import httpx

from jobpilot.models import RawJob
from jobpilot.sources.base import Source, get_with_retry
from jobpilot.text import html_to_text, parse_datetime

FEEDS = (
    "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss",
    "https://weworkremotely.com/categories/remote-programming-jobs.rss",
)
_MEDIA = "{http://search.yahoo.com/mrss}content"
# Many listings imported from big companies put the real job location in the "Headquarters:" line,
# e.g. "Headquarters: Remote - US", while the feed's region still says "Anywhere in the World".
_HQ = re.compile(r"Headquarters:\s*(.+?)(?:\n|\s{2,}|URL:|$)", re.IGNORECASE)
_REMOTE = re.compile(r"remote", re.IGNORECASE)


def location_from(region: str, description: str) -> str:
    match = _HQ.search(description[:400])
    if match and _REMOTE.search(match.group(1)):
        return match.group(1).strip()
    return region


class WeWorkRemotely(Source):
    name = "weworkremotely"

    def _fetch(self, client: httpx.Client) -> list[RawJob]:
        jobs: dict[str, RawJob] = {}
        for feed in FEEDS:
            response = get_with_retry(client, feed)
            root = ET.fromstring(response.content)
            for item in root.iter("item"):
                job = self._parse(item)
                if job:
                    jobs.setdefault(job.source_id, job)
        return list(jobs.values())

    def _parse(self, item: ET.Element) -> RawJob | None:
        raw_title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or item.findtext("guid") or "").strip().rstrip("?")
        posted = parse_datetime(item.findtext("pubDate"))
        if not raw_title or not link or not posted:
            return None
        company, _, title = raw_title.partition(": ")
        if not title:
            company, title = "Unknown", raw_title
        media = item.find(_MEDIA)
        description = html_to_text(item.findtext("description"))
        return RawJob(
            source=self.name,
            source_id=(item.findtext("guid") or link).strip(),
            title=title.strip(),
            company=company.strip(),
            url=link,
            company_logo=media.get("url") if media is not None else None,
            posted_at=posted,
            description=description,
            location_text=location_from((item.findtext("region") or "").strip(), description),
            tags=[(item.findtext("category") or "").strip()],
        )
