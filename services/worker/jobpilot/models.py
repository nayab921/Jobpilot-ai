"""The single normalized shape every job source is converted into."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Any


@dataclass
class RawJob:
    """A job as read from one source, before classification."""

    source: str
    source_id: str
    title: str
    company: str
    url: str
    posted_at: datetime
    description: str = ""
    apply_url: str | None = None
    company_logo: str | None = None
    location_text: str = ""
    # Structured location data when a source provides it.
    allowed_countries: list[str] = field(default_factory=list)
    allowed_utc_offsets: list[float] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)
    source_seniority: list[str] = field(default_factory=list)
    employment_type: str | None = None
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    salary_period: str | None = None
    expires_at: datetime | None = None


@dataclass
class Job:
    """A classified job, ready to be stored and shown."""

    source: str
    source_id: str
    dedupe_key: str
    title: str
    company: str
    url: str
    posted_at: datetime
    eligibility: str
    fields: list[str]
    skills: list[str]
    seniority: str
    description: str = ""
    apply_url: str | None = None
    company_logo: str | None = None
    location_text: str = ""
    employment_type: str | None = None
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    salary_period: str | None = None
    expires_at: datetime | None = None

    def to_record(self) -> dict[str, Any]:
        """Row for the `jobs` table (dates as ISO strings)."""
        row = asdict(self)
        row["posted_at"] = self.posted_at.isoformat()
        row["expires_at"] = self.expires_at.isoformat() if self.expires_at else None
        return row
