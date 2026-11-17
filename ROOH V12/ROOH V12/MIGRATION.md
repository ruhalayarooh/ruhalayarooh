# Rooh — Migration procedure

The migration copies what is **already in your browser** into Supabase and Cloudflare R2.

**It never deletes anything.** The original keys `rooh_v2:*` and the backup
`rooh_mirror:v1` are only ever read. If everything went wrong, changing one word in
`config.js` puts you back exactly where you started (see `ROLLBACK.md`).

---

## Before you begin

* Finish `README-BACKEND.md` steps 1–6.
* Use **the browser and device that holds your edited data** — the one you have been using
  to run the seminary. The migration reads that device's storage.
* Do not clear your browser data. Do not use a private window.
* Allow about 10 minutes for records, and longer if you have many photographs.

---

## Step 0 · Take the snapshot (never skip this)

**Admin Console → Backend → "Download a snapshot of this data"**

You get a file such as `rooh-snapshot-2026-08-17-12-05-33.json`. It contains every record
and every photograph. Keep it somewhere safe (not only on the phone). This single file can
rebuild your data by hand if it ever came to that.

The same screen shows exactly what is on the device: a table of every collection with its
record count, and how many files are stored inside the browser and how large they are.

---

## Step 1 · Create the Administrator on the server

The very first login cannot be created by a signed-in Administrator, because at that moment
nobody exists on the server yet. So it is created once with the migration secret.

1. **Migration secret** — the `MIGRATION_SECRET` you put in Netlify.
2. **Administrator username** — your own, e.g. `admin`.
3. **Password for the server login** — use your current Rooh password, so nothing changes
   for you.
4. Press **Create the Administrator on the server**.

If it refuses: check that `MIGRATION_SECRET` in Netlify matches exactly, and that you
triggered a deploy after adding it.

---

## Step 2 · Sign in to Supabase

Enter the same username and password and press **Sign in to Supabase**.
The log line should say `Signed in to Supabase as … (admin)`.

---

## Step 3 · Move the data

**Keep everybody's current password** is ticked by default. Leave it ticked: every member
keeps the password they use today, and nobody has to be told anything. (Untick it only if
you would rather reset everyone — then each person gets the default password and Rooh asks
them to choose a new one at their next sign-in, using the screen that already exists.)

Press the buttons in order — or press **Run ①②③** and leave it alone.

| Step | What happens | Notes |
|---|---|---|
| ① Accounts & profiles | one Supabase login per member, and their profile row | keeps the same Rooh id, e.g. `u_sebin.sojan` |
| ② All other records | every collection, in dependency order, 200 at a time | duties, notices, events, albums, photos, prayers, library, notes, documents, vehicles, bookings, chronicle, conference, class hours, timetable, notifications, audit, settings |
| ③ Photos, PDFs & files | each file is uploaded to R2 and the record is pointed at its new address | the file also stays on the device — nothing is removed |

**Running any step twice is safe.** Every write is an upsert on the record's existing id,
so a second run repairs and never duplicates.

Watch the **Progress** list at the bottom. Anything that fails is named, with the reason.
Failures do not stop the rest.

---

## Step 4 · Verify

Press **Verify record counts & relationships**. You get:

* a table comparing **this device** with **Supabase** for every collection;
* a **Relationships** panel: duty leaders that exist, photos inside a known album,
  bookings on a known vehicle, conference bookings on a known period, weekly periods in a
  known group, members with a photograph, and how many files are still stored as data URLs
  (should reach 0 once step ③ is done).

Every collection with records on the device should show **ok**. If one says *check*, run
that step again and verify again.

Also press **Check the server settings** — every line should say *ready*.

---

## Step 5 · Make Supabase the normal backend

Only when Step 4 is clean:

1. Open `config.js`
2. Change `BACKEND: "local"` to `BACKEND: "supabase"`
3. Deploy
4. Open the site again and work through `TESTING.md`

From this moment:

* Supabase is the authority. Rooh loads the house from the server when you sign in.
* The old on-device data is **frozen**: it is never written to again and never used to
  overwrite anything on the server. It simply sits there as your backup.
* Seeding is switched off completely, so demo records can never appear in front of your
  real ones.
* Factory Reset in the Admin Console refuses to run.

---

## If something goes wrong

| Symptom | What it means | What to do |
|---|---|---|
| "Sign in as an Administrator, or use the migration secret…" | no valid login for that step | do Step 1, then Step 2 |
| "The migration secret may only create the first Administrator" | the server already has people | use Step 2 with a real Administrator login |
| "Cloudflare R2 is not configured in Netlify" | an `R2_*` variable is missing | add it, redeploy, run step ③ again |
| "Cloudflare R2 refused the upload" | the API token lacks write access, or the bucket name differs | recreate the token as Object Read & Write |
| "This login has no Rooh profile yet" | the Auth account exists but the profile row does not | run step ① again; it repairs |
| a collection shows fewer records on the server | a chunk failed midway | run step ② again |
| the app looks empty after switching to `"supabase"` | it could not load, or that login has no profile | check the browser console, sign in again, or roll back (`ROLLBACK.md`) |
| a photo shows as a broken image | `R2_PUBLIC_URL` is wrong or the bucket is not public | fix it in `config.js` / Cloudflare and redeploy |

You can re-run the whole migration at any time, from any device that still holds the
original data — including after the switch to Supabase, because the original keys were
never touched.
