# Decisions

Short records of choices made while building JobPilot, and why.

1. **No LinkedIn scraping or automation.** LinkedIn's User Agreement forbids bots and scraping, and accounts get
   restricted for it. LinkedIn postings arrive through Google for Jobs (JSearch API), and a link builder opens
   LinkedIn's own search with the right filters.
2. **The human always clicks "Apply".** Auto-applying breaks job-board terms, sends low-quality applications and
   risks accounts. JobPilot prepares everything; submitting stays manual.
3. **Rule-based classification instead of an LLM** for fields, seniority and eligibility. It is free, fast,
   deterministic, explainable and testable. LLMs are saved for the tasks that need language (Phases 2 to 5).
4. **Drop restricted jobs, keep unclear ones.** A wrongly dropped job is a lost chance; a wrongly kept one costs a
   few seconds. Unclear locations are kept and labelled *Check location*.
5. **Trust a board's "Anywhere" less than its description.** We Work Remotely often shows "Anywhere in the World"
   while the description says "Headquarters: Remote - US". The worker reads that line and the description first.
6. **India, UAE and Bangladesh are not "Asia".** A role open only to India is not open to Pakistan, so country names
   count as restrictions; only region words (Asia, APAC, South Asia) count as open to Asia.
7. **Arbeitnow's unknown locations are dropped.** On this mostly-German board, "Remote" or a city usually means
   remote within Germany.
8. **GitHub Actions instead of a server for the worker.** A scheduled job needs no always-on host, costs nothing,
   and its logs are visible in the repository.
9. **Supabase with Row Level Security.** Free Postgres plus auth. Security lives in the database, so a bug in the
   web app still can't expose one user's data to another.
10. **Open sign-up with confirmed e-mails** (changed from a single-user allow-list). Anyone can use the tool; an
    account only works after its e-mail is confirmed. Password and one-time-code sign-in are both offered.
16. **Brevo as the free SMTP server.** Supabase's own mailer only reaches the project's team. Brevo's free plan
    sends 300 e-mails a day and accepts a verified Gmail sender, so no domain is needed to start.
17. **Auth errors never reveal whether an e-mail is registered** (sign-up, reset and code forms give the same
    answer either way), and post-login redirects only accept same-site paths.
11. **JSearch only in the morning run.** The free plan's monthly cap allows about 4 requests a day.
12. **Descriptions stored as plain text.** Third-party HTML is never rendered, which removes a whole class of XSS risk.
13. **Next.js 16 with Cache Components.** The page shell renders instantly and the job list streams in.
    Time-dependent reads call `io()` so they are never baked into a static page.
14. **Demo mode.** The dashboard runs with no accounts, from a local snapshot or fictional sample data, which makes it
    easy to develop and to show in interviews.
15. **No listings in the repository.** Snapshots are git-ignored and README screenshots use fictional jobs, respecting
    the sources' terms about redistributing their data.
18. **Tailoring never writes CV text.** It only chooses, orders and trims lines from the master CV. The one place an
    LLM writes is the cover letter, which is checked against the CV before it is shown.
19. **PDF through the browser's print, not a server.** Vercel's free tier has no TeX. An A4 page in Latin Modern with
    print CSS gives the same look; the LaTeX source is offered too for anyone who wants pdflatex or Overleaf.
20. **Experience stays in time order**, because recruiters expect it; only projects are reordered by relevance.
21. **A database-enforced AI cap per user.** Sign-up is open, so one account must not be able to use up the shared
    free Groq quota. The limit lives in SQL, where the browser can't change it.
22. **The tracker extends `job_status` instead of adding a table.** A job is saved, hidden or at one stage, never two,
    so one row per user and job keeps the states consistent and reuses the existing policies.
23. **History comes from a trigger.** Users have read-only access to `application_events`, so the weekly summary and
    timeline reflect real changes, not whatever a client sends.
24. **Tracked jobs outlive the 60-day cleanup.** Losing an application because its posting expired would break the
    tracker, so cleanup moved into a database function that skips tracked jobs.
25. **Dates in Pakistan time.** Follow-up dates and interview times are entered and shown in Asia/Karachi (UTC+5, no
    daylight saving), because that's where the user is, even though the server runs in UTC.
26. **Reminders inside the app, no e-mail or calendar access.** Follow-ups appear on the board and in the sidebar,
    with a draft to send from the user's own account. That keeps the app free and avoids asking for Gmail permissions.
27. **Rules first, AI second, for interview feedback.** Rule-based scoring is instant, free and always available, and
    it rewards what interviewers listen for. AI adds one review per session instead of one call per answer, so a mock
    interview costs one request of the daily quota.
28. **Browser voice instead of ElevenLabs for now.** The browser can read questions aloud and turn speech into text
    for free. ElevenLabs sounds better but needs a key and its free plan is only minutes a month, so it stays optional.
29. **Gap questions stay honest.** For a skill the job wants and the CV lacks, the prep sheet asks how you'd learn it,
    and the scorer flags any other skill an answer claims that isn't on the CV.
