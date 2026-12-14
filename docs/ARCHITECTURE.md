# Architecture

## Repository layout

```
Jobpilot-ai/
├── apps/web/                 Next.js 16 dashboard (TypeScript, Tailwind 4)
│   └── src/
│       ├── app/              routes: jobs list, LinkedIn link builder, login, auth callback, server actions
│       ├── components/       job row, job panel, filters, badges, theme toggle, navigation
│       ├── lib/              data access, filters, formatting, search links, demo mode, Supabase client
│       └── proxy.ts          refreshes the session and redirects signed-out visitors to /login
├── services/worker/          Python job collector
│   ├── jobpilot/sources/     one module per job source
│   ├── jobpilot/classify.py  software role? field, skills, seniority
│   ├── jobpilot/eligibility.py  can someone in Pakistan apply?
│   ├── jobpilot/pipeline.py  fetch → classify → filter → de-duplicate
│   ├── jobpilot/store.py     writes to Supabase via its REST API
│   └── tests/                pytest suite (no network: responses are mocked)
├── supabase/migrations/      database schema, grants and Row Level Security
├── .github/workflows/        CI and the twice-daily "Collect jobs" run
└── docs/                     setup guide, architecture, decisions
```

## Data flow

1. **Collect.** GitHub Actions starts the worker at 02:47 and 14:47 UTC. Each source is fetched with retries.
   A failing source is logged and skipped; the others continue.
2. **Classify.** Titles and tags decide whether a job is a software role, which fields it belongs to,
   which skills it mentions and its seniority. The rules are plain regular expressions, so every label can be
   explained and is covered by tests.
3. **Eligibility.** Structured country and time-zone lists are trusted first. Free-text locations are read next.
   Descriptions are then scanned for hidden limits ("Remote - US", "must reside in", "security clearance").
   Anything limited to other countries is dropped. Unclear cases are kept and labelled *Check location*.
4. **De-duplicate.** The same company and title from several boards becomes one job. The most reliable
   source's copy is kept, with the earliest posting date.
5. **Store.** Jobs are upserted on `(source, source_id)`, so re-runs update rather than duplicate.
   Jobs unseen for 2 days are marked inactive, expired jobs are hidden, and jobs older than 60 days are deleted.
   Each run writes a row to `ingest_runs` that the dashboard uses for "last updated".
6. **Show.** The dashboard reads with the user's own session, so Row Level Security applies to every query.
   Filters live in the URL. The list streams in behind a skeleton (Cache Components + Suspense).
   The job panel loads the full description only for the job you open.

## Database

| Table | Written by | Read by | Notes |
| --- | --- | --- | --- |
| `jobs` | worker (secret key) | every signed-in user | shared; unique `(source, source_id)`; indexes on date, fields, skills |
| `ingest_runs` | worker | every signed-in user | per-source counts and errors |
| `job_status` | the owner | the owner | `(user_id, job_id)`; saved, hidden or a tracker stage, plus applied date, follow-up date, interview time, notes, cover letter and form answers (all size-checked) |
| `application_events` | trigger only | the owner | one row per stage change, for the timeline and weekly summary |
| `mock_interviews` | the owner | the owner | questions, answers and feedback as JSON (size-capped), overall score; role and company copied in; 200 per user |
| `profiles` | the owner | the owner | skills, fields, levels, CV text and the master CV (JSON, size-capped) |
| `ai_usage` | `use_ai_quota()` only | the owner | AI requests per user per day |

Every per-user row carries `user_id`, which defaults to `auth.uid()`, and its policy is
`user_id = auth.uid()` for both reading and writing.

## Sign-in flows

| Flow | Pages | What happens |
| --- | --- | --- |
| Sign up | `/signup` | Supabase stores the account unconfirmed and e-mails a link (via Brevo SMTP) |
| Confirm | `/auth/callback` | The link's code or token is verified, a session cookie is set, the user lands on the dashboard |
| Sign in | `/login` | E-mail and password; unconfirmed accounts get "send the link again" |
| Code sign-in | `/login/code` | A 6-digit one-time code by e-mail, for existing accounts only |
| Forgot password | `/forgot-password` → e-mail → `/auth/callback` → `/reset-password` | The link opens a short recovery session; saving a new password signs out other devices |

## Tailored CVs (Phase 3)

```mermaid
flowchart LR
    M[(Master CV<br/>profiles.master_cv)] --> T[tailorCv: rank projects,<br/>bullets and skills by the job]
    J[Job: title, skills,<br/>description] --> T
    T --> P[CvDocument: A4 page,<br/>Latin Modern] --> PDF[Browser print → PDF]
    T --> L[toLatex: escaped source] --> TEX[.tex for Overleaf]
    T --> C[Cover letter prompt<br/>job fenced as data] --> G[Groq LLM]
    G --> F{Fact check:<br/>skills ⊆ master CV?}
    F -->|yes| OK[Show AI letter]
    F -->|no, after one retry| TPL[Show template letter]
```

- Tailoring is deterministic and only reorders or drops existing items, so it can be tested and can't hallucinate.
- The LLM writes only the cover letter (and, on request, converts pasted CV text into the master CV, which the
  user reviews before saving).
- `use_ai_quota()` is a `security definer` function that counts requests per user per day; the counter table has
  no write policy, so users can't reset it.

## Applications (Phase 4)

```
job ──► /apply/[id] pack ──► user submits on the job site ──► "I've applied"
                                                              │
         job_status: status=applied, applied_at, follow_up_on = today + 7 (Pakistan time)
         trigger ──► application_events (saved → applied)
                                                              │
/tracker board ◄──────────────────────────────────────────────┘
  move stage (select) ──► stagePatch(): a reply clears the follow-up
  follow-up due ──► draft e-mail ──► "I've followed up" moves it a week ahead
  weeklySummary(): applied, replies and interviews in the last 7 days, reply rate, replies by field
```

- `lib/tracker.ts` holds every rule as pure functions (stages, dates, follow-ups, summary), unit-tested.
- `lib/answers.ts` builds form answers from the master CV. With AI on, the three open questions are rewritten and
  each answer that names a skill the CV lacks is swapped back to the template.
- The worker no longer deletes old jobs directly: `prune_old_jobs()` keeps any job a user has saved or applied to.

## Interview prep (Phase 5)

```
master CV + job ──► prepSheet() ──► /interview/[id]   (or /interview/general)
                         │
                         └─► pickMockQuestions(round) ──► mock_interviews row ──► /interview/session/[sid]
                                                              │
   each answer ──► scoreAnswer() rules: length, "I" actions, a result, numbers, CV evidence, the right skill,
                   filler words, skills not on the CV ──► score / 10 and the top 3 fixes, saved at once
                                                              │
   "See my results" ──► one Groq review of all answers (answers fenced, parsed and clamped, quota-limited)
                        or the rule scores when AI is off ──► summarizeMock(): score / 100, weakest area
```

- `lib/interview.ts` is pure and unit-tested; the question bank covers the skills JobPilot detects.
- Voice uses the browser's `speechSynthesis` and `SpeechRecognition`, so it costs nothing and needs no key. The button
  only appears where the browser supports it.

## Later phases

- **Phase 2, match score:** embed the CV and each job description (free Gemini embeddings), store a score and
  missing skills per job, and sort by score.
