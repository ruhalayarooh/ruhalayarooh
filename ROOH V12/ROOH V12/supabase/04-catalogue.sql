/* ============================================================
   Rooh — 04 · ROLES & PERMISSIONS CATALOGUE
   ------------------------------------------------------------
   Run this FOURTH. It contains NO house data — only the same
   roles and permissions that js/rbac.js already defines, copied
   exactly, so that Row Level Security grants precisely what the
   interface grants. Safe to run again at any time.
   ============================================================ */

insert into public.permissions (key, label) values
  ('users.manage', 'Create / edit / disable user accounts'),
  ('roles.manage', 'Assign roles & management roles'),
  ('perms.manage', 'Grant or revoke custom permissions'),
  ('duty.manage', 'Create, edit, publish & delete duties'),
  ('duty.view', 'View the DutyBoard'),
  ('notice.publish', 'Publish and pin notices'),
  ('notify.send', 'Send notifications (in-app / email)'),
  ('calendar.manage', 'Add & edit calendar events'),
  ('prayer.manage', 'Manage prayer schedule & files'),
  ('gallery.upload', 'Upload photos & create albums'),
  ('library.manage', 'Manage the library catalogue'),
  ('notes.manage', 'Upload & manage class notes'),
  ('docs.upload', 'Upload documents & timetables'),
  ('directory.edit', 'Edit member profiles & photos'),
  ('vehicle.manage', 'Manage vehicles, bookings & travel logs'),
  ('vehicle.book', 'Book a vehicle'),
  ('chronicle.manage', 'Write chronicle entries'),
  ('audit.view', 'View the audit log'),
  ('settings.manage', 'Change system configuration'),
  ('board.view', 'Open the projector display board'),
  ('batch.manage', 'Create, rename, delete and promote batches & dioceses'),
  ('notify.anon', 'Send an anonymous message to another member'),
  ('data.clear', 'Clear expired notices, notifications and old records'),
  ('conference.hold', 'Open spiritual conference times and see who has booked'),
  ('conference.book', 'Book a spiritual conference with a Father'),
  ('timetable.manage', 'Create and change the timetable')
on conflict (key) do update set label = excluded.label;

insert into public.roles (id, label, icon, tone, is_member, protected, sort, perms) values
  ('admin', 'Administrator', '👑', 'gold', false, true, 10, array['users.manage','roles.manage','perms.manage','duty.manage','duty.view','notice.publish','notify.send','calendar.manage','prayer.manage','gallery.upload','library.manage','notes.manage','docs.upload','directory.edit','vehicle.manage','vehicle.book','chronicle.manage','audit.view','settings.manage','board.view','batch.manage','notify.anon','data.clear','conference.hold','conference.book','timetable.manage']::text[]),
  ('uploader', 'Uploader', '📤', 'blue', false, true, 20, array['duty.view','gallery.upload','docs.upload','prayer.manage','library.manage','chronicle.manage','directory.edit','calendar.manage','vehicle.book','notes.manage','users.manage','batch.manage','notify.anon','notify.send','data.clear','timetable.manage']::text[]),
  ('workmaster', 'Work Master', '🧭', 'amber', false, true, 30, array['duty.view','duty.manage','notify.send','notify.anon','board.view','vehicle.book']::text[]),
  ('vehiclemaster', 'Vehicle Master', '🚐', 'blue', false, true, 40, array['duty.view','vehicle.manage','vehicle.book','board.view','notify.send','notify.anon']::text[]),
  ('father', 'Father', '✝️', 'rose', true, false, 50, array['duty.view','notice.publish','notify.send','notify.anon','calendar.manage','board.view','vehicle.book','audit.view','conference.hold','conference.book']::text[]),
  ('brother', 'Brother', '🕊️', 'green', true, false, 60, array['duty.view','vehicle.book','notify.anon','conference.book']::text[]),
  ('staff', 'Non-Teaching Staff', '🧰', 'blue', true, false, 70, array['duty.view','vehicle.book','notify.anon']::text[]),
  ('viewer', 'Display Board', '📺', '', false, false, 80, array['board.view','duty.view']::text[]),
  ('public', 'Public User', '🌐', '', false, false, 90, '{}'::text[])
on conflict (id) do update set label = excluded.label, icon = excluded.icon, tone = excluded.tone,
  is_member = excluded.is_member, protected = excluded.protected, sort = excluded.sort, perms = excluded.perms;

insert into public.mgmt_roles (id, label, icon, perms) values
  ('vehiclemaster', 'Vehicle Master', '🚐', array['vehicle.manage','vehicle.book']::text[]),
  ('librarian', 'Library Manager', '📚', array['library.manage','docs.upload']::text[]),
  ('academic', 'Academic Coordinator', '🎓', array['docs.upload','calendar.manage','notify.send']::text[]),
  ('event', 'Event Coordinator', '🎪', array['calendar.manage','notice.publish','notify.send']::text[]),
  ('choir', 'Choir Coordinator', '🎼', array['prayer.manage','calendar.manage']::text[]),
  ('warden', 'Hostel Warden', '🏠', array['directory.edit','notify.send']::text[]),
  ('sacristan', 'Sacristan', '🕯️', array['prayer.manage']::text[]),
  ('sports', 'Sports Coordinator', '⚽', array['notice.publish','calendar.manage']::text[]),
  ('media', 'Media Coordinator', '🎥', array['gallery.upload','chronicle.manage']::text[])
on conflict (id) do update set label = excluded.label, icon = excluded.icon, perms = excluded.perms;

/* a quick look at what was loaded */
select id, label, cardinality(perms) as permissions from public.roles order by sort;