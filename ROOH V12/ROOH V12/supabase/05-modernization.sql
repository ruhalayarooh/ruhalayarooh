-- ============================================================
-- Rooh Modernization & Performance Indexes Migration (Idempotent)
-- Phase 11 & Phase 12 Database Maintenance
--
-- This script safely adds expression indexes for:
-- 1. Three-tier anonymous message lookups (ADM-, SND-, RCV-)
-- 2. Spiritual conference & Father meeting status indexing
-- 3. Notification delivery code lookups
--
-- Completely non-destructive: uses IF NOT EXISTS and creates
-- NO schema alterations that would impact existing records or RLS.
-- ============================================================

-- 1. Audit Table: Indexed access for linked anonymous message trace codes
create index if not exists audit_code_idx on public.audit (code);
create index if not exists audit_adm_code_idx on public.audit ((doc->>'admCode'));
create index if not exists audit_snd_code_idx on public.audit ((doc->>'sndCode'));
create index if not exists audit_rcv_code_idx on public.audit ((doc->>'rcvCode'));

-- 2. Conference Requests: Status indexing for fast pending/rescheduled/completed queries
create index if not exists conf_requests_status_idx on public.conf_requests (status);
create index if not exists conf_requests_date_idx on public.conf_requests ((doc->>'date'));

-- 3. Notifications: Code indexing for recipient trace verification
create index if not exists notifs_code_idx on public.notifs ((doc->>'code'));
create index if not exists notifs_user_unread_idx on public.notifs (user_id) where (coalesce((doc->>'read')::boolean, false) is false);

-- 4. Settings: Documentation comment
comment on table public.settings is 'Seminary-wide global settings, content texts, and configured social media platforms';
