# FINORA cloud setup (free, about 20 minutes)

What you get: real accounts, a **hard limit of 50 users**, email codes at signup, password reset, and your portfolio saved in the cloud so it follows you to any device.

## 1. Supabase project (free, no card)
1. Create a project at supabase.com. Copy **Project URL** and the **anon public key** (Project Settings > API).
2. SQL Editor > New query > paste `backend/supabase/schema.sql` > Run. (Safe to run again.)
3. Authentication > Providers > Email: turn **Confirm email ON**.
4. Authentication > Email Templates: in **Confirm signup** and **Reset password**, put `{{ .Token }}` in the body so the email shows a 6 digit code, for example:
   `<p>Your FINORA code is <b>{{ .Token }}</b></p>`
5. Authentication > Rate Limits / SMTP: the built-in mail sender allows only a few emails per hour. For 50 users set a custom SMTP (Resend, Brevo or Gmail app password).
6. Authentication > URL Configuration: set Site URL to your hosted FINORA address.

## 2. The 50 user limit
Enforced **inside the database** (a trigger on signups), so it cannot be bypassed from the browser. A person counts once their email is confirmed, or for 30 minutes after signing up (abandoned signups free their seat). The signup page shows "x of 50 seats taken" and closes when full.
- Change the limit later: `update public.app_config set max_users = 75;`
- Remove a person: Authentication > Users > delete (their data is deleted with them).

## 3. Connect the website
Edit `public/config.js` (or `dist/config.js` after building):
    window.FINORA_FEED = { proxy: 'https://YOUR-WORKER.workers.dev', supabase: { url: 'https://xxxx.supabase.co', anon: 'YOUR_ANON_KEY' }, api: 'https://YOUR-API' };
The anon key is public by design. Your data is protected by row-level security (each user can only read and write their own rows).
**Never** put the `service_role` key in the website.

## 4. Market data Worker (free Cloudflare)
Deploy `worker/finora-feed.js`. Its `/snapshot` route loads all prices in two cached requests shared by everyone, so the free quota (about 100,000 requests/day) lasts. With 50 people each keeping the app open all market day, expect about 75,000 requests/day.

## 5. Mobile verification backend (optional)
Deploy `backend/server.js` (Render, Railway, Fly) with the variables in `backend/README.md`, plus
`SUPABASE_URL` and `SUPABASE_SERVICE_KEY` (server only). Signup then offers SMS verification, and the verified number is saved to the profile. Indian SMS needs DLT registration with Twilio or MSG91. Without this server, signup still works and mobile stays unverified.

## 6. Keep the free project awake
Free Supabase projects pause after 1 week with no use. Add GitHub secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` and keep `.github/workflows/keepalive.yml`; it pings the API daily.

## How data is stored
One JSON document per user (`account_state`), trimmed to the latest 400 orders, 800 trades and 800 ledger lines, with the equity curve sampled every 5 minutes. A 50 user app uses a few MB of the 500 MB free database. Each save carries a revision number, so a second device cannot silently overwrite the first.
The browser copy still works offline and syncs when back online. Logging out removes the local copy.

## Tested
Tested against real Postgres 16: the 50 seat cap (51st blocked, seat freed after 30 minutes, cap adjustable), row-level security (no cross-user read or write, phone fields not editable from the browser, 900 KB size limit, anonymous access blocked), and running the schema twice.
Tested in a browser against a mock of the Supabase API: signup with email code, full-seats state, cloud save, login on a second device, phone binding, and replay protection.
**Not tested:** the live Supabase service itself, real email or SMS delivery, and live Yahoo prices. Do a first signup yourself after setup.
