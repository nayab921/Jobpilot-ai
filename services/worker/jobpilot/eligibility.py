"""Can someone living in Pakistan apply? Decides the `eligibility` label or rejects the job.

Labels (best first):
  worldwide      - open to anywhere
  pakistan       - Pakistan is explicitly in the allowed list (with other countries)
  asia           - open to Asia / APAC / South Asia
  maybe          - unclear (e.g. EMEA, no location given, or the description hints at limits)
  pakistan_only  - only Pakistan residents (often local companies; hidden by default)
None means the job is restricted to other countries and is dropped.
"""

from __future__ import annotations

import re

PAKISTAN_UTC_OFFSET = 5.0

_WORLDWIDE = re.compile(
    r"\b(worldwide|world[\s-]?wide|anywhere|global(?:ly)?|international|all countries|remote[\s-]?first anywhere)\b",
    re.IGNORECASE,
)
_ASIA = re.compile(r"\b(asia|apac|asia[\s-]?pacific|south asia)\b", re.IGNORECASE)
_MAYBE = re.compile(r"\b(emea|middle east|gmt\s?[+-]\s?[0-9]+|utc\s?[+-]\s?[0-9]+|cet|eet|timezones?)\b", re.IGNORECASE)
_PAKISTAN = re.compile(r"\b(pakistan|pk|pkt|lahore|karachi|islamabad|rawalpindi)\b", re.IGNORECASE)
_PK_TZ = re.compile(r"\b(?:gmt|utc)\s?\+\s?0?5(?::00)?\b", re.IGNORECASE)
_RESTRICTED = re.compile(
    r"\b(usa?|u\.s\.a?\.?|united states|america|canada|uk|u\.k\.|united kingdom|england|europe|european union|eu|"
    r"germany|deutschland|france|spain|italy|netherlands|poland|portugal|ireland|latam|latin america|brazil|"
    r"mexico|argentina|colombia|australia|new zealand|nz|japan|singapore|philippines|nigeria|kenya|"
    r"south africa|israel|switzerland|austria|sweden|norway|denmark|finland|belgium|romania|"
    r"india|bangladesh|sri lanka|uae|dubai|turkey|t[uü]rkiye|chile|peru|costa rica|bulgaria|"
    r"[a-z ]+,\s?(?:ca|ny|tx|wa|ma|il|fl|co|ga|nc|va|or|az|pa|nj|mn|oh|mi|ut))(?![a-z0-9])",
    re.IGNORECASE,
)
_COUNTRY_WORDS = (
    r"(?:the )?(?:us|usa|u\.s\.a?\.?|united states|america|north america|canada|uk|u\.k\.|"
    r"united kingdom|europe|eu|european union|germany|india|latam|latin america|brazil|mexico|"
    r"australia|philippines|spain|france|poland|ireland|netherlands)"
)
# Phrases in a description that limit a job to other countries, even if the board says "Anywhere".
_HARD_LIMITS = re.compile(
    r"(must (?:be |currently )?(?:reside|live|be located|be based|located|based)(?: in| within)? " + _COUNTRY_WORDS + r"\b|"
    r"remote\s*[-,–(:]\s*" + _COUNTRY_WORDS + r"\b|"
    r"remote\s*[-,–]\s*[a-z .]+,\s*(?:us|usa|canada|uk|united states|germany|india)\b|"
    r"remote (?:with)?in " + _COUNTRY_WORDS + r"\b|"
    r"(?:us|u\.s\.) citizens?(?:hip)?(?: is)? (?:only|required)|"
    r"authori[sz]ed to work in " + _COUNTRY_WORDS + r"\b|"
    r"(?:us|u\.s\.|uk|eu|canada)[- ]based (?:candidates|applicants) only|"
    r"security clearance|ts/sci|"
    r"(?:only|exclusively) (?:hiring|accepting applications|open to candidates) (?:in|from) " + _COUNTRY_WORDS + r"\b)",
    re.IGNORECASE,
)
# Weaker hints: keep the job, but mark it "maybe".
_SOFT_LIMITS = re.compile(
    r"(overlap with (?:us|pst|est|pacific|eastern) (?:time|hours)|(?:pst|est|cst) (?:time ?zone|hours) required|"
    r"visa sponsorship is not available)",
    re.IGNORECASE,
)
_REMOTE_WORD = re.compile(r"\b(remote|flexible|distributed|work from home|wfh)\b", re.IGNORECASE)
# Words that say "remote" without naming a place. Anything left over is a place name.
_NON_PLACE = re.compile(
    r"\b(remote|remotely|roles?|only|fully|100%|work|from|home|wfh|flexible|distributed|position|positions|"
    r"jobs?|first|friendly|based|any|location|locations|optional|or|and|the|in|at|job)\b|[^a-z]",
    re.IGNORECASE,
)


def _names_a_place(text: str) -> bool:
    return bool(_NON_PLACE.sub("", text.lower()))


def _offset_ok(offsets: list[float]) -> bool:
    return not offsets or any(abs(float(o) - PAKISTAN_UTC_OFFSET) <= 1.0 for o in offsets)


def decide(
    location_text: str,
    allowed_countries: list[str],
    allowed_utc_offsets: list[float],
    description: str = "",
    structured_empty_means_worldwide: bool = False,
    drop_unknown_locations: bool = False,
) -> str | None:
    """Return an eligibility label for a Pakistan-based applicant, or None if not eligible.

    drop_unknown_locations: for boards where an unrecognised place ("Berlin", "Homeoffice") almost
    always means "this country only".
    """
    countries = [c.strip().lower() for c in allowed_countries if c and c.strip()]

    if countries:
        if "pakistan" not in countries or not _offset_ok(allowed_utc_offsets):
            return None
        return "pakistan_only" if countries == ["pakistan"] else "pakistan"

    if not _offset_ok(allowed_utc_offsets):
        return None

    text = (location_text or "").strip()
    label: str | None
    if not text:
        label = "worldwide" if structured_empty_means_worldwide else "maybe"
    elif _PAKISTAN.search(text):
        others = _RESTRICTED.search(text) or _ASIA.search(text) or _WORLDWIDE.search(text)
        return "pakistan" if others else "pakistan_only"
    elif _PK_TZ.search(text):
        label = "pakistan"  # a time zone that matches Pakistan
    elif _WORLDWIDE.search(text):
        label = "worldwide"
    elif _ASIA.search(text):
        label = "asia"
    elif _MAYBE.search(text):
        label = "maybe"
    elif _RESTRICTED.search(text) or _names_a_place(text):
        # A named place that is not worldwide / Asia / Pakistan ("Texas - Remote", "Berlin") excludes us.
        return None
    elif drop_unknown_locations or not _REMOTE_WORD.search(text):
        return None
    else:
        label = "maybe"  # just "Remote": keep it, but flag it

    head = description[:8000] if description else ""
    if head and _HARD_LIMITS.search(head):
        return None
    if label == "worldwide" and head and _SOFT_LIMITS.search(head):
        label = "maybe"
    return label
