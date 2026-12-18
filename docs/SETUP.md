# Setup guide: from zero to a live JobPilot

Everything here is free. It takes about 30 minutes, once. Do the steps in order.

You will create:

| What | Where | Why |
| --- | --- | --- |
| Database and sign-in | Supabase | Stores jobs, accounts, saved lists and profiles |
| E-mail sending | Brevo (free SMTP) | Delivers confirmation, reset and code e-mails to any address |
| Scheduled worker | GitHub Actions (this repo) | Collects jobs twice a day |
| Website | Vercel | The dashboard you open every day |
| Google for Jobs key (optional) | RapidAPI (JSearch) | Adds LinkedIn / Indeed postings indexed by Google |

---

## 1. Supabase (database and sign-in)

1. Go to <https://supabase.com>, sign in with GitHub, and click **New project**.
   - Name: `jobpilot`. Region: the one closest to you (for Pakistan, **South Asia (Mumbai)**).
   - Set a strong database password and keep it somewhere safe.
2. When the project is ready, open **SQL Editor → New query**. Paste
   [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) and click **Run**.
   Then do the same with [`0002_multi_user.sql`](../supabase/migrations/0002_multi_user.sql) and
   [`0003_master_cv.sql`](../supabase/migrations/0003_master_cv.sql), then
   [`0004_applications.sql`](../supabase/migrations/0004_applications.sql) and
   [`0005_mock_interviews.sql`](../supabase/migrations/0005_mock_interviews.sql), in that order. Already set up?
   Run only the ones you haven't run yet.
   Each should end with "Success. No rows returned".
3. **Authentication → Sign In / Providers → Email:** keep **Enable Email provider** and **Confirm email** on,
   and keep **Allow new users to sign up** on. Set **Minimum password length** to 8. Save.
4. **Project Settings → API Keys.** Copy three values for later:
   - Project URL (looks like `https://abcd.supabase.co`)
   - **Publishable key** (`sb_publishable_...`), safe for the website
   - **Secret key** (`sb_secret_...`), **never** put it in the website or in Git

> Older projects show "anon" and "service_role" keys instead. They work too: anon = publishable,
> service_role = secret.

## 1b. Free e-mail sending with Brevo (needed for sign-up and password reset)

Supabase's built-in e-mail only delivers to members of your Supabase team, so real users would never get
their confirmation links. Brevo's free plan sends 300 e-mails a day.

1. Create a free account at <https://www.brevo.com>.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender.** Use the Gmail address you want e-mails to
   come from (for example your own), and confirm it from the e-mail Brevo sends you.
3. **SMTP & API → SMTP tab → Generate a new SMTP key.** Copy the key. Note the **SMTP server**
   (`smtp-relay.brevo.com`), **Port** (`587`) and **Login** shown on that page.
4. In Supabase: **Authentication → Emails → SMTP Settings → Enable custom SMTP** and fill in:
   - Sender e-mail: the sender you verified in step 2. Sender name: `JobPilot`
   - Host `smtp-relay.brevo.com`, port `587`, username = the Brevo **Login**, password = the **SMTP key**
   Save. Supabase tests the connection when you save.
5. **Authentication → Rate Limits:** set "Rate limit for sending emails" to about `100` per hour.
6. **Authentication → Emails → Templates:**
   - **Magic Link**: add the line `Your sign-in code: {{ .Token }}` so "Sign in with a code" works.
   - The **Confirm signup** and **Reset password** templates already contain the link; you can reword them.

> Tip: without your own domain, some e-mails may land in spam the first time. Mark one as "Not spam".
> Later you can add a domain in Brevo for better delivery.

### Optional: a CAPTCHA against bots (free)

1. In Cloudflare (free account) open **Turnstile → Add widget**, add your Vercel domain and `localhost`.
2. Copy the **site key** and the **secret key**.
3. Supabase: **Authentication → Attack Protection → Enable CAPTCHA protection**, choose **Turnstile**, paste the
   secret key.
4. Vercel: add the environment variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = the site key, and redeploy.
   The forms then show the check automatically.

## 2. JSearch key (optional, recommended)

1. Go to <https://rapidapi.com>, create a free account and search for **JSearch**.
2. Open **Pricing**, choose the free **Basic** plan and subscribe.
3. Copy your **X-RapidAPI-Key** from the endpoint page.

The free plan has a small monthly limit. JobPilot uses 4 requests a day, in the morning run only.

## 3. GitHub secrets and the first collection

