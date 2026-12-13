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
| `jobs` | worker (secret key) | allowed users | unique `(source, source_id)`; indexes on date, fields, skills |
| `job_status` | allowed users | allowed users | saved / hidden; grows into the tracker in Phase 4 |
| `preferences` | the user | the user | default filters per user |
| `ingest_runs` | worker | allowed users | per-source counts and errors |
| `allowed_users` | you, in SQL Editor | the user (own row) | the allow-list behind every policy |

## Later phases

- **Phase 2, match score:** embed the CV and each job description (free Gemini embeddings), store a score and
  missing skills per job, and sort by score.
- **Phase 3, tailoring:** a small FastAPI service renders the CV from the same LaTeX template, choosing and
  ordering only true facts from a master profile, and drafts a cover letter with an LLM (Groq free tier).
- **Phase 4, tracker:** extend `job_status` with dates, notes and follow-up reminders.
- **Phase 5, interview prep:** a question list per job and a mock interviewer that scores answers.
