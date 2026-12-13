from datetime import UTC, datetime, timedelta

from jobpilot.models import RawJob
from jobpilot.pipeline import classify, dedupe
from jobpilot.text import html_to_text, normalize_key, parse_datetime, to_float


def test_html_to_text_strips_tags_and_scripts():
    html = "<p>Hello <b>world</b></p><script>alert(1)</script><ul><li>One</li><li>Two</li></ul>"
    text = html_to_text(html)
    assert "<" not in text and "alert" not in text
    assert "Hello world" in text and "• One" in text


def test_html_to_text_handles_escaped_html():
    assert html_to_text("&lt;p&gt;Escaped&lt;/p&gt;") == "Escaped"


def test_parse_datetime_formats():
    assert parse_datetime(0) == datetime(1970, 1, 1, tzinfo=UTC)
    assert parse_datetime("2026-12-11T20:18:13").tzinfo is not None
    assert parse_datetime("Wed, 18 Nov 2026 00:12:31 +0000") == datetime(2026, 11, 18, 0, 12, 31, tzinfo=UTC)
    assert parse_datetime("not a date") is None


def test_to_float():
    assert to_float("0") is None
    assert to_float("120,000") == 120000.0
    assert to_float("abc") is None


def test_normalize_key_ignores_company_suffixes():
    assert normalize_key("Acme Inc.") == normalize_key("ACME")


def _raw(**overrides) -> RawJob:
    base = dict(
        source="remotive",
        source_id="1",
        title="Junior React Developer",
        company="Acme",
        url="https://example.com/1",
        posted_at=datetime.now(UTC) - timedelta(days=1),
        location_text="Worldwide",
        description="React and TypeScript",
    )
    base.update(overrides)
    return RawJob(**base)


def test_classify_keeps_eligible_software_job():
    job = classify(_raw())
    assert not isinstance(job, str)
    assert job.eligibility == "worldwide"
    assert job.fields == ["frontend"]
    assert job.seniority == "junior"
    assert "React" in job.skills


def test_classify_reasons():
    assert classify(_raw(title="Account Executive")) == "not_software"
    assert classify(_raw(location_text="USA Only")) == "location_restricted"
    past = datetime.now(UTC) - timedelta(days=1)
    assert classify(_raw(expires_at=past)) == "expired"


def test_future_dates_are_clamped():
    job = classify(_raw(posted_at=datetime.now(UTC) + timedelta(days=3)))
    assert job.posted_at <= datetime.now(UTC)


def test_dedupe_prefers_better_source_and_earliest_date():
    early = datetime.now(UTC) - timedelta(days=5)
    a = classify(_raw(source="remoteok", source_id="a", posted_at=early))
    b = classify(_raw(source="himalayas", source_id="b"))
    kept, removed = dedupe([a, b])
    assert removed == 1
    assert kept[0].source == "himalayas"
    assert kept[0].posted_at == early
