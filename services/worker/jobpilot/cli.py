"""Command line: `python -m jobpilot run` collects jobs and stores them.

Options:
  --dry-run          fetch and classify, print a summary, write nothing
  --out FILE.json    also save the kept jobs to a local JSON file (git-ignored; for testing the UI)
  --max-age-days N   ignore jobs posted more than N days ago (default 21)
  --only a,b         run only these sources (e.g. --only himalayas,remotive)
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from pathlib import Path

from jobpilot.pipeline import run_sources
from jobpilot.sources import all_sources


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader so local runs work without extra packages."""
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="jobpilot")
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run", help="collect, classify and store jobs")
    run.add_argument("--dry-run", action="store_true")
    run.add_argument("--out", type=Path)
    run.add_argument("--max-age-days", type=int, default=21)
    run.add_argument("--only", type=str, default="")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    _load_dotenv(Path.cwd() / ".env")

    sources = all_sources(args.max_age_days)
    if args.only:
        wanted = {name.strip() for name in args.only.split(",")}
        sources = [s for s in sources if s.name in wanted]

    jobs, report = run_sources(sources)

    print(f"\nKept {report.total_kept} jobs")
    for name, counts in report.source_counts().items():
        print(f"  {name:<15} fetched {counts['fetched']:>4}  kept {counts['kept']:>4}")
    print("  dropped:", dict(report.dropped))
    for err in report.errors:
        print(f"  ERROR {err['source']}: {err['error']}")

    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps([job.to_record() for job in jobs], ensure_ascii=False, indent=1))
        print(f"Saved {len(jobs)} jobs to {args.out}")

    if args.dry_run:
        return 0

    from jobpilot.store import SupabaseStore

    # Secrets pasted into GitHub often carry a trailing newline or space, which breaks HTTP headers.
    key = (os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")).strip()
    store = SupabaseStore(os.getenv("SUPABASE_URL", "").strip().rstrip("/"), key)
    written = store.upsert_jobs(jobs, seen_at=report.started_at)
    store.retire_old_jobs(report.started_at)
    store.record_run(report)
    print(f"Stored {written} jobs in Supabase")
    # Fail the scheduled run only if every source failed.
    return 1 if report.errors and len(report.errors) == len(sources) else 0


if __name__ == "__main__":
    sys.exit(main())
