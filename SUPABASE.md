# Portfolio V5 · Free contact and private inbox

## Choose how to receive messages

| Mode | What a visitor sees | Where the message arrives |
|---|---|---|
| No configuration | A note field, Open email app and Copy note | Your normal inbox after the visitor sends the email |
| Supabase running | A note field, Send note and an optional email draft | A database submission appears in the owner inbox. Email drafts still go to your normal inbox. |
| Supabase unavailable | If delivery fails or times out, the form keeps the draft and offers email or retry | Check both inboxes. A timed-out response can leave delivery uncertain. |

Email requires the visitor to press Send in their mail application. A long draft may exceed a mail application's URL limit. Copy note and the displayed email address are available if a mail app is missing or cuts off text. Supabase submissions do not automatically send you an email. The inbox stores the note, creation time and generated ID. Visitors who want replies should include their email in the text.

The frontend needs no Render service. Stay on Supabase Free and keep the current static host within its free limits. [Supabase can pause low-activity Free projects after seven days](https://supabase.com/docs/guides/platform/free-project-pausing). There is no guaranteed always-on database in this arrangement. Watch for pause emails, restore from the dashboard when needed, and export any notes you want to keep. No artificial keep-alive requests are scheduled.

## Setup for a fresh project

1. Open the [Supabase dashboard](https://supabase.com/dashboard). Restore your existing project if available, or create a Free project. Prefer a dedicated project if the existing one serves another app. This setup creates a new table named portfolio_notes. It leaves the older messages table alone and does not import old messages.
2. In Authentication → Users, create your email/password user and confirm its email. Copy the user UUID. On a dedicated inbox project turn off public signups in Authentication settings. On a shared project, check other apps before changing signups.
3. Open [supabase/setup.sql](supabase/setup.sql). In the dashboard SQL Editor paste its contents, replace REPLACE_WITH_ADMIN_UUID with the confirmed user's UUID, retain the quotes, and run the transaction once. Keep the local template unchanged. If the table already exists, inspect it before proceeding. The script intentionally stops in that case.
4. In the project Connect dialog or Settings → API Keys, copy the project URL and the publishable key. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys). Only the publishable key or legacy anon key belongs in frontend code. Never use a secret key, service role key, password or database connection string in a VITE variable.
5. For local testing, copy .env.example to .env.local in the project root and fill in all four values. This file is ignored by Git. Stop and restart the dev server or rebuild the preview after changes.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
PORTFOLIO_OWNER_ID=CONFIRMED_USER_UUID
PORTFOLIO_SERVER_KEY=64_RANDOM_HEX_CHARACTERS
```

Use the same owner UUID as the SQL policies. Generate the server key once with a cryptographic random generator (32 bytes, hex). Keep it in ignored local configuration and server environment variables only. Never add a VITE prefix to either PORTFOLIO variable. Run `node tools/gate-digest.mjs` and use its output for GATE_DIGEST in [limits.sql](supabase/limits.sql). Apply that SQL immediately after setup.sql, before publishing the project. Both scripts have already run for Portfolio-V5. Do not run them twice. Rotating the server key requires changing the digest in the private function at the same time and invalidates existing sessions.

## Protections

- The server checks the Vercel client IP header in production and the loopback socket in local development. Direct browser writes are revoked. The server supplies a separate proof to the database function. The private schema must stay outside exposed Data API schemas.
- Each IP can submit three notes in a rolling 24 hours. All IPs together can submit 50 during that window. Each login attempt, successful or unsuccessful, counts toward five attempts in 15 minutes per IP. Shared networks share these limits. A 30-second server cache reduces repeated rejected requests. These limits bound accepted notes, not network traffic, server invocations or billing. The email fallback remains available.
- The database stores keyed fingerprints in a private table. The next valid request removes expired counters. Owner reads and deletes use Supabase row-level security. Sign-in uses an encrypted HttpOnly cookie, a 15-minute idle limit and the Supabase access token’s absolute expiry. The server never hands the browser a refresh token. The application login limit covers this server endpoint. Supabase Auth has its own direct endpoint and provider limits.
- The custom route is discoverable from frontend code. Authentication and database policies protect the data. Public signups should stay disabled.

## Verify locally

Use Node 24 and run the following from this folder.

```powershell
npm ci
npm run lint
npm run build
npm test
npm run preview
```

Tests use Edge by default. The backend tests use a dummy backend and intercepted responses. The local preview runs at [127.0.0.1:4173](http://127.0.0.1:4173). If a preview is already open, use that one after rebuilding. For live editing, use npm run dev.

- With the real project connected, send a uniquely named test note from a private browser window at /contact. In your normal browser open the custom inbox URL and sign in. Verify it appears once, refresh, then delete just that test note and sign out.
- Confirm the old /admin returns the custom 404 and the private URL shows the sign-in screen. Check the server returns 401 for an unauthenticated inbox request.
- Switch off the network after loading the contact page. Attempt a note and verify the text is preserved. Reconnect before clicking an email action. Sending mail is a separate visitor action.

## Deploy only after approval

In Vercel, select the existing project, set Node 24, use the Vite build command npm run build and output directory dist. Add all four matching environment values to the intended environment in Settings → Environment Variables. Avoid connecting public preview builds to the production inbox. After approval, deploy the reviewed branch and rebuild for the new variables to take effect.

Check the custom domain at /contact, /admin, /projects/ab-testing-analytics, a blog post and a made-up URL. Verify /api/portfolio is deployed as a Node function. The old /admin should return 404. Valid pages should return 200. An invalid path should return 404, offer navigation and go home after 15 seconds unless Stay here is selected. The build emits distinct HTML files, a sitemap and 404.html. Keep clean URLs enabled and avoid a blanket rewrite to index.html.
