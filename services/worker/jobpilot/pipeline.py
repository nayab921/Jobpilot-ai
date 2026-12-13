"""Turn raw listings from every source into a clean, de-duplicated list of eligible software jobs."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from datetime import UTC, datetime

from jobpilot.classify import classify_fields, classify_seniority, extract_skills, is_software_job
from jobpilot.eligibility import decide
from jobpilot.models import Job, RawJob
from jobpilot.sources import FetchResult, Source, make_client
from jobpilot.text import normalize_key

# When the same job appears on several boards, keep the copy from the most reliable source.
SOURCE_PRIORITY = ("himalayas", "jsearch", "remotive", "weworkremotely", "jobicy", "remoteok", "arbeitnow")


@dataclass
class RunReport:
    started_at: datetime
    finished_at: datetime | None = None
    fetched: dict[str, int] = field(default_factory=dict)
    kept: dict[str, int] = field(default_factory=dict)
    dropped: Counter = field(default_factory=Counter)
    errors: list[dict] = field(default_factory=list)

    @property
    def total_kept(self) -> int:
        return sum(self.kept.values())

    def source_counts(self) -> dict[str, dict[str, int]]:
        names = set(self.fetched) | set(self.kept)
        return {n: {"fetched": self.fetched.get(n, 0), "kept": self.kept.get(n, 0)} for n in sorted(names)}


def dedupe_key(company: str, title: str) -> str:
    return f"{normalize_key(company)}|{normalize_key(title)}"


def classify(
    raw: RawJob,
    empty_location_means_worldwide: bool = False,
    drop_unknown_locations: bool = False,
    now: datetime | None = None,
) -> Job | str:
    """Return a Job, or the reason it was dropped."""
    now = now or datetime.now(UTC)
    if raw.expires_at and raw.expires_at < now:
        return "expired"
    if raw.posted_at > now:  # bad clock on the source side: clamp, never show "future" jobs
        raw.posted_at = now
    if not is_software_job(raw.title, raw.tags):
        return "not_software"
    eligibility = decide(
        raw.location_text,
        raw.allowed_countries,
        raw.allowed_utc_offsets,
        raw.description,
        structured_empty_means_worldwide=empty_location_means_worldwide,
        drop_unknown_locations=drop_unknown_locations,
    )
    if eligibility is None:
        return "location_restricted"
    return Job(
        source=raw.source,
        source_id=raw.source_id,
        dedupe_key=dedupe_key(raw.company, raw.title),
        title=raw.title,
        company=raw.company,
        url=raw.url,
        apply_url=raw.apply_url,
        company_logo=raw.company_logo,
        posted_at=raw.posted_at,
        expires_at=raw.expires_at,
        eligibility=eligibility,
        fields=classify_fields(raw.title, raw.tags),
        skills=extract_skills(raw.title, raw.tags, raw.description),
        seniority=classify_seniority(raw.title, raw.source_seniority),
        description=raw.description,
        location_text=raw.location_text,
        employment_type=raw.employment_type,
        salary_min=raw.salary_min,
        salary_max=raw.salary_max,
        salary_currency=raw.salary_currency,
        salary_period=raw.salary_period,
    )


def dedupe(jobs: list[Job]) -> tuple[list[Job], int]:
    """Keep one job per (company, title); the earliest posting date wins as the real date."""
    best: dict[str, Job] = {}
    rank = {name: i for i, name in enumerate(SOURCE_PRIORITY)}
    for job in jobs:
        current = best.get(job.dedupe_key)
        if current is None:
            best[job.dedupe_key] = job
            continue
        earliest = min(current.posted_at, job.posted_at)
        if rank.get(job.source, 99) < rank.get(current.source, 99):
            best[job.dedupe_key] = job
        best[job.dedupe_key].posted_at = earliest
    kept = sorted(best.values(), key=lambda j: j.posted_at, reverse=True)
    return kept, len(jobs) - len(kept)


def run_sources(sources: list[Source]) -> tuple[list[Job], RunReport]:
    report = RunReport(started_at=datetime.now(UTC))
    collected: list[Job] = []
    with make_client() as client:
        for source in sources:
            result: FetchResult = source.fetch(client)
            report.fetched[source.name] = len(result.jobs)
            if result.error:
                report.errors.append({"source": source.name, "error": result.error})
            for raw in result.jobs:
                outcome = classify(raw, source.empty_location_means_worldwide, source.drop_unknown_locations)
                if isinstance(outcome, str):
                    report.dropped[outcome] += 1
                else:
                    collected.append(outcome)
    jobs, duplicates = dedupe(collected)
    report.dropped["duplicate"] += duplicates
    for job in jobs:
        report.kept[job.source] = report.kept.get(job.source, 0) + 1
    report.finished_at = datetime.now(UTC)
    return jobs, report
