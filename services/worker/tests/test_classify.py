import pytest

from jobpilot.classify import classify_fields, classify_seniority, extract_skills, is_software_job


@pytest.mark.parametrize(
    "title",
    [
        "Frontend Engineer",
        "Junior Python Developer",
        "QA Automation Engineer",
        "DevOps Engineer",
        "Machine Learning Engineer",
        "Full-Stack Developer",
        "SDET",
        "Data Engineer",
        "UI/UX Designer",
    ],
)
def test_software_titles(title):
    assert is_software_job(title, [])


@pytest.mark.parametrize(
    "title",
    [
        "Account Executive",
        "Sales Engineer",
        "Business Developer",
        "Customer Success Manager",
        "Technical Support Engineer",
        "Senior Marketing Manager",
        "AI Trainer",
        "Recruiter",
        "Mechanical Engineer",
        "Shipping Receiving and Inventory Clerks",
    ],
)
def test_non_software_titles(title):
    assert not is_software_job(title, [])


@pytest.mark.parametrize(
    ("title", "fields"),
    [
        ("Senior React Developer", ["frontend"]),
        ("Full Stack Engineer (React/Node)", ["fullstack"]),
        ("Backend Engineer - Go", ["backend"]),
        ("AI Engineer, Core Product", ["ai_ml"]),
        ("QA Automation Engineer", ["qa"]),
        ("Flutter Developer", ["mobile"]),
        ("Software Engineer", ["general"]),
        ("HTML Email Developer", ["general"]),
    ],
)
def test_fields(title, fields):
    assert classify_fields(title, []) == fields


def test_generic_title_uses_tags():
    assert classify_fields("Software Engineer", ["react", "typescript"]) == ["frontend"]


@pytest.mark.parametrize(
    ("title", "source_levels", "level"),
    [
        ("Junior Frontend Developer", [], "junior"),
        ("Software Engineer Intern", [], "intern"),
        ("Graduate Software Engineer", [], "entry"),
        ("Senior Backend Engineer", ["Entry-level"], "senior"),
        ("Staff Engineer", [], "lead"),
        ("Engineering Manager", [], "lead"),
        ("Software Engineer", ["Entry-level"], "entry"),
        ("Software Engineer", ["Midweight"], "mid"),
        ("Software Engineer", [], "unspecified"),
    ],
)
def test_seniority(title, source_levels, level):
    assert classify_seniority(title, source_levels) == level


def test_skills_are_detected_without_false_positives():
    skills = extract_skills("Frontend Engineer", ["react"], "We use TypeScript, Next.js and Tailwind. Rest of team.")
    assert skills[:5] == ["TypeScript", "React", "Next.js", "Tailwind"][:5] or set(skills) >= {
        "TypeScript",
        "React",
        "Next.js",
        "Tailwind",
    }
    assert "REST APIs" not in skills
    assert "Machine" not in " ".join(skills)
    assert "AI" not in extract_skills("Email Developer", [], "Build responsive HTML emails")


def test_web_skill_list_matches_worker():
    """apps/web/src/lib/skills.ts must list the same skills and patterns as SKILLS here."""
    import json
    import re
    from pathlib import Path

    from jobpilot.classify import SKILLS

    ts_file = Path(__file__).resolve().parents[3] / "apps" / "web" / "src" / "lib" / "skills.ts"
    if not ts_file.exists():  # the worker can be installed on its own
        return
    pairs = re.findall(r'^\s*\[("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\],$', ts_file.read_text(), re.MULTILINE)
    web = {json.loads(n): json.loads(p) for n, p in pairs}
    worker = {name: rx.pattern[len("(?<![a-z0-9])(?:") : -len(")(?![a-z0-9])")] for name, rx in SKILLS.items()}
    assert web == worker
