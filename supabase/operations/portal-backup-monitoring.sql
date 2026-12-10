-- TSPDC backup + monitoring database objects.
-- Apply only after confirming the existing private.library_cron_auth table,
-- verify_library_cron_token RPC, Vault secret library_close_cron_secret,
-- pg_cron, pg_net and supabase_vault extensions are present.

create table if not exists public.portal_error_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  severity text not null default 'error' check (severity in ('error','warning')),
  source text not null default 'browser',
  route text,
  message text not null,
  stack text
);
alter table public.portal_error_events enable row level security;
revoke all on public.portal_error_events from anon, authenticated;
grant all on public.portal_error_events to service_role;

create table if not exists public.portal_push_deliveries (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 title text not null,
 course text not null default 'All',
 sent integer not null default 0,
 failed integer not null default 0,
 removed integer not null default 0,
 total integer not null default 0
);
alter table public.portal_push_deliveries enable row level security;
revoke all on public.portal_push_deliveries from anon, authenticated;
grant all on public.portal_push_deliveries to service_role;

create table if not exists private.portal_error_rate (
  ip_hash text primary key,
  window_start timestamptz not null,
  event_count integer not null default 0
);

create or replace function public.tspdc_allow_portal_error(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  insert into private.portal_error_rate(ip_hash,window_start,event_count)
  values (left(coalesce(p_ip_hash,''),64),date_trunc('minute',now()),1)
  on conflict (ip_hash) do update set
    event_count=case when private.portal_error_rate.window_start<date_trunc('minute',now())
      then 1 else private.portal_error_rate.event_count+1 end,
    window_start=date_trunc('minute',now())
  returning event_count into n;
  return n<=10;
end;
$$;
revoke all on function public.tspdc_allow_portal_error(text) from public,anon,authenticated;
grant execute on function public.tspdc_allow_portal_error(text) to service_role;

create or replace function public.tspdc_restore_portal_snapshot(p_docs jsonb,p_admins jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare docs_count integer; admins_count integer;
begin
  if jsonb_typeof(p_docs)<>'array' or jsonb_typeof(p_admins)<>'array' then
    raise exception 'Invalid backup format';
  end if;
  delete from public.tspdc_docs;
  insert into public.tspdc_docs(collection,id,data,updated_at)
  select x.collection,x.id,x.data,coalesce(x.updated_at,now())
  from jsonb_to_recordset(p_docs) as x(collection text,id text,data jsonb,updated_at timestamptz);
  get diagnostics docs_count=row_count;
  delete from public.tspdc_admins;
  insert into public.tspdc_admins(email) select value from jsonb_array_elements_text(p_admins);
  get diagnostics admins_count=row_count;
  return jsonb_build_object('ok',true,'documents_restored',docs_count,'admins_restored',admins_count);
end;
$$;
revoke all on function public.tspdc_restore_portal_snapshot(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.tspdc_restore_portal_snapshot(jsonb,jsonb) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portal-backups','portal-backups',false,52428800,array['application/json'])
on conflict(id) do nothing;
grant select,insert,update,delete on public.tspdc_docs,public.tspdc_admins to service_role;

create or replace function private.tspdc_cleanup_monitor_data()
returns void language plpgsql security definer set search_path = ''
as $$
begin
 delete from public.portal_error_events where created_at<now()-interval '30 days';
 delete from public.portal_push_deliveries where created_at<now()-interval '180 days';
 delete from private.portal_error_rate where window_start<now()-interval '2 days';
end;
$$;
revoke all on function private.tspdc_cleanup_monitor_data() from public,anon,authenticated;

-- Cron schedule: 02:30 IST = 21:00 UTC; cleanup at 02:45 IST.
-- Use cron.schedule() only once per job name; don't edit cron.job directly.


select cron.schedule(
 'tspdc-daily-portal-backup',
 '0 21 * * *',
 $job$
  select net.http_post(
   url := 'https://edwrvyxrejhgafpylegu.supabase.co/functions/v1/portal-backup',
   headers := jsonb_build_object(
    'Content-Type','application/json',
    'x-library-cron-token',
    (select decrypted_secret from vault.decrypted_secrets where name='library_close_cron_secret')
   ),
   body := '{"action":"run"}'::jsonb,
   timeout_milliseconds := 60000
  );
 $job$
);
select cron.schedule(
 'tspdc-monitor-retention',
 '15 21 * * *',
 'select private.tspdc_cleanup_monitor_data();'
);
