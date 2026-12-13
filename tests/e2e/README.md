# End-to-end auth test

Drives the real app in a browser against `fake_supabase.py`, a small stand-in for Supabase Auth that keeps
"sent" e-mails in an outbox instead of mailing them. It checks 22 things: sign-up rules, the confirmation
link, unconfirmed log-in, resend, sign-in and sign-out, wrong passwords, forgot/reset password (including
no e-mail enumeration and no password reuse), one-time codes, and open-redirect protection.

```bash
pip install playwright && python -m playwright install chromium
python tests/e2e/fake_supabase.py &          # fake Auth on 127.0.0.1:54321
cd apps/web
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test NEXT_PUBLIC_SITE_URL=http://localhost:3102
npm run build && PORT=3102 npm start &
cd ../../tests/e2e && python auth_flow.py     # prints PASS/FAIL per check, then "22/22 passed"
```

# Phase 3 test: master CV, tailored CV and cover letters

`phase3_flow.py` runs in demo mode. It fills the master CV in the editor (with the fictional `cv_fixture.json`),
checks that an unsafe link is refused, tailors the CV to the best-matching AI job, prints it and checks it is
exactly one A4 page, downloads the LaTeX file, and writes a cover letter. Run it three ways:

```bash
cd apps/web && JOBPILOT_DEMO=1 npm run build
# 1. No AI key: template letter
JOBPILOT_DEMO=1 PORT=3100 npm start &
cd ../../tests/e2e && EXPECT_AI=none APP=http://localhost:3100 python phase3_flow.py cv_fixture.json

# 2. AI that invents a skill once (fake Groq): fact check catches it, retry is kept
python fake_groq.py &   # listens on 127.0.0.1:54400
# restart the app with: GROQ_API_KEY=gsk_fake GROQ_BASE_URL=http://127.0.0.1:54400
EXPECT_AI=fixed python phase3_flow.py cv_fixture.json

# 3. AI that always invents skills: the template is shown instead
MODE=always_bad python fake_groq.py &
EXPECT_AI=fallback python phase3_flow.py cv_fixture.json
```
