/* ============================================================
   Rooh — 02 · FUNCTIONS
   ------------------------------------------------------------
   Run this SECOND.

   These functions are the single source of truth for "what may
   this person do", and they read it from the very same roles and
   mgmt_roles rows that the Rooh interface reads. The screen and
   the database can never drift apart.
   ============================================================ */

/* ---------- who am I ---------- */
create or replace function public.rooh_doc()
returns jsonb language sql stable security definer set search_path = public as $$
  select doc from public.profiles where auth_id = auth.uid();
$$;

create or replace function public.rooh_id()
returns text language sql stable security definer set search_path = public as $$
  select id from public.profiles where auth_id = auth.uid();
$$;

create or replace function public.rooh_role()
returns text language sql stable security definer set search_path = public as $$
  select doc->>'role' from public.profiles where auth_id = auth.uid();
$$;

/* ---------- the exact same union the interface uses ----------
   role permissions  +  every management role  +  personal grants   */
create or replace function public.rooh_perms()
returns text[] language plpgsql stable security definer set search_path = public as $$
declare
  d   jsonb;
  acc text[] := '{}';
  r   text;
begin
  select doc into d from public.profiles where auth_id = auth.uid();
  if d is null then return '{}'; end if;
  if coalesce((d->>'active')::boolean, true) = false then return '{}'; end if;

  select coalesce(perms, '{}') into acc from public.roles where id = d->>'role';
  acc := coalesce(acc, '{}');

  for r in select jsonb_array_elements_text(coalesce(d->'extraRoles', '[]'::jsonb)) loop
    acc := acc || coalesce((select perms from public.mgmt_roles where id = r), '{}');
  end loop;

  acc := acc || coalesce(array(select jsonb_array_elements_text(coalesce(d->'perms', '[]'::jsonb))), '{}');
  return acc;
end $$;

create or replace function public.rooh_can(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select p = any (public.rooh_perms());
$$;

/* ---------- the login screen asks this straight after signing in ---------- */
create or replace function public.rooh_whoami()
returns table (id text, name text, username text, role text, active boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.doc->>'name', p.username, p.role, p.active
  from public.profiles p where p.auth_id = auth.uid();
$$;

/* ============================================================
   ONE REQUEST BRINGS THE HOUSE DOWN TO THE DEVICE
   p_since = null  -> everything (used at sign-in)
   p_since = time  -> only what changed since then (the quiet refresh)
   ============================================================ */
create or replace function public.rooh_pull(p_since timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  j        jsonb := '{}'::jsonb;
  since    timestamptz := coalesce(p_since, '-infinity'::timestamptz);
  me       text := public.rooh_id();
  see_all  boolean := public.rooh_can('audit.view');
  is_boss  boolean := public.rooh_can('roles.manage');
begin
  if me is null then
    raise exception 'This login has no Rooh profile yet. Ask the Administrator.';
  end if;

  j := jsonb_build_object('at', now(), 'me', me);

  /* people — the directory, exactly as the app shows it today.
     A password is never stored, so there is nothing to hide here. */
  j := j || jsonb_build_object('users',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.profiles where updated_at > since));

  j := j || jsonb_build_object('duties',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.duties where updated_at > since));
  j := j || jsonb_build_object('notices',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.notices where updated_at > since));
  j := j || jsonb_build_object('events',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.events where updated_at > since));
  j := j || jsonb_build_object('albums',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.albums where updated_at > since));
  j := j || jsonb_build_object('photos',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.photos where updated_at > since));
  j := j || jsonb_build_object('prayers',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.prayers where updated_at > since));
  j := j || jsonb_build_object('library',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.library where updated_at > since));
  j := j || jsonb_build_object('notes',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.notes where updated_at > since));
  j := j || jsonb_build_object('docs',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.docs where updated_at > since));
  j := j || jsonb_build_object('vehicles',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.vehicles where updated_at > since));
  j := j || jsonb_build_object('bookings',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.bookings where updated_at > since));
  j := j || jsonb_build_object('chronicle',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.chronicle where updated_at > since));
  j := j || jsonb_build_object('settings',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.settings where updated_at > since));
  j := j || jsonb_build_object('confslots',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.conf_slots where updated_at > since));
  j := j || jsonb_build_object('classgrid',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.class_grid where updated_at > since));
  j := j || jsonb_build_object('ttgroups',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.tt_groups where updated_at > since));
  j := j || jsonb_build_object('ttweekly',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.tt_weekly where updated_at > since));
  j := j || jsonb_build_object('ttspecial',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.tt_special where updated_at > since));
  j := j || jsonb_build_object('ttmods',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.tt_mods where updated_at > since));

  /* notifications — only your own tray. Who sent an anonymous
     message is removed before it leaves the database; only someone
     who may read the audit log ever sees it. */
  j := j || jsonb_build_object('notifs',
        (select coalesce(jsonb_agg(case when see_all then doc else doc - 'senderId' end), '[]'::jsonb)
         from public.notifs
         where updated_at > since and (see_all or user_id = me)));

  /* the audit log is a permission, not a page */
  j := j || jsonb_build_object('audit',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.audit
         where see_all and updated_at > since));

  /* spiritual conference — a Brother sees which times are taken but
     never by whom; a Father sees his own book; an Administrator sees
     everything. */
  j := j || jsonb_build_object('confbook',
        (select coalesce(jsonb_agg(
            case when is_boss or brother_id = me or father_id = me then doc
                 else jsonb_build_object('id', doc->>'id', 'slotId', doc->>'slotId',
                                         'idx', doc->'idx', 'status', doc->>'status')
            end), '[]'::jsonb)
         from public.conf_bookings where updated_at > since));

  j := j || jsonb_build_object('confreq',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.conf_requests
         where updated_at > since and (is_boss or brother_id = me or father_id = me)));

  /* what other people deleted since you last asked */
  j := j || jsonb_build_object('removed', coalesce((
        select jsonb_object_agg(collection, ids) from (
          select collection, jsonb_agg(row_id) as ids
          from public.tombstones where at > since group by collection) t), '{}'::jsonb));

  return j;
