/* ============================================================
   Rooh — 03 · ROW LEVEL SECURITY
   ------------------------------------------------------------
   Run this THIRD.

   The Rooh interface already decides what each role may SEE.
   These policies decide what each role may DO, inside the
   database itself — so nobody can go round the app and change
   protected data with a script. Both use the SAME permission
   names you already have in js/rbac.js (duty.manage,
   gallery.upload, timetable.manage …).
   ============================================================ */

alter table public.profiles       enable row level security;
alter table public.duties         enable row level security;
alter table public.notices        enable row level security;
alter table public.events         enable row level security;
alter table public.albums         enable row level security;
alter table public.photos         enable row level security;
alter table public.prayers        enable row level security;
alter table public.library        enable row level security;
alter table public.notes          enable row level security;
alter table public.docs           enable row level security;
alter table public.vehicles       enable row level security;
alter table public.bookings       enable row level security;
alter table public.notifs         enable row level security;
alter table public.audit          enable row level security;
alter table public.chronicle      enable row level security;
alter table public.settings       enable row level security;
alter table public.conf_slots     enable row level security;
alter table public.conf_bookings  enable row level security;
alter table public.conf_requests  enable row level security;
alter table public.class_grid     enable row level security;
alter table public.tt_groups      enable row level security;
alter table public.tt_weekly      enable row level security;
alter table public.tt_special     enable row level security;
alter table public.tt_mods        enable row level security;
alter table public.tombstones     enable row level security;
alter table public.migrations_log enable row level security;
alter table public.roles          enable row level security;
alter table public.permissions    enable row level security;
alter table public.mgmt_roles     enable row level security;

/* ============================================================
   PEOPLE
   Everyone signed in may read the directory (that is what the
   Directory screen is). You may edit your own profile, but the
   guard trigger in 02-functions.sql refuses any change to your
   own role, permissions or account status. Creating, disabling
   and deleting accounts needs users.manage.
   ============================================================ */
drop policy if exists profiles_read    on public.profiles;
drop policy if exists profiles_insert  on public.profiles;
drop policy if exists profiles_update  on public.profiles;
drop policy if exists profiles_delete  on public.profiles;
create policy profiles_read   on public.profiles for select to authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.rooh_can('users.manage'));
create policy profiles_update on public.profiles for update to authenticated
  using (auth_id = auth.uid() or public.rooh_can('users.manage') or public.rooh_can('roles.manage'))
  with check (auth_id = auth.uid() or public.rooh_can('users.manage') or public.rooh_can('roles.manage'));
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.rooh_can('users.manage'));

/* ---------- duties ---------- */
drop policy if exists duties_read  on public.duties;
drop policy if exists duties_write on public.duties;
create policy duties_read  on public.duties for select to authenticated using (true);
create policy duties_write on public.duties for all    to authenticated using (public.rooh_can('duty.manage')) with check (public.rooh_can('duty.manage'));

/* ---------- notices ---------- */
drop policy if exists notices_read  on public.notices;
drop policy if exists notices_write on public.notices;
create policy notices_read  on public.notices for select to authenticated using (true);
create policy notices_write on public.notices for all    to authenticated using (public.rooh_can('notice.publish')) with check (public.rooh_can('notice.publish'));

/* ---------- events ---------- */
drop policy if exists events_read  on public.events;
drop policy if exists events_write on public.events;
create policy events_read  on public.events for select to authenticated using (true);
create policy events_write on public.events for all    to authenticated using (public.rooh_can('calendar.manage')) with check (public.rooh_can('calendar.manage'));

/* ---------- albums ---------- */
drop policy if exists albums_read  on public.albums;
drop policy if exists albums_write on public.albums;
create policy albums_read  on public.albums for select to authenticated using (true);
create policy albums_write on public.albums for all    to authenticated using (public.rooh_can('gallery.upload')) with check (public.rooh_can('gallery.upload'));

/* ---------- photos ---------- */
drop policy if exists photos_read  on public.photos;
drop policy if exists photos_write on public.photos;
create policy photos_read  on public.photos for select to authenticated using (true);
create policy photos_write on public.photos for all    to authenticated using (public.rooh_can('gallery.upload')) with check (public.rooh_can('gallery.upload'));

/* ---------- prayers ---------- */
drop policy if exists prayers_read  on public.prayers;
drop policy if exists prayers_write on public.prayers;
create policy prayers_read  on public.prayers for select to authenticated using (true);
create policy prayers_write on public.prayers for all    to authenticated using (public.rooh_can('prayer.manage')) with check (public.rooh_can('prayer.manage'));

/* ---------- library ---------- */
drop policy if exists library_read  on public.library;
drop policy if exists library_write on public.library;
create policy library_read  on public.library for select to authenticated using (true);
create policy library_write on public.library for all    to authenticated using (public.rooh_can('library.manage')) with check (public.rooh_can('library.manage'));

