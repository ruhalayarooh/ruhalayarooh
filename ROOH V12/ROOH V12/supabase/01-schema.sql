/* ============================================================
   Rooh — 01 · SCHEMA
   ------------------------------------------------------------
   Run this FIRST, in Supabase -> SQL Editor -> New query -> Run.
   It is safe to run again: everything is "if not exists".

   HOW THE TABLES ARE SHAPED, AND WHY
   Every Rooh record is stored in TWO ways at once:

     id    the record's existing Rooh id, kept exactly as it is,
           so a duty still points at the same leader and a photo
           still belongs to the same album;
     doc   the WHOLE original record as JSON — nothing your app
           writes can ever be dropped, including fields added in
           the future;
     plus  a few read-only columns lifted out of doc (date, role,
           album_id …) purely so the database can index them and
           so Row Level Security can make decisions on them.

   That means the application keeps its own field names
   (selectedBatches, createdAt, albumId …) and never has to be
   rewritten, while Postgres still gets real indexes and real
   security.
   ============================================================ */

create extension if not exists pgcrypto;

/* ---------- keeps updated_at honest, and never stores a password ---------- */
create or replace function public.rooh_touch()
returns trigger language plpgsql as $$
begin
  new.doc := (coalesce(new.doc, '{}'::jsonb) - 'password');
  new.updated_at := now();
  return new;
end $$;

/* ---------- deletions, so other devices learn about them ---------- */
create table if not exists public.tombstones (
  id          bigserial primary key,
  collection  text        not null,
  row_id      text        not null,
  at          timestamptz not null default now()
);
create index if not exists tombstones_at_idx on public.tombstones (at);

create or replace function public.rooh_tomb()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.tombstones (collection, row_id) values (tg_argv[0], old.id);
  return old;
end $$;

/* ---------- the roles and permissions catalogue (04-catalogue.sql fills it) ---------- */
create table if not exists public.permissions (
  key   text primary key,
  label text not null
);
create table if not exists public.roles (
  id       text primary key,
  label    text not null,
  icon     text,
  tone     text,
  is_member boolean not null default false,
  protected boolean not null default false,
  sort      int  not null default 100,
  perms     text[] not null default '{}'
);
create table if not exists public.mgmt_roles (
  id    text primary key,
  label text not null,
  icon  text,
  perms text[] not null default '{}'
);

/* ============================================================
   PEOPLE
   auth_id  = the Supabase Auth account
   id       = the Rooh id you already have ("u_sebin.sojan")
   ============================================================ */
