# Rooh — rollback

Rooh can be put back exactly as it was, and it takes about a minute. This is possible
because the migration **never deleted anything**: your original data is still on the
device under `rooh_v2:*`, with the full backup under `rooh_mirror:v1`.

---

## Rollback (the normal one)

1. Open `config.js`
2. Change `BACKEND: "supabase"` back to `BACKEND: "local"`
3. Deploy
4. Open the app and sign in with your usual username and password

You are back on the on-device data, exactly as it was on the day you migrated. Every
screen, every record, every photograph.

**What about work done while Supabase was live?**
Anything entered *after* the switch lives on the server, not on the device, so it will not
appear after a rollback. Before rolling back, if that work matters:

* Admin Console → Backend → **Download a snapshot of this data** (while still on Supabase)
  keeps a copy of what the device holds, and
* the records stay safe in Supabase — nothing is destroyed by rolling back, so you can
  switch to `"supabase"` again at any time and they are all there.

---

## If a member cannot sign in after the migration

1. Admin Console → Accounts → the person → **Reset password to default**
2. They sign in with the default password; Rooh asks them to choose a new one.

If that fails, the server login may be missing: Admin Console → Backend → **① Accounts** —
it repairs missing logins and never duplicates anybody.

---

## If you want to start the server side again from scratch

Only the server side; your device data is untouched throughout.

1. Supabase → SQL Editor → run:

```sql
truncate table public.notifs, public.audit, public.duties, public.notices, public.events,
  public.albums, public.photos, public.prayers, public.library, public.notes, public.docs,
  public.vehicles, public.bookings, public.chronicle, public.settings, public.conf_slots,
  public.conf_bookings, public.conf_requests, public.class_grid, public.tt_groups,
  public.tt_weekly, public.tt_special, public.tt_mods, public.tombstones,
  public.migrations_log;
```

2. To remove the logins as well: Supabase → **Authentication → Users** → select and delete.
   Then also `truncate table public.profiles;`.
3. Set `BACKEND: "local"` in `config.js`, deploy, confirm the app is normal again.
4. Run the migration again from the beginning (`MIGRATION.md`).

*(`truncate` empties tables but keeps their shape, so you do not have to run the SQL
files again. Never run this while `BACKEND` is `"supabase"` and people are using Rooh.)*

---

## Restoring from a downloaded snapshot

If you ever have to bring a snapshot file back onto a device:

1. Set `BACKEND: "local"` and deploy.
2. Open the app, sign in as Administrator.
3. Open the browser console and run:

```js
const db = JSON.parse(await (await fetch("PASTE-A-URL-OR-USE-A-FILE-INPUT")).text());
Rooh.store.restore(db);
location.reload();
```

`Rooh.store.restore()` is the app's own existing function — the same one the Admin Console
import uses. It writes each collection back and refreshes the mirror.

---

## What can never happen

* Rooh cannot seed demo data over your records: seeding is switched off entirely while
  `BACKEND` is `"supabase"`.
* Rooh cannot overwrite newer server data with older device data: the device copy is a
  cache that is filled *from* the server, and the original `rooh_v2:*` keys are read-only.
* Factory Reset cannot wipe a live house: it refuses to run against the server backend.
* An old browser cache cannot serve stale answers: `index.html`, `config.js`, the service
  worker and every `/.netlify/` call are never cached.
