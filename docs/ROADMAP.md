# JobPilot AI roadmap

The full plan from setup to the last feature. Ticked items are built, tested and pushed.
"You" items are steps only the account owner can do (accounts, keys, clicks in dashboards).

## Phase 0: Foundations

- [x] Repository structure: `apps/web`, `services/worker`, `supabase/migrations`, `docs`, `tests`
- [x] Database schema with Row Level Security
- [x] CI on every push: worker lint and tests, web lint, types, tests and build
- [x] README, setup guide, architecture notes and decision log
- [ ] **You:** create the Supabase project and run the migrations ([SETUP.md §1](SETUP.md))
- [ ] **You:** set up Brevo SMTP for e-mails ([SETUP.md §1b](SETUP.md))
- [ ] **You:** add GitHub secrets and run "Collect jobs" once ([SETUP.md §3](SETUP.md))
- [ ] **You:** deploy the website on Vercel ([SETUP.md §4](SETUP.md))

## Phase 1: Find jobs

- [x] Seven public sources: Himalayas, Remotive, Remote OK, Jobicy, We Work Remotely, Arbeitnow, Google for Jobs (JSearch)
- [x] Keep only software roles; classify field, skills and seniority
- [x] "Can I apply from Pakistan?" label, including hidden limits found in descriptions
- [x] Real posting dates, 21-day window, expiry handling, duplicate removal across boards
- [x] Twice-daily collection on GitHub Actions
- [x] Dashboard: list, job panel, filters in the URL, search, save and hide, light and dark themes, mobile layout
- [x] LinkedIn and Google Jobs link builder (no scraping)
- [x] 84 worker tests and web unit tests

## Phase 1.5: Accounts for everyone

- [x] Sign up with e-mail confirmation link
- [x] Sign in with password, or with a 6-digit code
- [x] Forgot password and reset password; other devices signed out after a reset
- [x] Resend the confirmation link
- [x] Per-user saved jobs and profiles with Row Level Security (tested with two users on real Postgres)
- [x] Security: password rules and strength meter, no account enumeration, same-site redirects only, optional Turnstile CAPTCHA
- [x] 22-step browser test of every auth flow

## Phase 2: Match score

- [x] Profile page: name, headline, skills, fields, levels, CV text (private to each user, RLS)
- [x] Read skills from pasted CV text automatically (same skill list as the worker, kept in sync by a test)
- [x] Explainable 0–100 match score per job: skills 50, field 20, level 15, location 10, freshness 5
- [x] "Matched" and "missing" skills on every job, with a per-part breakdown
- [x] Sort the list by best match
- [x] Tests for the scoring rules (10 cases) and the CV skill reader
- [ ] Later option: semantic similarity with free Gemini embeddings

## Phase 3: Tailored CV and cover letter

- [ ] Master profile: every true fact (education, projects, experience) stored once
- [ ] Choose and order the most relevant projects and skills for each job (no invented facts)
- [ ] Render the CV as a one-page PDF in the same LaTeX style
- [ ] Short cover letter and answers to common form questions, drafted with a free LLM (Groq)
- [ ] "What changed" view comparing the tailored CV with the master CV
- [ ] Tests: no skill appears that isn't in the master profile

## Phase 4: Apply and track

- [ ] "Prepare application" pack: CV PDF, cover letter, answers, link to the original posting
- [ ] Mark as applied with one click (the final submit on the job site stays manual)
- [ ] Tracker board: applied → interview → offer / rejected, with notes and dates
- [ ] Follow-up reminders after 7 days without a reply
- [ ] Weekly summary: applications sent, replies, which fields respond best

## Phase 5: Interview preparation

- [ ] Prep sheet per job: company summary, likely questions from the job description, which of your projects answers which question
- [ ] Mock interview: questions one by one, scored answers with feedback
- [ ] Practice history to see improvement
- [ ] Optional: voice mock interview with ElevenLabs (free plan, about 15 minutes a month)

## Phase 6: Polish and launch

- [ ] Live demo link and fresh screenshots in the README
- [ ] Error monitoring and uptime check (free tiers)
- [ ] Accessibility pass (keyboard, screen reader, contrast)
- [ ] LinkedIn post and CV entry
