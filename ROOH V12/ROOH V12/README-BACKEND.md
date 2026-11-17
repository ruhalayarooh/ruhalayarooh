# Rooh — Netlify + Supabase + Cloudflare R2 + Resend

**Written for somebody who has never used Supabase or Cloudflare.**
Follow it top to bottom. Nothing here deletes your current data — Rooh keeps working
exactly as it does today until *you* change one word in `config.js` at the very end.

---

## What changed, in one page

Rooh looks and behaves exactly as before. Underneath, one new layer was added:

```
   your screens  (duty, directory, timetable, gallery, conference … unchanged)
        │
   Rooh.store    (unchanged: still instant, still synchronous)
        │
   js/backend.js  ← the new layer
        │
   Supabase (people, records, permissions)   Cloudflare R2 (photos, PDFs, videos)
```

* No screen was redesigned, no animation removed, no module dropped, no logo touched.
* The PWA, the service worker and offline start-up still work.
* Passwords are no longer stored anywhere in the data — Supabase Auth keeps only a hash.
* Row Level Security now enforces your existing permissions inside the database, so
  nobody can bypass the app and change protected records.
* Photos and documents move out of the browser's 5 MB storage into R2.
* E-mail (Resend) is available for the rare notice that must leave the house.

**Files you will ever edit by hand: `config.js`. That is all.**

---

## Step 1 · Supabase (about 10 minutes)

1. Go to **supabase.com** → sign in → **New project**.
   * Name: `rooh`
   * Database password: make a long one and save it in a safe place (you will rarely need it).
   * Region: choose the one nearest to Ujjain (e.g. Mumbai / Singapore).
2. Wait until the project says it is ready.
3. Open **SQL Editor** (left sidebar) → **New query**. Now run the four files from the
   `supabase/` folder of this project, **in this order**, one at a time. Paste the whole
   file, press **Run**, wait for "Success".

   | Order | File | What it does |
   |---|---|---|
   | 1 | `supabase/01-schema.sql` | creates all the tables |
   | 2 | `supabase/02-functions.sql` | permission logic + the one-request loader |
   | 3 | `supabase/03-policies.sql` | Row Level Security |
   | 4 | `supabase/04-catalogue.sql` | your roles & permissions, copied from `js/rbac.js` |

   All four are safe to run again at any time.

4. Open **Authentication → Sign In / Providers → Email** and make sure:
   * **Enable email provider**: ON
   * **Confirm email**: **OFF**
     (Rooh signs people in with a username; the e-mail address is only an internal label,
     so there is no inbox to confirm.)
5. Open **Project Settings → Data API** and copy these two values:
   * **Project URL** → looks like `https://abcdefgh.supabase.co`
   * **Publishable / anon key** → a long string. This one is *meant* to be public.
6. Open **Project Settings → API keys → service_role**. Copy it and treat it like the key
   to the house — it goes into Netlify only, **never** into `config.js`.

---

## Step 2 · Cloudflare R2 (about 10 minutes)

1. Go to **dash.cloudflare.com** → **R2** → **Create bucket**.
   * Name: `rooh-files`
   * Location: automatic
2. Open the bucket → **Settings** → **Public Development URL** → **Enable**.
   Copy the address it gives you (`https://pub-xxxxxxxx.r2.dev`). This is how photos are
   displayed. (Later you can put your own domain in front of it.)
3. Go back to **R2** → **Manage R2 API Tokens** → **Create API Token**.
   * Permissions: **Object Read & Write**
   * Specify bucket: `rooh-files`
   * Create, then copy **Access Key ID** and **Secret Access Key** — the secret is shown
     only once.
4. Your **Account ID** is on the R2 overview page, right-hand side.

You now have four R2 values: account id, access key id, secret access key, bucket name.

---

## Step 3 · Resend, for e-mail (optional, 5 minutes)

Only needed if you want Rooh to send e-mail. Skip it and everything else still works.

1. Go to **resend.com** → sign up → **API Keys** → **Create API Key** (permission: Sending
   access). Copy it.
2. **Domains** → **Add Domain** → your own domain → add the DNS records Resend shows you.
   Until a domain is verified, Resend only lets you send to your own address, which is
   enough for testing.
3. Decide your "from" line, e.g. `Rooh <rooh@yourdomain.com>`.

---

## Step 4 · Netlify environment variables

Netlify → your Rooh site → **Site configuration → Environment variables → Add a variable**.
Add these. **These are secrets: they live only here.**