end $$;

/* ============================================================
   THE GUEST PAGE  (no login at all)
   Only what the public page already shows: the seminary's own
   details, public programmes, the public chronicle and gallery,
   and names/roles for the community section. No phone numbers,
   no e-mail addresses, no dates of birth, nothing private.
   ============================================================ */
create or replace function public.rooh_pull_public()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare j jsonb;
begin
  j := jsonb_build_object('at', now(), 'public', true);

  j := j || jsonb_build_object('users', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', doc->>'id', 'name', doc->>'name', 'role', doc->>'role',
      'batch', doc->>'batch', 'house', doc->>'house', 'photo', doc->>'photo',
      'active', true, 'responsibilities', coalesce(doc->'responsibilities', '[]'::jsonb))), '[]'::jsonb)
    from public.profiles
    where active and coalesce(doc->>'role','') <> 'viewer'));

  j := j || jsonb_build_object('events',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.events));
  j := j || jsonb_build_object('chronicle',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.chronicle where is_public));
  j := j || jsonb_build_object('albums',
        (select coalesce(jsonb_agg(doc), '[]'::jsonb) from public.albums where is_public));
  j := j || jsonb_build_object('photos',
        (select coalesce(jsonb_agg(p.doc), '[]'::jsonb)
         from public.photos p join public.albums a on a.id = p.album_id where a.is_public));

  /* the seminary's editable words and lists, nothing else */
  j := j || jsonb_build_object('settings', (
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', 's_main', 'content', doc->'content', 'batches', doc->'batches',
      'batchNames', doc->'batchNames', 'dioceses', doc->'dioceses',
      'seminaryPhoto', doc->'seminaryPhoto', 'theme', doc->'theme'))), '[]'::jsonb)
    from public.settings where id = 's_main'));

  return j;
end $$;

/* ============================================================
   VERIFICATION — used by Admin Console -> Backend -> Step 4
   ============================================================ */
