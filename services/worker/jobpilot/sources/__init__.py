"""All job sources. Each one only uses a public API or feed that the site publishes for this purpose."""

from jobpilot.sources.arbeitnow import Arbeitnow
from jobpilot.sources.base import FetchResult, Source, make_client
from jobpilot.sources.himalayas import Himalayas
from jobpilot.sources.jobicy import Jobicy
from jobpilot.sources.jsearch import JSearch
from jobpilot.sources.remoteok import RemoteOK
from jobpilot.sources.remotive import Remotive
from jobpilot.sources.weworkremotely import WeWorkRemotely

SOURCE_LABELS = {
    "himalayas": "Himalayas",
    "remotive": "Remotive",
    "remoteok": "Remote OK",
    "jobicy": "Jobicy",
    "weworkremotely": "We Work Remotely",
    "arbeitnow": "Arbeitnow",
    "jsearch": "Google for Jobs",
}


def all_sources(max_age_days: int = 21) -> list[Source]:
    return [
        Himalayas(max_age_days),
        Remotive(max_age_days),
        RemoteOK(max_age_days),
        Jobicy(max_age_days),
        WeWorkRemotely(max_age_days),
        Arbeitnow(max_age_days),
        JSearch(max_age_days),
    ]


__all__ = ["FetchResult", "Source", "SOURCE_LABELS", "all_sources", "make_client"]
