"""Source parsers and the Supabase store, tested with recorded-shape responses (no network)."""

import json
from datetime import UTC, datetime, timedelta

import httpx
import respx

from jobpilot.pipeline import RunReport, classify
from jobpilot.sources import make_client
from jobpilot.sources.himalayas import API as HIMALAYAS_API
from jobpilot.sources.himalayas import Himalayas
from jobpilot.sources.jsearch import API as JSEARCH_API
from jobpilot.sources.jsearch import JSearch
from jobpilot.sources.weworkremotely import WeWorkRemotely, location_from
from jobpilot.store import SupabaseStore

NOW = datetime.now(UTC)


def _himalayas_item(**overrides):
    item = {
        "title": "Frontend Engineer",
        "companyName": "Acme",
        "companyLogo": "https://example.com/logo.png",
        "employmentType": "Full Time",
        "seniority": ["Entry-level"],
        "locationRestrictions": [],
        "timezoneRestrictions": [],
        "categories": ["Frontend-Developer"],
        "description": "<p>React and TypeScript</p>",
        "pubDate": int((NOW - timedelta(days=1)).timestamp()),
        "expiryDate": int((NOW + timedelta(days=30)).timestamp()),
        "applicationLink": "https://himalayas.app/companies/acme/jobs/frontend?utm_source=api",
        "guid": "https://himalayas.app/companies/acme/jobs/frontend",
        "currency": "USD",
    }
    item.update(overrides)
    return item


@respx.mock
def test_himalayas_fetch_and_classify():
    respx.get(HIMALAYAS_API).mock(return_value=httpx.Response(200, json={"jobs": [_himalayas_item()]}))
    source = Himalayas(pages_per_query=1, pause_seconds=0)
    with make_client() as client:
        result = source.fetch(client)
    assert result.error is None and len(result.jobs) == 1
    job = classify(result.jobs[0], source.empty_location_means_worldwide)
    assert job.eligibility == "worldwide"
    assert job.seniority == "entry"
    assert job.fields == ["frontend"]


@respx.mock
def test_source_errors_are_reported_not_raised():
    respx.get(HIMALAYAS_API).mock(return_value=httpx.Response(403))
    with make_client() as client:
        result = Himalayas(pages_per_query=1, pause_seconds=0).fetch(client)
    assert result.jobs == [] and "HTTPStatusError" in result.error


def test_jsearch_disabled_without_key():
    source = JSearch(api_key="")
    assert not source.enabled
    with make_client() as client:
        assert source.fetch(client).jobs == []


@respx.mock
def test_jsearch_parses_google_for_jobs_results():
    payload = {
        "data": [
            {
                "job_id": "abc123",
                "job_title": "Junior Frontend Developer",
                "employer_name": "Globex",
                "job_publisher": "LinkedIn",
                "job_apply_link": "https://www.linkedin.com/jobs/view/1",
                "job_description": "Work from anywhere. React.",
                "job_posted_at_datetime_utc": (NOW - timedelta(days=2)).isoformat(),
                "job_country": "US",
            }
        ]
    }
    route = respx.get(JSEARCH_API).mock(return_value=httpx.Response(200, json=payload))
    source = JSearch(api_key="test-key")
    with make_client() as client:
        result = source.fetch(client)
    assert route.calls[0].request.headers["X-RapidAPI-Key"] == "test-key"
    raw = result.jobs[0]
    assert raw.location_text == "Anywhere" and raw.tags == ["via LinkedIn"]
    assert classify(raw).eligibility == "worldwide"


def test_wwr_uses_headquarters_line_when_it_names_a_remote_location():
    assert location_from("Anywhere in the World", "Headquarters: Remote - US\nAbout us") == "Remote - US"
    assert location_from("Anywhere in the World", "Headquarters: New York, NY URL: x") == "Anywhere in the World"


@respx.mock
def test_wwr_rss_parsing():
    pub = NOW.strftime("%a, %d %b %Y %H:%M:%S +0000")
    rss = f"""<?xml version="1.0"?><rss><channel><item>
      <title>Acme: Junior Full-Stack Developer</title><region>Anywhere in the World</region>
      <category>Full-Stack Programming</category><description>&lt;p&gt;Node and React&lt;/p&gt;</description>
      <pubDate>{pub}</pubDate><guid>https://weworkremotely.com/remote-jobs/acme-1</guid>
      <link>https://weworkremotely.com/remote-jobs/acme-1?</link></item></channel></rss>"""
    respx.get(url__startswith="https://weworkremotely.com/").mock(return_value=httpx.Response(200, text=rss))
    with make_client() as client:
        result = WeWorkRemotely().fetch(client)
    job = result.jobs[0]
    assert job.company == "Acme" and job.title == "Junior Full-Stack Developer"
    assert job.url.endswith("acme-1")


@respx.mock
def test_store_upserts_with_service_key_and_records_run():
    upsert = respx.post("https://db.example.co/rest/v1/jobs").mock(return_value=httpx.Response(201))
    patch = respx.patch("https://db.example.co/rest/v1/jobs").mock(return_value=httpx.Response(204))
    prune = respx.post("https://db.example.co/rest/v1/rpc/prune_old_jobs").mock(return_value=httpx.Response(200, json=0))
    runs = respx.post("https://db.example.co/rest/v1/ingest_runs").mock(return_value=httpx.Response(201))

    from jobpilot.models import RawJob

    raw = RawJob(
        source="remotive",
        source_id="1",
        title="Junior React Developer",
        company="Acme",
        url="https://example.com",
        posted_at=NOW,
        location_text="Worldwide",
    )
    store = SupabaseStore("https://db.example.co", "service-key")
    assert store.upsert_jobs([classify(raw)], seen_at=NOW) == 1
    store.retire_old_jobs(NOW)
    store.record_run(RunReport(started_at=NOW, finished_at=NOW))

    request = upsert.calls[0].request
    assert request.headers["Authorization"] == "Bearer service-key"
    assert "merge-duplicates" in request.headers["Prefer"]
    assert json.loads(request.content)[0]["is_active"] is True
    assert patch.call_count == 2 and prune.call_count == 1 and runs.call_count == 1
    assert "older_than" in json.loads(prune.calls[0].request.content)


def test_new_secret_keys_are_sent_only_as_apikey():
    store = SupabaseStore("https://db.example.co", "sb_secret_abc")
    assert store.headers["apikey"] == "sb_secret_abc"
    assert "Authorization" not in store.headers


def test_jsearch_reads_results_wrapped_in_a_jobs_list():
    from jobpilot.sources.jsearch import _items

    job = {"job_id": "x1", "job_title": "Dev"}
    assert _items({"data": [job]}) == [job]
    assert _items({"data": {"jobs": [job]}}) == [job]
    assert _items({"status": "OK"}) == []
