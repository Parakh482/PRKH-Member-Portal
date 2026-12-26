-- Student complaints and certificate requests
-- Mirrors the production schema for portal-requests (migration 20261226074942).
-- Backend access only: the Edge Function uses the service_role key server-side.

create table if not exists public.portal_request_challenges (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  nonce_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.portal_requests (
  id uuid primary key default gen_random_uuid(),
  request_type text not null check (request_type in ('complaint', 'certificate')),
  student_id text not null,
  student_name text not null,
  course text not null default '',
  subject text not null default '',
  message text not null default '',
  certificate_type text check (certificate_type is null or certificate_type in ('bonafide', 'character')),
  purpose text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'solved', 'approved', 'rejected')),
  admin_reply text not null default '',
  admin_note text not null default '',
  certificate_no text not null default '',
  approved_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  solved_at timestamptz,
  approved_at timestamptz
);

create index if not exists portal_request_challenges_expiry_idx
  on public.portal_request_challenges (expires_at);
create index if not exists portal_requests_student_created_idx
  on public.portal_requests (student_id, created_at desc);
create index if not exists portal_requests_type_status_created_idx
  on public.portal_requests (request_type, status, created_at desc);

alter table public.portal_request_challenges enable row level security;
alter table public.portal_requests enable row level security;

revoke all on table public.portal_request_challenges, public.portal_requests
  from anon, authenticated;
grant select, insert, update on table public.portal_request_challenges, public.portal_requests
  to service_role;
