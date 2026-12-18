# JobPilot AI

[![CI](https://github.com/nayab921/Jobpilot-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/nayab921/Jobpilot-ai/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E)

**A personal AI job-search copilot for remote software roles that a developer in Pakistan can actually apply to.**

Twice a day, JobPilot collects fresh remote jobs from public job-board APIs (and LinkedIn / Indeed postings through Google for Jobs), throws out anything that is not a software role or is limited to other countries, labels every job with *who can apply*, and shows them in a fast, filterable dashboard. Later phases add a CV match score, a tailored CV and cover letter for each job, an application tracker and mock interviews. The final "Apply" click always stays with the human.

> **Live demo:** [jobpilot-ai-olive.vercel.app](https://jobpilot-ai-olive.vercel.app) · **Status:** all six phases complete, with multi-user accounts

![JobPilot dashboard](docs/screenshots/dashboard-light.png)

<details>
<summary>Tailored CV, application pack, tracker, interview prep, dark mode and mobile</summary>

![Tailored one-page CV for a job](docs/screenshots/tailored-cv.png)
![Application pack with cover letter and form answers](docs/screenshots/apply-pack.png)
![Application tracker](docs/screenshots/tracker.png)
![Interview prep and mock interview history](docs/screenshots/interview-prep.png)
![Dark mode](docs/screenshots/dashboard-dark.png)
![LinkedIn and Google Jobs link builder](docs/screenshots/search-links.png)
<img src="docs/screenshots/mobile.png" alt="Mobile view" width="320">

</details>

_Screenshots use fictional sample jobs._

## Why I built it

Most "remote" jobs are quietly limited to the US or EU, and job boards rarely say so clearly. Checking every posting by hand wastes hours. JobPilot does that check automatically and explains its answer for each job, so I only spend time on roles I can really get.

## Features

- **Real, fresh jobs only.** Every job keeps its original posting date and source link. Jobs older than 21 days, expired jobs and jobs no source has listed for 2 days drop out automatically.
- **"Can I apply from Pakistan?"** Each job is labelled *Open worldwide*, *Lists Pakistan*, *Open to Asia*, *Check location* or *Pakistan only*. Rules read structured country and time-zone data where a board provides it, and also catch hidden limits in descriptions, such as "Remote - US", "must reside in Canada" or "security clearance".
- **Software roles only, by field.** Frontend, backend, full stack, mobile, AI/ML, data, QA, DevOps, security and UI/UX design, plus 40 detected skills and an experience level for every job.
- **Duplicate removal** across boards, keeping the most reliable copy and the earliest real posting date.
- **Fast filters in the URL**, so any filtered view can be bookmarked: field, level, who can apply, posted within, and search.
- **Save and hide** jobs, with optimistic UI updates.
- **Explainable match score (Phase 2).** Paste your CV and JobPilot reads your skills. Every job gets a 0–100 score built from named parts (skills 50, field 20, level 15, location 10, freshness 5), with the skills you have and the ones worth learning. Sort by best match.
- **Tailored CV for every job (Phase 3).** A master CV editor holds every true fact once. For each job, JobPilot moves the most relevant projects and skills to the top, keeps it to one page, and shows what changed. Download it as a PDF in the original LaTeX look (Latin Modern) or as a LaTeX file for Overleaf. **Nothing is invented**: tailoring only chooses and orders existing lines.
- **Fact-checked cover letters.** Written with Groq's free LLM from your CV only. A checker rejects any skill your CV doesn't contain, retries once, and otherwise falls back to an honest template. Works without an AI key too.
- **Application pack and tracker (Phase 4).** One page per job with the tailored CV, a saved cover letter and ready answers to the questions most forms ask, each with a copy button. You submit on the job site yourself, then press "I've applied". A board tracks saved, applied, interview, offer and rejected jobs with notes, interview times and a full history. After 7 days without a reply you get a follow-up reminder with a draft e-mail, and a weekly summary shows your reply rate and which fields reply most.
- **Interview prep and mock interviews (Phase 5).** For each job, a printable prep sheet lists the questions you're likely to hear, grouped by type, with the project or job from your CV that answers each one and an honest plan for skills you don't have yet. A mock interview asks six questions one at a time with a timer, scores each answer instantly (structure, a result, numbers, real evidence, the right skill) and gives the three most useful fixes. With AI on, the whole session gets one review at the end. History shows your score trend. Questions can be read aloud and answered by speaking, using the browser's built-in voice features, free.
- **LinkedIn without scraping.** LinkedIn doesn't allow bots, so a link builder opens LinkedIn's own job search with remote, worldwide, level and "past 24 hours" filters already set.
- **Accounts for everyone.** Sign up with e-mail confirmation, password or one-time-code sign-in, and password reset, with e-mails sent free through Brevo. Every user's saved jobs and profile are private.
- **Polished UI.** Responsive from 360 px up, light and dark themes, keyboard focus states, reduced-motion support and streaming loading states.
- **Accessible.** Checked with axe (WCAG 2.1 AA) on every page in both themes with no issues: 4.5:1 text contrast, labelled fields, ordered headings, a skip-to-content link and full keyboard use.
- **Monitored for free (Phase 6).** Sentry's free plan reports errors from the browser and the server, with cookies, headers, query strings and user data stripped before sending. A GitHub Actions uptime check opens the live site every 30 minutes and e-mails on failure.

## Architecture

```mermaid
flowchart LR
    subgraph Sources["Public job sources"]
        H[Himalayas API]
        R[Remotive API]
        O[Remote OK API]
        J[Jobicy API]
        W[We Work Remotely RSS]
        A[Arbeitnow API]
        G["JSearch: Google for Jobs<br/>(LinkedIn, Indeed, Glassdoor)"]
    end

    subgraph Worker["Python worker on GitHub Actions (cron, twice a day)"]
        F[Fetch with retries] --> C[Classify: software? field, skills, level]
        C --> E[Eligibility from Pakistan]
        E --> D[De-duplicate]
    end

    Sources --> F
    D -->|"upsert (secret key)"| DB[("Supabase Postgres<br/>Row Level Security")]
    DB -->|"signed-in user, RLS"| Web["Next.js 16 dashboard on Vercel"]
    Web --> U((Me))
    U -->|Apply click| Boards[Original job posting]
```

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript, Tailwind CSS 4, Zod |
| AI | Groq (free tier, OpenAI-compatible API) for cover letters and CV import |
| Backend worker | Python 3.11+, httpx, rule-based classification, pytest, ruff |
| Database and auth | Supabase Postgres, Row Level Security, e-mail one-time codes |
| Automation | GitHub Actions: scheduled collection, uptime check and CI |
| Monitoring | Sentry (free plan, errors only, no personal data) |
| Hosting | Vercel (web), GitHub Actions (worker), Supabase free tier |

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Security

- **Row Level Security on every table.** Signed-in users can read the shared job list, but each user can only read and write their own saved jobs and profile; anonymous requests get nothing. Tested against a real Postgres instance with two users.
- **Careful sign-in.** Confirmed e-mails only, password rules with a strength meter, no account enumeration in any form, same-site-only redirects after login, other devices signed out after a password reset, optional Cloudflare Turnstile CAPTCHA, and Supabase's rate limits. A 22-step browser test covers every flow ([tests/e2e](tests/e2e)).
- **The secret database key never reaches the browser.** It is used only by the worker, from GitHub Actions secrets. The web app uses the publishable key plus the user's session.
- **No open sign-ups.** Codes are only sent to users that already exist, and errors don't reveal whether an e-mail is registered.
- **Third-party content is treated as untrusted.** Job descriptions are converted to plain text (never rendered as HTML), links are limited to `http(s)`, and URL parameters are validated against allow-lists.
- **AI safety.** Job descriptions are fenced as untrusted data in prompts, generated letters and form answers are checked against the CV, each user has a daily AI cap enforced by a database function they can't bypass, and the Groq key never leaves the server.
- **LaTeX safety.** Every character with a special meaning in LaTeX is escaped, so text like `\input{...}` in a CV is printed, never executed (verified by compiling with pdflatex).
- **History users can't forge.** The application timeline is written by a database trigger; users can read their own history but have no permission to write it.
- **Hardened responses:** `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and HSTS.

## Run it locally

You need Python 3.11+ and Node.js 22+.

```bash
# 1. Collect real jobs into a local file (no accounts needed)
cd services/worker
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
python -m jobpilot run --dry-run --out ../../data/jobs.snapshot.json

# 2. Start the dashboard in demo mode (reads that file, no sign-in)
cd ../../apps/web
npm install
npm run dev   # http://localhost:3000
```

To go live with Supabase, Vercel and the scheduled worker, follow **[docs/SETUP.md](docs/SETUP.md)**.

## Tests

```bash
cd services/worker && pytest -q        # 85 tests: eligibility, classification, parsers, store
cd apps/web && npm test                # 102 tests: filters, match, tailoring, cover letters, tracker, answers, interviews
cd apps/web && npm run lint && npm run typecheck
```

Browser tests in [tests/e2e](tests/e2e) drive the real app: sign-in (22 checks), CV and cover letter (10),
application pack and tracker (29), and interview prep (32).

## Roadmap

The detailed checklist lives in [docs/ROADMAP.md](docs/ROADMAP.md).


| Phase | What it adds | Status |
| --- | --- | --- |
| 1 | Job collection, eligibility rules, dashboard, sign-in, LinkedIn link builder | Done |
| 2 | Explainable match score from your profile and CV, missing skills, sort by best match | Done |
| 3 | Tailored one-page CV (LaTeX look, true facts only), PDF and LaTeX downloads, fact-checked cover letter | Done |
| 4 | Application pack and tracker: applied, interview, offer, rejected; follow-up reminders, weekly summary | Done |
| 5 | Interview prep sheet per job, mock interviews with scored feedback, practice history, browser voice | Done |
| 6 | Live demo, error monitoring and uptime check, accessibility pass | Done |

## Data sources and fair use

JobPilot reads only public APIs and feeds that each site publishes for this purpose, credits the source on every job and links back to the original posting. Remotive listings arrive 24 hours late by Remotive's own terms. No listings are stored in this repository. It's a personal tool and not a job board.

## License

MIT © Nayab Zahra
