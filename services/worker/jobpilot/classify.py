"""Rule-based classification: is it a software job, which field, which skills, which level.

Rules are deliberately transparent (no LLM) so every label can be explained and tested.
"""

from __future__ import annotations

import re

FIELDS = (
    "frontend",
    "backend",
    "fullstack",
    "mobile",
    "ai_ml",
    "data",
    "qa",
    "devops",
    "security",
    "design",
    "general",
)


def _rx(*patterns: str) -> re.Pattern[str]:
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(patterns) + r")(?![a-z0-9])", re.IGNORECASE)


# Field patterns are checked against the title first; tags help only when the title is generic.
FIELD_PATTERNS: dict[str, re.Pattern[str]] = {
    "fullstack": _rx(r"full[\s-]?stack"),
    "frontend": _rx(
        r"front[\s-]?end",
        r"ui engineer",
        r"ui developer",
        r"web developer",
        r"react(?:\.js|js)?",
        r"vue(?:\.js)?",
        r"angular",
        r"next\.?js",
        r"javascript developer",
        r"typescript developer",
        r"web engineer",
    ),
    "backend": _rx(
        r"back[\s-]?end",
        r"api developer",
        r"api engineer",
        r"server[\s-]?side",
        r"node(?:\.js)? developer",
        r"python developer",
        r"java developer",
        r"golang",
        r"go developer",
        r"\.net developer",
        r"php developer",
        r"ruby(?: on rails)? developer",
        r"django",
        r"laravel",
        r"spring",
    ),
    "mobile": _rx(r"mobile", r"ios", r"android", r"flutter", r"react native", r"swift developer", r"kotlin"),
    "ai_ml": _rx(
        r"ai",
        r"a\.i\.",
        r"machine learning",
        r"ml",
        r"mlops",
        r"llm",
        r"genai",
        r"generative ai",
        r"deep learning",
        r"nlp",
        r"computer vision",
        r"data scientist",
        r"prompt engineer",
        r"artificial intelligence",
    ),
    "data": _rx(
        r"data engineer",
        r"database",
        r"dba",
        r"sql developer",
        r"etl",
        r"analytics engineer",
        r"data analyst",
        r"bi developer",
        r"data platform",
        r"big data",
    ),
    "qa": _rx(
        r"qa",
        r"quality assurance",
        r"tester",
        r"test engineer",
        r"testing",
        r"sdet",
        r"test automation",
        r"automation tester",
        r"quality engineer",
    ),
    "devops": _rx(
        r"devops",
        r"sre",
        r"site reliability",
        r"platform engineer",
        r"cloud engineer",
        r"infrastructure engineer",
        r"kubernetes",
        r"devsecops",
    ),
    "security": _rx(
        r"security engineer",
        r"appsec",
        r"application security",
        r"cyber ?security",
        r"penetration tester",
        r"pentester",
    ),
    "design": _rx(r"ui/ux", r"ux/ui", r"ux designer", r"ui designer", r"product designer", r"web designer"),
}

SOFTWARE_TITLE = _rx(
    r"engineer",
    r"engineering",
    r"developer",
    r"programmer",
    r"coder",
    r"sdet",
    r"devops",
    r"sre",
    r"qa",
    r"tester",
    r"data scientist",
    r"ml",
    r"ai",
    r"architect",
    r"full[\s-]?stack",
    r"front[\s-]?end",
    r"back[\s-]?end",
    r"ui/ux",
    r"ux designer",
    r"ui designer",
    r"product designer",
    r"web designer",
)

NOT_SOFTWARE_TITLE = _rx(
    r"sales",
    r"account executive",
    r"account manager",
    r"marketing",
    r"recruit(?:er|ing|ment)",
    r"talent",
    r"business develop(?:er|ment)",
    r"customer (?:success|support|service)",
    r"support specialist",
    r"civil",
    r"mechanical",
    r"electrical",
    r"chemical",
    r"structural",
    r"hvac",
    r"manufacturing",
    r"field service",
    r"solutions? engineer",
    r"sales engineer",
    r"pre[\s-]?sales",
    r"partnerships?",
    r"copywriter",
    r"content writer",
    r"seo",
    r"social media",
    r"teacher",
    r"tutor",
    r"trainer",
    r"assistant",
    r"clerk",
    r"accountant",
    r"bookkeeper",
    r"nurse",
    r"driver",
    r"gtm",
    r"go[\s-]to[\s-]market",
    r"ai trainer",
    r"annotator",
    r"data entry",
    r"writer",
    r"support engineer",
    r"technical support",
    r"customer engineer",
    r"implementation (?:engineer|specialist|consultant)",
    r"consultant",
    r"forward deployed",
    r"evangelist",
    r"advocate",
    r"sap",
    r"salesforce",
    r"servicenow",
)