| Variable | Where it comes from | Needed for |
|---|---|---|
| `SUPABASE_URL` | Supabase → Data API → Project URL | everything |
| `SUPABASE_ANON_KEY` | Supabase → Data API → publishable key | the functions check who is calling |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API keys → service_role | creating logins, resetting passwords |
| `R2_ACCOUNT_ID` | Cloudflare R2 overview | files |
| `R2_ACCESS_KEY_ID` | R2 API token | files |
| `R2_SECRET_ACCESS_KEY` | R2 API token | files |
| `R2_BUCKET_NAME` | e.g. `rooh-files` | files |
| `R2_PUBLIC_URL` | e.g. `https://pub-xxxx.r2.dev` | showing files |
| `MIGRATION_SECRET` | invent one long phrase | creating the first Administrator |
| `RESEND_API_KEY` | resend.com | e-mail (optional) |
| `MAIL_FROM` | `Rooh <rooh@yourdomain.com>` | e-mail (optional) |
| `MAIL_REPLY_TO` | any address (optional) | e-mail (optional) |

Then **Deploys → Trigger deploy → Deploy site** so the functions pick the variables up.

---

## Step 5 · `config.js` (the only file you edit)

Open `config.js` in this project and fill in the **public** values:

```js
window.ROOH_CONFIG = {
  BACKEND: "local",                                   // leave "local" for now
  SUPABASE_URL: "https://abcdefgh.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_…",
  R2_PUBLIC_URL: "https://pub-xxxxxxxx.r2.dev",
  AUTH_EMAIL_DOMAIN: "rooh.local",
  SYNC_SECONDS: 20,
  EMAIL_ENABLED: false,                               // true after Resend is verified
  MAIL_REPLY_TO: ""
};
```

Never put the service-role key, the R2 secret or the Resend key in this file. If you ever
paste one here by mistake, delete it, deploy again, and create a new key in that service.

---

## Step 6 · Deploy

Upload / push the whole folder exactly as it is, keeping the structure:

```
index.html   manifest.json   service-worker.js   config.js   netlify.toml   package.json
css/…    js/…    assets/…    netlify/functions/…    supabase/…    *.md
```

There is nothing to build and nothing to install: the Netlify Functions use only Node's
own modules.

After the deploy, open your site → sign in as Administrator → **Admin Console → Backend**
→ **Check the server settings**. Every line should say **ready**. Fix any that say
*missing* before going on.

---

## Step 7 · Run the migration

Do this **on the device that holds your edited data** (the browser you have been using).
Full details are in `MIGRATION.md`; the short version:

1. **Admin Console → Backend**
2. **Download a snapshot of this data** ← always do this first
3. **Create the Administrator on the server** (uses `MIGRATION_SECRET`)
4. **Sign in to Supabase**
5. **Run ①②③** — accounts, then records, then files
6. **Verify record counts & relationships**
7. Only when the verification is clean: change `BACKEND: "local"` to `BACKEND: "supabase"`
   in `config.js` and deploy.

Nothing is deleted from the device at any point.

---

## Where each setting belongs — the short answer

| I want to change… | Where |
|---|---|
| Supabase address or publishable key | `config.js` |
| The address photos are served from | `config.js` (`R2_PUBLIC_URL`) |
| Turn e-mail on or off | `config.js` (`EMAIL_ENABLED`) |
| How often Rooh refreshes | `config.js` (`SYNC_SECONDS`) |
| Go back to the old on-device data | `config.js` (`BACKEND: "local"`) |
| Any password, secret or private key | Netlify → Environment variables |
| Who may do what | Supabase → SQL Editor → `04-catalogue.sql`, and `js/rbac.js` |

---

## Everyday questions

**Where are the photos now?**
In Cloudflare R2, under `profiles/…`, `albums/…`, `documents/…`, `notes/…`, `library/…`,
`prayers/…`, `events/…`, `chronicle/…`, `seminary/…`. The database keeps only the address.

**What happens if the internet drops?**
The app keeps showing what it has already loaded. Changes you make are held in a queue
that survives a refresh and are sent when the connection comes back. If Rooh cannot reach
the server when it starts, it says so and opens the sign-in screen rather than showing
stale data as if it were live.

**Can somebody bypass the app and edit the database?**
No. Row Level Security uses the same permission names as the interface. A Brother's login
can read the DutyBoard but cannot write a duty, whatever tool they use.

**Do Brothers see each other's conference bookings?**
No — that is now enforced by the database, not just by the screen. A Brother sees which
times are taken, never by whom.

**Who can see who sent an anonymous message?**
Only an account with `audit.view` (Administrator, Father). The sender is stripped out
before the message ever leaves the database for anyone else.

**Adding a new member later?**
Exactly as before, in the app. Rooh now also creates their login on the server
automatically and never stores their password.

**Do I still get the roster CSV, the .ics calendar, the mini-games, the projector board?**
Yes. Nothing was removed.

---

## The other documents

* `MIGRATION.md` — the migration, step by step, and what to do if a step fails
* `TESTING.md` — the checklist to walk through after migrating
* `ROLLBACK.md` — how to go back, in under a minute