/* ---------- notes ---------- */
drop policy if exists notes_read  on public.notes;
drop policy if exists notes_write on public.notes;
create policy notes_read  on public.notes for select to authenticated using (true);
create policy notes_write on public.notes for all    to authenticated using (public.rooh_can('notes.manage')) with check (public.rooh_can('notes.manage'));

/* ---------- docs ---------- */
drop policy if exists docs_read  on public.docs;
drop policy if exists docs_write on public.docs;
create policy docs_read  on public.docs for select to authenticated using (true);
create policy docs_write on public.docs for all    to authenticated using (public.rooh_can('docs.upload')) with check (public.rooh_can('docs.upload'));

/* ---------- vehicles ---------- */
drop policy if exists vehicles_read  on public.vehicles;
drop policy if exists vehicles_write on public.vehicles;
create policy vehicles_read  on public.vehicles for select to authenticated using (true);
create policy vehicles_write on public.vehicles for all    to authenticated using (public.rooh_can('vehicle.manage')) with check (public.rooh_can('vehicle.manage'));

/* ---------- chronicle ---------- */
drop policy if exists chronicle_read  on public.chronicle;
drop policy if exists chronicle_write on public.chronicle;
create policy chronicle_read  on public.chronicle for select to authenticated using (true);
create policy chronicle_write on public.chronicle for all    to authenticated using (public.rooh_can('chronicle.manage')) with check (public.rooh_can('chronicle.manage'));

/* ---------- class_grid ---------- */
drop policy if exists class_grid_read  on public.class_grid;
drop policy if exists class_grid_write on public.class_grid;
create policy class_grid_read  on public.class_grid for select to authenticated using (true);
create policy class_grid_write on public.class_grid for all    to authenticated using (public.rooh_can('timetable.manage')) with check (public.rooh_can('timetable.manage'));

/* ---------- tt_groups ---------- */
drop policy if exists tt_groups_read  on public.tt_groups;
drop policy if exists tt_groups_write on public.tt_groups;
create policy tt_groups_read  on public.tt_groups for select to authenticated using (true);
create policy tt_groups_write on public.tt_groups for all    to authenticated using (public.rooh_can('timetable.manage')) with check (public.rooh_can('timetable.manage'));

/* ---------- tt_weekly ---------- */
drop policy if exists tt_weekly_read  on public.tt_weekly;
drop policy if exists tt_weekly_write on public.tt_weekly;
create policy tt_weekly_read  on public.tt_weekly for select to authenticated using (true);
create policy tt_weekly_write on public.tt_weekly for all    to authenticated using (public.rooh_can('timetable.manage')) with check (public.rooh_can('timetable.manage'));

/* ---------- tt_special ---------- */
drop policy if exists tt_special_read  on public.tt_special;
drop policy if exists tt_special_write on public.tt_special;
create policy tt_special_read  on public.tt_special for select to authenticated using (true);
create policy tt_special_write on public.tt_special for all    to authenticated using (public.rooh_can('timetable.manage')) with check (public.rooh_can('timetable.manage'));

/* ---------- tt_mods ---------- */
drop policy if exists tt_mods_read  on public.tt_mods;
drop policy if exists tt_mods_write on public.tt_mods;
create policy tt_mods_read  on public.tt_mods for select to authenticated using (true);
create policy tt_mods_write on public.tt_mods for all    to authenticated using (public.rooh_can('timetable.manage')) with check (public.rooh_can('timetable.manage'));

/* ---------- settings ---------- */
drop policy if exists settings_read  on public.settings;
drop policy if exists settings_write on public.settings;
create policy settings_read  on public.settings for select to authenticated using (true);
create policy settings_write on public.settings for all    to authenticated using ((public.rooh_can('settings.manage') or public.rooh_can('batch.manage') or public.rooh_can('timetable.manage'))) with check ((public.rooh_can('settings.manage') or public.rooh_can('batch.manage') or public.rooh_can('timetable.manage')));

/* ============================================================
   VEHICLES — anybody with vehicle.book may book, and may cancel
   their own booking. The Vehicle Master may touch every booking.
   ============================================================ */
drop policy if exists bookings_read   on public.bookings;
drop policy if exists bookings_insert on public.bookings;
drop policy if exists bookings_write  on public.bookings;
create policy bookings_read   on public.bookings for select to authenticated using (true);
create policy bookings_insert on public.bookings for insert to authenticated
  with check (public.rooh_can('vehicle.manage') or (public.rooh_can('vehicle.book') and by_id = public.rooh_id()));
create policy bookings_write  on public.bookings for update to authenticated
  using (public.rooh_can('vehicle.manage') or by_id = public.rooh_id())
  with check (public.rooh_can('vehicle.manage') or by_id = public.rooh_id());
drop policy if exists bookings_delete on public.bookings;
create policy bookings_delete on public.bookings for delete to authenticated
  using (public.rooh_can('vehicle.manage') or by_id = public.rooh_id());