SKILLS: dict[str, re.Pattern[str]] = {
    "JavaScript": _rx(r"javascript", r"js", r"es6"),
    "TypeScript": _rx(r"typescript", r"ts"),
    "React": _rx(r"react(?:\.js|js)?"),
    "Next.js": _rx(r"next\.?js"),
    "Vue": _rx(r"vue(?:\.js)?"),
    "Angular": _rx(r"angular"),
    "HTML/CSS": _rx(r"html5?", r"css3?"),
    "Tailwind": _rx(r"tailwind(?:css)?"),
    "Node.js": _rx(r"node(?:\.js|js)?"),
    "Python": _rx(r"python"),
    "Django": _rx(r"django"),
    "FastAPI": _rx(r"fastapi"),
    "Flask": _rx(r"flask"),
    "Java": _rx(r"java"),
    "Spring": _rx(r"spring boot", r"spring framework", r"spring mvc", r"java spring"),
    "Go": _rx(r"golang", r"go developer", r"go engineer"),
    "Rust": _rx(r"rust"),
    "C#/.NET": _rx(r"c#", r"\.net", r"asp\.net", r"dotnet"),
    "PHP": _rx(r"php", r"laravel"),
    "Ruby": _rx(r"ruby", r"rails"),
    "Swift": _rx(r"swift"),
    "Kotlin": _rx(r"kotlin"),
    "Flutter": _rx(r"flutter", r"dart"),
    "React Native": _rx(r"react native"),
    "SQL": _rx(r"sql", r"mysql", r"postgres(?:ql)?"),
    "MongoDB": _rx(r"mongo(?:db)?"),
    "AWS": _rx(r"aws", r"amazon web services"),
    "GCP": _rx(r"gcp", r"google cloud"),
    "Azure": _rx(r"azure"),
    "Docker": _rx(r"docker"),
    "Kubernetes": _rx(r"kubernetes", r"k8s"),
    "CI/CD": _rx(r"ci/cd", r"github actions", r"jenkins"),
    "Git": _rx(r"git", r"github", r"gitlab"),
    "GraphQL": _rx(r"graphql"),
    "REST APIs": _rx(r"restful", r"rest apis?"),
    "LLMs": _rx(r"llms?", r"openai", r"gpt", r"langchain", r"rag"),
    "PyTorch": _rx(r"pytorch"),
    "TensorFlow": _rx(r"tensorflow"),
    "Figma": _rx(r"figma"),
    "Selenium/Cypress": _rx(r"selenium", r"cypress", r"playwright"),
}

_INTERN = _rx(r"intern", r"internship", r"apprentice")
_ENTRY = _rx(r"entry[\s-]?level", r"graduate", r"new grad", r"trainee", r"fresher", r"early career")
_JUNIOR = _rx(r"junior", r"jr\.?", r"associate")
_MID = _rx(r"mid[\s-]?level", r"intermediate", r"mid")
_LEAD = _rx(
    r"lead",
    r"principal",
    r"staff",
    r"head of",
    r"director",
    r"vp",
    r"manager",
    r"architect",
    r"chief",
    r"cto",
)
_SENIOR = _rx(r"senior", r"sr\.?", r"expert", r"iii", r"iv")

_SOURCE_LEVELS = {
    "internship": "intern",
    "intern": "intern",
    "entry-level": "entry",
    "entry level": "entry",
    "entry": "entry",
    "junior": "junior",
    "mid-level": "mid",
    "midweight": "mid",
    "mid": "mid",
    "senior": "senior",
    "manager": "lead",
    "director": "lead",
    "executive": "lead",
    "lead": "lead",
}


def is_software_job(title: str, tags: list[str]) -> bool:
    """True when the title reads like a software / tech role and not sales, marketing, etc."""
    if NOT_SOFTWARE_TITLE.search(title):
        return False
    if SOFTWARE_TITLE.search(title):
        return True
    joined = " ".join(tags)
    return (
        bool(
            FIELD_PATTERNS["fullstack"].search(joined)
            or FIELD_PATTERNS["frontend"].search(joined)
            or FIELD_PATTERNS["backend"].search(joined)
        )
        and "developer" in joined.lower()
    )


def classify_fields(title: str, tags: list[str]) -> list[str]:
    """Fields from the title; tags only fill in when the title is generic ("Software Engineer")."""
    found = [name for name, rx in FIELD_PATTERNS.items() if rx.search(title)]
    if "fullstack" in found:
        found = [f for f in found if f not in ("frontend", "backend")] or found
    if not found:
        joined = " ".join(tags)
        found = [name for name, rx in FIELD_PATTERNS.items() if name != "ai_ml" and rx.search(joined)]
        found = found[:2]
    if not found:
        found = ["general"]
    return [f for f in FIELDS if f in found]


def extract_skills(title: str, tags: list[str], description: str, limit: int = 12) -> list[str]:
    """Skills mentioned anywhere in the posting, in a stable order."""
    haystack = " ".join([title, " ".join(tags), description[:6000]])
    return [name for name, rx in SKILLS.items() if rx.search(haystack)][:limit]


def classify_seniority(title: str, source_levels: list[str]) -> str:
    """Title wins when it is explicit; otherwise the source's own label; else 'unspecified'."""
    if _INTERN.search(title):
        return "intern"
    if _LEAD.search(title):
        return "lead"
    if _SENIOR.search(title):
        return "senior"
    if _ENTRY.search(title):
        return "entry"
    if _JUNIOR.search(title):
        return "junior"
    if _MID.search(title):
        return "mid"
    levels = {_SOURCE_LEVELS.get(level.strip().lower()) for level in source_levels} - {None}
    for level in ("intern", "entry", "junior", "mid", "senior", "lead"):
        if level in levels:
            return level
    return "unspecified"
