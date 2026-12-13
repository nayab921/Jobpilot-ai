import pytest

from jobpilot.eligibility import decide


@pytest.mark.parametrize(
    ("location", "expected"),
    [
        ("Anywhere in the World", "worldwide"),
        ("Worldwide", "worldwide"),
        ("Asia Only", "asia"),
        ("APAC, EMEA, LATAM, Canada, USA", "asia"),
        ("Remote Roles - APAC", "asia"),
        ("EMEA, LATAM, Canada, USA", "maybe"),
        ("Remote", "maybe"),
        ("Pakistan", "pakistan_only"),
        ("Pakistan, India", "pakistan"),
        ("UTC+5", "pakistan"),
        ("USA Only", None),
        ("Remote, U.S.", None),
        ("Americas Remote", None),
        ("India, Remote", None),
        ("Texas - Remote", None),
        ("Remote - Costa Rica", None),
        ("Berlin", None),
        ("Latin America Only", None),
        ("Remote-Friendly (Travel Required) | San Francisco, CA", None),
    ],
)
def test_location_text(location, expected):
    assert decide(location, [], []) == expected


def test_structured_countries():
    assert decide("", ["Pakistan", "India"], []) == "pakistan"
    assert decide("", ["Pakistan"], []) == "pakistan_only"
    assert decide("", ["United States", "Canada"], []) is None


def test_structured_empty_means_worldwide_only_when_source_says_so():
    assert decide("", [], [], structured_empty_means_worldwide=True) == "worldwide"
    assert decide("", [], []) == "maybe"


def test_time_zone_restrictions():
    assert decide("", [], [-8, -7, -6, -5], structured_empty_means_worldwide=True) is None
    assert decide("", [], [4, 5, 6], structured_empty_means_worldwide=True) == "worldwide"


@pytest.mark.parametrize(
    "description",
    [
        "Headquarters: Remote - US. We build things.",
        "This role is remote within the United States.",
        "Candidates must reside in the US.",
        "Active TS/SCI security clearance required.",
        "You must be authorized to work in the United States.",
    ],
)
def test_hidden_limits_in_description_drop_worldwide_jobs(description):
    assert decide("Anywhere in the World", [], [], description) is None


def test_soft_limit_downgrades_to_maybe():
    text = "Fully distributed team. Overlap with US hours is expected."
    assert decide("Worldwide", [], [], text) == "maybe"


def test_unknown_location_dropped_on_country_boards():
    assert decide("Remote", [], [], drop_unknown_locations=True) is None
