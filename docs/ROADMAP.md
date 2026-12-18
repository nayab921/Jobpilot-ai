# JobPilot AI roadmap

The full plan from setup to the last feature. Ticked items are built, tested and pushed.
"You" items are steps only the account owner can do (accounts, keys, clicks in dashboards).

## Phase 0: Foundations

- [x] Repository structure: `apps/web`, `services/worker`, `supabase/migrations`, `docs`, `tests`
- [x] Database schema with Row Level Security
- [x] CI on every push: worker lint and tests, web lint, types, tests and build
- [x] README, setup guide, architecture notes and decision log
- [ ] **You:** create the Supabase project and run the three migrations ([SETUP.md §1](SETUP.md))
- [ ] **You:** set up Brevo SMTP for e-mails ([SETUP.md §1b](SETUP.md))
- [ ] **You:** add GitHub secrets and run "Collect jobs" once ([SETUP.md §3](SETUP.md))
- [ ] **You:** deploy the website on Vercel ([SETUP.md §4](SETUP.md))
- [ ] **You:** add `GROQ_API_KEY` in Vercel for AI cover letters and CV import ([SETUP.md §4](SETUP.md))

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

- [x] Master CV editor: contact, summary, education, skills, projects, experience, activities, with live preview
- [x] "Fill from my CV text with AI" import (reviewed by the user before saving)
- [x] Choose and order the most relevant projects, bullets and skills for each job (no invented facts)
- [x] One-page A4 PDF in the same LaTeX style (Latin Modern font), plus a LaTeX file for Overleaf
- [x] Cover letter with Groq, fact-checked against the CV, one retry, safe template fallback; works without a key
- [x] "What changed for this job" list
- [x] Security: LaTeX escaping, prompt-injection fencing, validated CV schema, per-user daily AI cap in the database
- [x] Tests: unit tests for schema, tailoring, LaTeX and letters; browser test with a fake AI that invents skills
- [x] Answers to common application questions (built in Phase 4's application pack)

## Phase 4: Apply and track

- [x] Migration 0004: application fields, stage history written by a trigger, cleanup that keeps tracked jobs (tested on Postgres 16)
- [x] "Prepare application" pack: tailored CV, saved cover letter, form answers with copy buttons, link to the original posting
- [x] Form answers: templates from the master CV, optional AI for the open questions, each AI answer fact-checked
- [x] Mark as applied with one click (the final submit on the job site stays manual)
- [x] Tracker board: saved → applied → interview → offer / rejected, with notes, interview time and history
- [x] Follow-up reminders after 7 days without a reply, with a draft e-mail; due count in the sidebar
- [x] Weekly summary: applications sent, replies, interviews, reply rate and which fields reply most
- [x] Tests: 14 unit tests, browser test (29 checks, 30 with the fake AI), sign-up test still 22/22

## Phase 5: Interview preparation

- [x] Migration 0005: mock interview history, own-row RLS, size checks, at most 200 sessions per user (tested on Postgres 16)
- [x] Prep sheet per job: skills to expect and to brush up, likely questions in six groups, which CV item answers each one, questions to ask them, printable
- [x] General practice sheet for any software role, from the CV alone
- [x] Mock interview: six questions one at a time, a timer, hints, instant scored feedback, resume after reload, questions rotate between rounds
- [x] Results: score out of 100, scores by area, what to practise next; one AI review per session (fenced, quota-limited) when AI is set up
- [x] Practice history with a score trend; delete sessions
- [x] Voice, free: questions read aloud and answers by speaking, using the browser's own speech features
- [ ] Optional later: ElevenLabs voices (needs an API key; the free plan is about 10 to 15 minutes a month)
- [x] Tests: 21 unit tests, browser test (32 checks, 34 with the fake AI)

## Phase 6: Polish and launch

- [x] Fresh screenshots in the README
- [ ] Live demo link in the README (after the Vercel deploy)
- [x] Error monitoring and uptime check (free tiers)
- [x] Accessibility pass (keyboard, screen reader, contrast)
- [x] LinkedIn post and CV entry (kept outside the repo)