/* ============================================================
   NOTIFICATIONS
   You read your own tray only. An anonymous message can never be
   read straight from the table — Rooh hands it to you through
   rooh_pull with the sender removed. Only audit.view resolves a
   reference number back to a person.
   ============================================================ */
drop policy if exists notifs_read   on public.notifs;
drop policy if exists notifs_insert on public.notifs;
drop policy if exists notifs_update on public.notifs;
drop policy if exists notifs_delete on public.notifs;
create policy notifs_read   on public.notifs for select to authenticated
  using (public.rooh_can('audit.view') or (user_id = public.rooh_id() and not is_anon));
create policy notifs_insert on public.notifs for insert to authenticated
  with check (public.rooh_can('notify.send') or public.rooh_can('notify.anon') or public.rooh_can('roles.manage'));
create policy notifs_update on public.notifs for update to authenticated
  using (user_id = public.rooh_id() or public.rooh_can('roles.manage'))
  with check (user_id = public.rooh_id() or public.rooh_can('roles.manage'));
create policy notifs_delete on public.notifs for delete to authenticated
  using (user_id = public.rooh_id() or public.rooh_can('data.clear') or public.rooh_can('roles.manage'));

/* ============================================================
   AUDIT LOG — everyone's actions are recorded, only audit.view
   may read it, and nobody may rewrite history.
   ============================================================ */
drop policy if exists audit_read   on public.audit;
drop policy if exists audit_insert on public.audit;
drop policy if exists audit_delete on public.audit;
create policy audit_read   on public.audit for select to authenticated using (public.rooh_can('audit.view'));
create policy audit_insert on public.audit for insert to authenticated with check (true);
create policy audit_delete on public.audit for delete to authenticated using (public.rooh_can('data.clear'));

/* ============================================================
   SPIRITUAL CONFERENCE
   A Father opens his own periods. A Brother books for himself and
   may cancel his own appointment. A Brother never learns who else
   has booked — enforced here, not only in the interface.
   ============================================================ */
drop policy if exists conf_slots_read   on public.conf_slots;
drop policy if exists conf_slots_write  on public.conf_slots;
create policy conf_slots_read  on public.conf_slots for select to authenticated using (true);
create policy conf_slots_write on public.conf_slots for all to authenticated
  using (public.rooh_can('roles.manage') or (public.rooh_can('conference.hold') and father_id = public.rooh_id()))
  with check (public.rooh_can('roles.manage') or (public.rooh_can('conference.hold') and father_id = public.rooh_id()));

drop policy if exists conf_bookings_read   on public.conf_bookings;
drop policy if exists conf_bookings_insert on public.conf_bookings;
drop policy if exists conf_bookings_write  on public.conf_bookings;
drop policy if exists conf_bookings_delete on public.conf_bookings;
create policy conf_bookings_read   on public.conf_bookings for select to authenticated
  using (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id());
create policy conf_bookings_insert on public.conf_bookings for insert to authenticated
  with check (public.rooh_can('roles.manage')
              or (public.rooh_can('conference.book') and brother_id = public.rooh_id())
              or (public.rooh_can('conference.hold') and father_id = public.rooh_id()));
create policy conf_bookings_write  on public.conf_bookings for update to authenticated
  using (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id())
  with check (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id());
create policy conf_bookings_delete on public.conf_bookings for delete to authenticated
  using (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id());

drop policy if exists conf_requests_read  on public.conf_requests;
drop policy if exists conf_requests_write on public.conf_requests;
create policy conf_requests_read  on public.conf_requests for select to authenticated
  using (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id());
create policy conf_requests_write on public.conf_requests for all to authenticated
  using (public.rooh_can('roles.manage') or brother_id = public.rooh_id() or father_id = public.rooh_id())
  with check (public.rooh_can('roles.manage') or public.rooh_can('conference.book') or public.rooh_can('conference.hold'));

/* ============================================================
   HOUSEKEEPING TABLES
   ============================================================ */
drop policy if exists tombstones_read on public.tombstones;
create policy tombstones_read on public.tombstones for select to authenticated using (true);

drop policy if exists migrations_read  on public.migrations_log;
drop policy if exists migrations_write on public.migrations_log;
create policy migrations_read  on public.migrations_log for select to authenticated using (public.rooh_can('roles.manage'));
create policy migrations_write on public.migrations_log for all    to authenticated
  using (public.rooh_can('roles.manage')) with check (public.rooh_can('roles.manage'));

/* the catalogue is read by everyone signed in and changed by nobody
   except you, here in the SQL editor */
drop policy if exists roles_read       on public.roles;
drop policy if exists permissions_read on public.permissions;
drop policy if exists mgmt_roles_read  on public.mgmt_roles;
create policy roles_read       on public.roles       for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy mgmt_roles_read  on public.mgmt_roles  for select to authenticated using (true);