create table if not exists public.profiles (
  auth_id    uuid primary key references auth.users (id) on delete cascade,
  id         text not null unique,
  doc        jsonb not null default '{}'::jsonb,
  username   text    generated always as (lower(doc->>'username')) stored,
  role       text    generated always as (doc->>'role') stored,
  batch      text    generated always as (doc->>'batch') stored,
  house      text    generated always as (doc->>'house') stored,
  active     boolean generated always as (coalesce((doc->>'active')::boolean, true)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_username_uidx on public.profiles (username);
create index if not exists profiles_role_idx  on public.profiles (role);
create index if not exists profiles_batch_idx on public.profiles (batch);
create index if not exists profiles_upd_idx   on public.profiles (updated_at);

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before insert or update on public.profiles
  for each row execute function public.rooh_touch();

drop trigger if exists profiles_tomb on public.profiles;
create trigger profiles_tomb after delete on public.profiles
  for each row execute function public.rooh_tomb('users');

/* ============================================================
   EVERYTHING ELSE
   ============================================================ */

/* ---------- duties  ->  duties ---------- */
create table if not exists public.duties (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  date       text generated always as (doc->>'date') stored,
  kind       text generated always as (doc->>'kind') stored,
  series_id  text generated always as (doc->>'seriesId') stored,
  num        text generated always as ((doc->>'num')) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists duties_upd_idx on public.duties (updated_at);
create index if not exists duties_date_idx on public.duties (date);
create index if not exists duties_series_id_idx on public.duties (series_id);
drop trigger if exists duties_touch on public.duties;
create trigger duties_touch before insert or update on public.duties
  for each row execute function public.rooh_touch();
drop trigger if exists duties_tomb on public.duties;
create trigger duties_tomb after delete on public.duties
  for each row execute function public.rooh_tomb('duties');

/* ---------- notices  ->  notices ---------- */
create table if not exists public.notices (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  pinned     boolean generated always as (coalesce((doc->>'pinned')::boolean,false)) stored,
  until      text generated always as (doc->>'until') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notices_upd_idx on public.notices (updated_at);
create index if not exists notices_pinned_idx on public.notices (pinned);
drop trigger if exists notices_touch on public.notices;
create trigger notices_touch before insert or update on public.notices
  for each row execute function public.rooh_touch();
drop trigger if exists notices_tomb on public.notices;
create trigger notices_tomb after delete on public.notices
  for each row execute function public.rooh_tomb('notices');

/* ---------- events  ->  events ---------- */
create table if not exists public.events (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  date       text generated always as (doc->>'date') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_upd_idx on public.events (updated_at);
create index if not exists events_date_idx on public.events (date);
drop trigger if exists events_touch on public.events;
create trigger events_touch before insert or update on public.events
  for each row execute function public.rooh_touch();
drop trigger if exists events_tomb on public.events;
create trigger events_tomb after delete on public.events
  for each row execute function public.rooh_tomb('events');

/* ---------- albums  ->  albums ---------- */
create table if not exists public.albums (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  is_public  boolean generated always as (coalesce((doc->>'public')::boolean,false)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists albums_upd_idx on public.albums (updated_at);
create index if not exists albums_is_public_idx on public.albums (is_public);
drop trigger if exists albums_touch on public.albums;
create trigger albums_touch before insert or update on public.albums
  for each row execute function public.rooh_touch();
drop trigger if exists albums_tomb on public.albums;
create trigger albums_tomb after delete on public.albums
  for each row execute function public.rooh_tomb('albums');

/* ---------- photos  ->  photos ---------- */
create table if not exists public.photos (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  album_id   text generated always as (doc->>'albumId') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists photos_upd_idx on public.photos (updated_at);
create index if not exists photos_album_id_idx on public.photos (album_id);
drop trigger if exists photos_touch on public.photos;
create trigger photos_touch before insert or update on public.photos
  for each row execute function public.rooh_touch();
drop trigger if exists photos_tomb on public.photos;
create trigger photos_tomb after delete on public.photos
  for each row execute function public.rooh_tomb('photos');

/* ---------- prayers  ->  prayers ---------- */
create table if not exists public.prayers (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  time_of    text generated always as (doc->>'time') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists prayers_upd_idx on public.prayers (updated_at);
drop trigger if exists prayers_touch on public.prayers;
create trigger prayers_touch before insert or update on public.prayers
  for each row execute function public.rooh_touch();
drop trigger if exists prayers_tomb on public.prayers;
create trigger prayers_tomb after delete on public.prayers
  for each row execute function public.rooh_tomb('prayers');

/* ---------- library  ->  library ---------- */
create table if not exists public.library (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists library_upd_idx on public.library (updated_at);
drop trigger if exists library_touch on public.library;
create trigger library_touch before insert or update on public.library
  for each row execute function public.rooh_touch();
drop trigger if exists library_tomb on public.library;
create trigger library_tomb after delete on public.library
  for each row execute function public.rooh_tomb('library');

/* ---------- notes  ->  notes ---------- */
create table if not exists public.notes (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  subject    text generated always as (doc->>'subject') stored,
  batch      text generated always as (doc->>'batch') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_upd_idx on public.notes (updated_at);
create index if not exists notes_subject_idx on public.notes (subject);
create index if not exists notes_batch_idx on public.notes (batch);
drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before insert or update on public.notes
  for each row execute function public.rooh_touch();
drop trigger if exists notes_tomb on public.notes;
create trigger notes_tomb after delete on public.notes
  for each row execute function public.rooh_tomb('notes');

/* ---------- docs  ->  docs ---------- */
create table if not exists public.docs (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists docs_upd_idx on public.docs (updated_at);
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.rooh_touch();
drop trigger if exists docs_tomb on public.docs;
create trigger docs_tomb after delete on public.docs
  for each row execute function public.rooh_tomb('docs');

/* ---------- vehicles  ->  vehicles ---------- */
create table if not exists public.vehicles (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vehicles_upd_idx on public.vehicles (updated_at);
drop trigger if exists vehicles_touch on public.vehicles;
create trigger vehicles_touch before insert or update on public.vehicles
  for each row execute function public.rooh_touch();
drop trigger if exists vehicles_tomb on public.vehicles;
create trigger vehicles_tomb after delete on public.vehicles
  for each row execute function public.rooh_tomb('vehicles');

/* ---------- bookings  ->  bookings ---------- */
create table if not exists public.bookings (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  vehicle_id text generated always as (doc->>'vehicleId') stored,
  by_id      text generated always as (doc->>'byId') stored,
  status     text generated always as (doc->>'status') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_upd_idx on public.bookings (updated_at);
create index if not exists bookings_vehicle_id_idx on public.bookings (vehicle_id);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_by_id_idx on public.bookings (by_id);
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before insert or update on public.bookings
  for each row execute function public.rooh_touch();
drop trigger if exists bookings_tomb on public.bookings;
create trigger bookings_tomb after delete on public.bookings
  for each row execute function public.rooh_tomb('bookings');

/* ---------- notifs  ->  notifs ---------- */
create table if not exists public.notifs (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  user_id    text generated always as (doc->>'userId') stored,
  is_anon    boolean generated always as (coalesce((doc->>'anon')::boolean,false)) stored,
  code       text generated always as (doc->>'code') stored,
  is_read    boolean generated always as (coalesce((doc->>'read')::boolean,false)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notifs_upd_idx on public.notifs (updated_at);
create index if not exists notifs_user_id_idx on public.notifs (user_id);
create index if not exists notifs_is_read_idx on public.notifs (is_read);
create index if not exists notifs_code_idx on public.notifs (code);
drop trigger if exists notifs_touch on public.notifs;
create trigger notifs_touch before insert or update on public.notifs
  for each row execute function public.rooh_touch();
drop trigger if exists notifs_tomb on public.notifs;
create trigger notifs_tomb after delete on public.notifs
  for each row execute function public.rooh_tomb('notifs');

/* ---------- audit  ->  audit ---------- */
create table if not exists public.audit (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  kind       text generated always as (doc->>'kind') stored,
  code       text generated always as (doc->>'code') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists audit_upd_idx on public.audit (updated_at);
create index if not exists audit_kind_idx on public.audit (kind);
drop trigger if exists audit_touch on public.audit;
create trigger audit_touch before insert or update on public.audit
  for each row execute function public.rooh_touch();
drop trigger if exists audit_tomb on public.audit;
create trigger audit_tomb after delete on public.audit
  for each row execute function public.rooh_tomb('audit');

/* ---------- chronicle  ->  chronicle ---------- */
create table if not exists public.chronicle (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  is_public  boolean generated always as (coalesce((doc->>'public')::boolean,false)) stored,
  date       text generated always as (doc->>'date') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chronicle_upd_idx on public.chronicle (updated_at);
create index if not exists chronicle_is_public_idx on public.chronicle (is_public);
create index if not exists chronicle_date_idx on public.chronicle (date);
drop trigger if exists chronicle_touch on public.chronicle;
create trigger chronicle_touch before insert or update on public.chronicle
  for each row execute function public.rooh_touch();
drop trigger if exists chronicle_tomb on public.chronicle;
create trigger chronicle_tomb after delete on public.chronicle
  for each row execute function public.rooh_tomb('chronicle');

/* ---------- settings  ->  settings ---------- */
create table if not exists public.settings (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists settings_upd_idx on public.settings (updated_at);
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before insert or update on public.settings
  for each row execute function public.rooh_touch();
drop trigger if exists settings_tomb on public.settings;
create trigger settings_tomb after delete on public.settings
  for each row execute function public.rooh_tomb('settings');

/* ---------- confslots  ->  conf_slots ---------- */
create table if not exists public.conf_slots (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  father_id  text generated always as (doc->>'fatherId') stored,
  date       text generated always as (doc->>'date') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conf_slots_upd_idx on public.conf_slots (updated_at);
create index if not exists conf_slots_father_id_idx on public.conf_slots (father_id);
create index if not exists conf_slots_date_idx on public.conf_slots (date);
drop trigger if exists conf_slots_touch on public.conf_slots;
create trigger conf_slots_touch before insert or update on public.conf_slots
  for each row execute function public.rooh_touch();
drop trigger if exists conf_slots_tomb on public.conf_slots;
create trigger conf_slots_tomb after delete on public.conf_slots
  for each row execute function public.rooh_tomb('confslots');

/* ---------- confbook  ->  conf_bookings ---------- */
create table if not exists public.conf_bookings (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  slot_id    text generated always as (doc->>'slotId') stored,
  father_id  text generated always as (doc->>'fatherId') stored,
  brother_id text generated always as (doc->>'brotherId') stored,
  status     text generated always as (doc->>'status') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conf_bookings_upd_idx on public.conf_bookings (updated_at);
create index if not exists conf_bookings_slot_id_idx on public.conf_bookings (slot_id);
create index if not exists conf_bookings_brother_id_idx on public.conf_bookings (brother_id);
create index if not exists conf_bookings_father_id_idx on public.conf_bookings (father_id);
drop trigger if exists conf_bookings_touch on public.conf_bookings;
create trigger conf_bookings_touch before insert or update on public.conf_bookings
  for each row execute function public.rooh_touch();
drop trigger if exists conf_bookings_tomb on public.conf_bookings;
create trigger conf_bookings_tomb after delete on public.conf_bookings
  for each row execute function public.rooh_tomb('confbook');

/* ---------- confreq  ->  conf_requests ---------- */
create table if not exists public.conf_requests (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  father_id  text generated always as (doc->>'fatherId') stored,
  brother_id text generated always as (doc->>'brotherId') stored,
  status     text generated always as (doc->>'status') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conf_requests_upd_idx on public.conf_requests (updated_at);
create index if not exists conf_requests_father_id_idx on public.conf_requests (father_id);
create index if not exists conf_requests_brother_id_idx on public.conf_requests (brother_id);
drop trigger if exists conf_requests_touch on public.conf_requests;
create trigger conf_requests_touch before insert or update on public.conf_requests
  for each row execute function public.rooh_touch();
drop trigger if exists conf_requests_tomb on public.conf_requests;
create trigger conf_requests_tomb after delete on public.conf_requests
  for each row execute function public.rooh_tomb('confreq');

/* ---------- classgrid  ->  class_grid ---------- */
create table if not exists public.class_grid (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  batch      text generated always as (doc->>'batch') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_grid_upd_idx on public.class_grid (updated_at);
drop trigger if exists class_grid_touch on public.class_grid;
create trigger class_grid_touch before insert or update on public.class_grid
  for each row execute function public.rooh_touch();
drop trigger if exists class_grid_tomb on public.class_grid;
create trigger class_grid_tomb after delete on public.class_grid
  for each row execute function public.rooh_tomb('classgrid');

/* ---------- ttgroups  ->  tt_groups ---------- */
create table if not exists public.tt_groups (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  name       text generated always as (doc->>'name') stored,
  everyone   boolean generated always as (coalesce((doc->>'everyone')::boolean,false)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tt_groups_upd_idx on public.tt_groups (updated_at);
drop trigger if exists tt_groups_touch on public.tt_groups;
create trigger tt_groups_touch before insert or update on public.tt_groups
  for each row execute function public.rooh_touch();
drop trigger if exists tt_groups_tomb on public.tt_groups;
create trigger tt_groups_tomb after delete on public.tt_groups
  for each row execute function public.rooh_tomb('ttgroups');

/* ---------- ttweekly  ->  tt_weekly ---------- */
create table if not exists public.tt_weekly (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  group_id   text generated always as (doc->>'groupId') stored,
  day        text generated always as (doc->>'day') stored,
  start_at   text generated always as (doc->>'start') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tt_weekly_upd_idx on public.tt_weekly (updated_at);
create index if not exists tt_weekly_group_id_idx on public.tt_weekly (group_id);
create index if not exists tt_weekly_day_idx on public.tt_weekly (day);
drop trigger if exists tt_weekly_touch on public.tt_weekly;
create trigger tt_weekly_touch before insert or update on public.tt_weekly
  for each row execute function public.rooh_touch();
drop trigger if exists tt_weekly_tomb on public.tt_weekly;
create trigger tt_weekly_tomb after delete on public.tt_weekly
  for each row execute function public.rooh_tomb('ttweekly');

/* ---------- ttspecial  ->  tt_special ---------- */
create table if not exists public.tt_special (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  date       text generated always as (doc->>'date') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tt_special_upd_idx on public.tt_special (updated_at);
create index if not exists tt_special_date_idx on public.tt_special (date);
drop trigger if exists tt_special_touch on public.tt_special;
create trigger tt_special_touch before insert or update on public.tt_special
  for each row execute function public.rooh_touch();
drop trigger if exists tt_special_tomb on public.tt_special;
create trigger tt_special_tomb after delete on public.tt_special
  for each row execute function public.rooh_tomb('ttspecial');

/* ---------- ttmods  ->  tt_mods ---------- */
create table if not exists public.tt_mods (
  id         text primary key,
  doc        jsonb not null default '{}'::jsonb,
  date       text generated always as (doc->>'date') stored,
  group_id   text generated always as (doc->>'groupId') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tt_mods_upd_idx on public.tt_mods (updated_at);
create index if not exists tt_mods_date_idx on public.tt_mods (date);
create index if not exists tt_mods_group_id_idx on public.tt_mods (group_id);
drop trigger if exists tt_mods_touch on public.tt_mods;
create trigger tt_mods_touch before insert or update on public.tt_mods
  for each row execute function public.rooh_touch();
drop trigger if exists tt_mods_tomb on public.tt_mods;
create trigger tt_mods_tomb after delete on public.tt_mods
  for each row execute function public.rooh_tomb('ttmods');

/* ---------- a record of every migration run ---------- */
create table if not exists public.migrations_log (
  id         text primary key,
  run_id     text not null,
  collection text not null,
  attempted  int  not null default 0,
  written    int  not null default 0,
  ok         boolean not null default false,
  error      text,
  run_by     text,
  run_at     timestamptz not null default now()
);
create index if not exists migrations_log_run_idx on public.migrations_log (run_id);

/* ---------- who may talk to the tables at all (RLS then filters) ---------- */
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;
/* guests read through one function only (03-policies.sql grants it) */
