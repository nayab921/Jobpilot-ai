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
