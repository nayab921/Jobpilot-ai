# Setup guide: from zero to a live JobPilot

Everything here is free. It takes about 30 minutes, once. Do the steps in order.

You will create:

| What | Where | Why |
| --- | --- | --- |
| Database and sign-in | Supabase | Stores jobs and your saved/hidden list; sends sign-in codes |
| Scheduled worker | GitHub Actions (this repo) | Collects jobs twice a day |
| Website | Vercel | The dashboard you open every day |
| Google for Jobs key (optional) | RapidAPI (JSearch) | Adds LinkedIn / Indeed postings indexed by Google |

---

## 1. Supabase (database and sign-in)

1. Go to <https://supabase.com>, sign in with GitHub, and click **New project**.
   - Name: `jobpilot`. Region: the one closest to you (for Pakistan, **South Asia (Mumbai)**).
   - Set a strong database password and keep it somewhere safe.
2. When the project is ready, open **SQL Editor → New query**. Paste the whole file
   [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) and click **Run**.
   You should see "Success. No rows returned".
3. In a new query, add your e-mail to the allow-list (lower case) and run it:

   ```sql
   insert into public.allowed_users (email) values ('your.email@gmail.com');
   ```

4. **Authentication → Users → Add user → Create new user.** Enter the same e-mail, any password, and
   tick **Auto confirm user**. (JobPilot only sends codes to users that already exist.)
5. **Authentication → Sign In / Providers → Email:** turn **off** "Allow new users to sign up", then save.
6. **Authentication → Emails → Magic Link** template: make sure the body contains `{{ .Token }}` so the
   e-mail shows a 6-digit code. For example, add the line `Your code: {{ .Token }}`. Save.
7. **Project Settings → API Keys.** Copy three values for later:
   - Project URL (looks like `https://abcd.supabase.co`)
   - **Publishable key** (`sb_publishable_...`), safe for the website
   - **Secret key** (`sb_secret_...`), **never** put it in the website or in Git

> Older projects show "anon" and "service_role" keys instead. They work too: anon = publishable,
> service_role = secret.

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
4. Click **Deploy**. When it finishes you get a link like `https://jobpilot-xyz.vercel.app`.
5. Back in Supabase, open **Authentication → URL Configuration** and set:
   - Site URL: your Vercel link
   - Redirect URLs: add `https://jobpilot-xyz.vercel.app/auth/callback`

## 5. Sign in

Open your Vercel link, enter your e-mail, and type the 6-digit code from the e-mail. Done.

---

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "Couldn't send a code" | The user doesn't exist yet (step 1.4), or Supabase's free e-mail limit was hit. Wait an hour and retry. |
| Signed in, but "Couldn't load jobs" | Your e-mail isn't in `allowed_users`, or it has capital letters. Re-run step 1.3 in lower case. |
| "No jobs collected yet" | Run the **Collect jobs** workflow (step 3.3) and check its log. |
| A source shows an error in the log | One broken source never stops the others. It is usually temporary; check the next run. |
| E-mail has a link, not a code | Add `{{ .Token }}` to the Magic Link template (step 1.6). The link also works if step 4.5 is done. |

## Running without any accounts (demo mode)

Leave the Supabase variables empty and the website runs in demo mode: no sign-in, and jobs come
from `data/jobs.snapshot.json`, written by `python -m jobpilot run --dry-run --out ../../data/jobs.snapshot.json`
in `services/worker`. Without that file it shows six fictional sample jobs.