1. In this repository: **Settings → Secrets and variables → Actions → New repository secret.** Add:
   - `SUPABASE_URL`: the Project URL
   - `SUPABASE_SECRET_KEY`: the secret key
   - `JSEARCH_API_KEY`: the RapidAPI key (skip if you didn't make one)
2. Open the **Actions** tab. If GitHub asks, click **I understand my workflows, enable them**.
3. Click **Collect jobs → Run workflow**, tick "Also query Google for Jobs" if you added the key, and run.
   After 1 to 2 minutes the run turns green. Its log ends with `Stored N jobs in Supabase`.

From now on it runs by itself at 07:47 and 19:47 Pakistan time. Regular runs also keep the free
Supabase project from pausing for inactivity.

## 4. Vercel (the website)

1. Go to <https://vercel.com>, sign in with GitHub, click **Add New → Project** and import `Jobpilot-ai`.
2. **Root Directory:** click **Edit** and choose `apps/web`.
3. **Environment Variables:**
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the publishable key
   - `NEXT_PUBLIC_SITE_URL` = your Vercel link (add it after the first deploy, then redeploy)
   - `GROQ_API_KEY` = your free key from <https://console.groq.com> → API Keys (for AI cover letters and CV import).
     It has no `NEXT_PUBLIC_` prefix, so it stays on the server.
   - Optional: `GROQ_MODEL` (default `openai/gpt-oss-20b`) and `AI_DAILY_LIMIT` (AI requests per user per day,
     default 20, at most 30)
4. Click **Deploy**. When it finishes you get a link like `https://jobpilot-xyz.vercel.app`.
5. Back in Supabase, open **Authentication → URL Configuration** and set:
   - Site URL: your Vercel link
   - Redirect URLs: add `https://jobpilot-xyz.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback`
     for local testing)

## 5. Free error monitoring and uptime check (optional, recommended)

**Sentry (errors):**

1. Create a free account at <https://sentry.io> (the Developer plan is free). Create a project, platform **Next.js**,
   name `jobpilot`.
2. Copy the **DSN** shown on the setup page (or **Project Settings → Client Keys (DSN)**).
3. Vercel → your project → **Settings → Environment Variables**: add `NEXT_PUBLIC_SENTRY_DSN` = the DSN. Redeploy.
4. Optional, for readable stack traces: in Sentry, **Settings → Auth Tokens → Create New Token**, then add
   `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` (your organization slug) and `SENTRY_PROJECT` = `jobpilot` in Vercel.

Only errors are sent, with no cookies, headers, query strings or user details.

**Uptime check:** in this repository open **Settings → Secrets and variables → Actions → Variables → New repository
variable**, name `SITE_URL`, value your Vercel link. The **Uptime check** workflow then opens the site every 30
minutes, and GitHub e-mails you if it is down three times in a row.

## 6. Create your account

Open your Vercel link → **Create an account** → open the confirmation e-mail → click the link. You are signed
in. Anyone else can sign up the same way; each person sees only their own saved jobs and profile.

---

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "The app couldn't send the e-mail" | Custom SMTP isn't set up or the Brevo key is wrong (step 1b.4). |
| No e-mail arrives | Check spam. Check Brevo → **Transactional → Logs**. Check Supabase rate limits (step 1b.5). |
| Confirmation link says "expired" | Links work once and expire. Sign in to get "Send the confirmation link again". |
| Link opens localhost or the wrong site | Fix **Site URL** and **Redirect URLs** (step 4.5) and `NEXT_PUBLIC_SITE_URL`. |
| Signed in, but "Couldn't load jobs" | Migration `0002_multi_user.sql` wasn't run (step 1.2). |
| "No jobs collected yet" | Run the **Collect jobs** workflow (step 3.3) and check its log. |
| A source shows an error in the log | One broken source never stops the others. It is usually temporary; check the next run. |
| Cover letter says "Written from a template" | `GROQ_API_KEY` isn't set in Vercel, or today's AI limit was used. |
| "Save as PDF" makes two pages | Shorten points in the master CV; the tailor page warns when the CV runs past one page. |
| "Sign in with a code" e-mail has no code | Add `{{ .Token }}` to the Magic Link template (step 1b.6). |

## Running without any accounts (demo mode)

Leave the Supabase variables empty and the website runs in demo mode: no sign-in, and jobs come
from `data/jobs.snapshot.json`, written by `python -m jobpilot run --dry-run --out ../../data/jobs.snapshot.json`
in `services/worker`. Without that file it shows six fictional sample jobs.

## Company replies from Gmail (optional)

1. Supabase → SQL Editor: run `supabase/migrations/0006_gmail_replies.sql`.
2. [Google Cloud Console](https://console.cloud.google.com/): create a project, then **APIs & Services → Library → Gmail API → Enable**.
3. **OAuth consent screen**: User type *External*, app name *JobPilot*, your e-mail. Add the scope `.../auth/gmail.readonly`. Under **Test users**, add every Gmail address that will connect.
4. **Credentials → Create credentials → OAuth client ID → Web application**. Authorised redirect URI: `https://YOUR-SITE/api/gmail/callback`.
5. Vercel → Settings → Environment Variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GMAIL_TOKEN_KEY` (any long random string, e.g. `openssl rand -base64 32`). Redeploy.

While the Google app is in *Testing*, Google ends each connection after 7 days; the Applications page then shows "Connect Gmail again". Making it permanent needs Google's verification of the Gmail scope.