create or replace function public.rooh_verify()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare counts jsonb; links jsonb;
begin
  if not public.rooh_can('roles.manage') then
    raise exception 'Only an Administrator may verify the migration.';
  end if;

  counts := jsonb_build_object(
    'duties', (select count(*) from public.duties),
    'notices', (select count(*) from public.notices),
    'events', (select count(*) from public.events),
    'albums', (select count(*) from public.albums),
    'photos', (select count(*) from public.photos),
    'prayers', (select count(*) from public.prayers),
    'library', (select count(*) from public.library),
    'notes', (select count(*) from public.notes),
    'docs', (select count(*) from public.docs),
    'vehicles', (select count(*) from public.vehicles),
    'bookings', (select count(*) from public.bookings),
    'chronicle', (select count(*) from public.chronicle),
    'settings', (select count(*) from public.settings),
    'confslots', (select count(*) from public.conf_slots),
    'classgrid', (select count(*) from public.class_grid),
    'ttgroups', (select count(*) from public.tt_groups),
    'ttweekly', (select count(*) from public.tt_weekly),
    'ttspecial', (select count(*) from public.tt_special),
    'ttmods', (select count(*) from public.tt_mods),
    'users', (select count(*) from public.profiles),
    'notifs', (select count(*) from public.notifs),
    'audit', (select count(*) from public.audit),
    'confbook', (select count(*) from public.conf_bookings),
    'confreq', (select count(*) from public.conf_requests)
  );

  links := jsonb_build_object(
    'duty leaders that exist',        (select count(*) from public.duties d join public.profiles p on p.id = d.doc->>'leader'),
    'duties with a leader',           (select count(*) from public.duties where coalesce(doc->>'leader','') <> ''),
    'photos inside a known album',    (select count(*) from public.photos ph join public.albums a on a.id = ph.album_id),
    'photos in total',                (select count(*) from public.photos),
    'bookings on a known vehicle',    (select count(*) from public.bookings b join public.vehicles v on v.id = b.vehicle_id),
    'bookings in total',              (select count(*) from public.bookings),
    'conference bookings on a known period', (select count(*) from public.conf_bookings c join public.conf_slots s on s.id = c.slot_id),
    'conference bookings in total',   (select count(*) from public.conf_bookings),
    'weekly periods in a known group',(select count(*) from public.tt_weekly w join public.tt_groups g on g.id = w.group_id),
    'weekly periods in total',        (select count(*) from public.tt_weekly),
    'members with a photograph',      (select count(*) from public.profiles where coalesce(doc->>'photo','') <> ''),
    'files still stored as data URLs',(select count(*) from public.profiles where coalesce(doc->>'photo','') like 'data:%')
  );

  return jsonb_build_object('counts', counts, 'links', links, 'at', now());
end $$;

/* ---------- a member may edit their own profile, but not their own
     role, permissions or account status ---------- */
create or replace function public.rooh_profile_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.rooh_can('users.manage') or public.rooh_can('roles.manage') then
    return new;
  end if;
  if new.id <> old.id then
    raise exception 'The Rooh id of a profile cannot be changed.';
  end if;
  new.doc := new.doc || jsonb_build_object(
    'role',       coalesce(old.doc->'role',       new.doc->'role'),
    'username',   coalesce(old.doc->'username',   new.doc->'username'),
    'perms',      coalesce(old.doc->'perms',      '[]'::jsonb),
    'extraRoles', coalesce(old.doc->'extraRoles', '[]'::jsonb),
    'active',     coalesce(old.doc->'active',     'true'::jsonb),
    'id',         coalesce(old.doc->'id',         new.doc->'id'));
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.rooh_profile_guard();

/* ---------- who may call what ---------- */
revoke all on function public.rooh_pull(timestamptz) from anon;
grant execute on function public.rooh_pull(timestamptz)  to authenticated;
grant execute on function public.rooh_whoami()           to authenticated;
grant execute on function public.rooh_verify()           to authenticated;
grant execute on function public.rooh_can(text)          to authenticated;
grant execute on function public.rooh_perms()            to authenticated;
grant execute on function public.rooh_role()             to authenticated;
grant execute on function public.rooh_id()               to authenticated;
grant execute on function public.rooh_doc()              to authenticated;
/* the guest page — and only the guest page — is open to everyone */
grant execute on function public.rooh_pull_public()      to anon, authenticated;
