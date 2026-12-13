"""Write jobs to Supabase through its REST API (PostgREST) with the service-role key.

The service-role key bypasses Row Level Security, so it lives only in GitHub Actions secrets
(or a local .env) and is never sent to the browser.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

import httpx

from jobpilot.models import Job
from jobpilot.pipeline import RunReport

log = logging.getLogger(__name__)

BATCH_SIZE = 200
STALE_AFTER = timedelta(days=2)  # not seen by any source for 2 days -> probably closed
DELETE_AFTER = timedelta(days=60)  # keep the database small


class SupabaseStore:
    def __init__(self, url: str, service_key: str, client: httpx.Client | None = None) -> None:
        if not url or not service_key:
            raise ValueError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required")
        self.base = url.rstrip("/") + "/rest/v1"
        self.client = client or httpx.Client(timeout=60)
        self.headers = {"apikey": service_key, "Content-Type": "application/json"}
        # Legacy service_role keys are JWTs and also go in Authorization. New secret keys (sb_secret_...)
        # are not JWTs; Supabase's gateway reads them from the apikey header alone.
        if not service_key.startswith("sb_secret_"):
            self.headers["Authorization"] = f"Bearer {service_key}"

    def upsert_jobs(self, jobs: list[Job], seen_at: datetime) -> int:
        written = 0
        for start in range(0, len(jobs), BATCH_SIZE):
            rows = []
            for job in jobs[start : start + BATCH_SIZE]:
                row = job.to_record()
                row["last_seen_at"] = seen_at.isoformat()
                row["is_active"] = True
                rows.append(row)
            response = self.client.post(
                f"{self.base}/jobs",
                params={"on_conflict": "source,source_id"},
                headers={**self.headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
                json=rows,
            )
            response.raise_for_status()
            written += len(rows)
        return written

    def retire_old_jobs(self, run_started: datetime) -> None:
        now = datetime.now(UTC)
        stale = (run_started - STALE_AFTER).isoformat()
        patch = {**self.headers, "Prefer": "return=minimal"}
        self.client.patch(
            f"{self.base}/jobs",
            params={"last_seen_at": f"lt.{stale}", "is_active": "eq.true"},
            headers=patch,
            json={"is_active": False},
        ).raise_for_status()
        self.client.patch(
            f"{self.base}/jobs",
            params={"expires_at": f"lt.{now.isoformat()}", "is_active": "eq.true"},
            headers=patch,
            json={"is_active": False},
        ).raise_for_status()
        # Deletes old jobs except ones a user has saved or applied to (database function, migration 0004).
        cutoff = (now - DELETE_AFTER).isoformat()
        self.client.post(
            f"{self.base}/rpc/prune_old_jobs", headers=self.headers, json={"older_than": cutoff}
        ).raise_for_status()

    def record_run(self, report: RunReport) -> None:
        payload = {
            "started_at": report.started_at.isoformat(),
            "finished_at": (report.finished_at or datetime.now(UTC)).isoformat(),
            "source_counts": report.source_counts(),
            "kept": report.total_kept,
            "errors": report.errors,
        }
        self.client.post(
            f"{self.base}/ingest_runs", headers={**self.headers, "Prefer": "return=minimal"}, json=payload
        ).raise_for_status()
