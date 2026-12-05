begin;

create schema if not exists emergency_private;
revoke all on schema emergency_private from public, anon, authenticated;

create table emergency_private.sandbox_requests (
  id uuid primary key,
  token_hash bytea not null,
  demo_area text not null check (demo_area in ('demo-addis', 'demo-adama', 'demo-other')),
  status text not null default 'pending'
    check (status in ('pending', 'submitted', 'delivered', 'acknowledged', 'in-progress', 'failed')),
  recipient uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table emergency_private.sandbox_requests enable row level security;
revoke all on emergency_private.sandbox_requests from public, anon, authenticated;
create index sandbox_requests_recent on emergency_private.sandbox_requests (created_at desc);

create function public.sandbox_emergency_request(
  p_id uuid, p_secret uuid, p_area text default null, p_submit boolean default false
)
returns table(id uuid, status text, created_at timestamptz, updated_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  secret_hash bytea := sha256(convert_to(p_secret::text, 'UTF8'));
begin
  if p_id is null or p_secret is null or p_id = p_secret then return; end if;
  if p_area is not null then
    if p_area not in ('demo-addis', 'demo-adama', 'demo-other') then return; end if;
    perform pg_advisory_xact_lock(1172026);
    if not exists (select 1 from emergency_private.sandbox_requests r where r.id = p_id) then
      if (select count(*) from emergency_private.sandbox_requests r where r.created_at > now() - interval '1 minute') >= 20
        or (select count(*) from emergency_private.sandbox_requests r where r.created_at > now() - interval '1 day') >= 200
      then return; end if;
      insert into emergency_private.sandbox_requests (id, token_hash, demo_area)
      values (p_id, secret_hash, p_area);
    end if;
  end if;
  if p_submit then
    update emergency_private.sandbox_requests r
    set status = 'submitted', updated_at = clock_timestamp()
    where r.id = p_id and r.token_hash = secret_hash and r.status = 'pending'
      and r.created_at > now() - interval '1 day';
  end if;
  return query
    select r.id, r.status, r.created_at, r.updated_at
    from emergency_private.sandbox_requests r
    where r.id = p_id and r.token_hash = secret_hash and r.created_at > now() - interval '1 day';
end;
$$;

create function public.list_sandbox_emergencies()
returns table(id uuid, demo_area text, status text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.demo_area, r.status, r.created_at, r.updated_at
  from emergency_private.sandbox_requests r
  where r.created_at > now() - interval '1 day'
    and exists (select 1 from public.staff_access s where s.user_id = (select auth.uid()) and s.role = 'action-taker')
    and ((r.status = 'submitted' and r.recipient is null) or r.recipient = (select auth.uid()))
  order by (r.status in ('failed', 'in-progress')), r.created_at desc
  limit 100
$$;

create function public.advance_sandbox_emergency(p_id uuid, p_status text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  staff_id uuid := auth.uid();
begin
  update emergency_private.sandbox_requests r
  set status = p_status, recipient = staff_id, updated_at = clock_timestamp()
  where r.id = p_id and r.created_at > now() - interval '1 day'
    and exists (select 1 from public.staff_access s where s.user_id = staff_id and s.role = 'action-taker')
    and (
      (r.recipient is null and r.status = 'submitted' and p_status = 'delivered')
      or (r.recipient = staff_id and (
        (r.status = 'delivered' and p_status in ('acknowledged', 'failed'))
        or (r.status = 'acknowledged' and p_status in ('in-progress', 'failed'))
        or (r.status = 'in-progress' and p_status = 'failed')
      ))
    );
  return found;
end;
$$;

revoke all on function public.sandbox_emergency_request(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.list_sandbox_emergencies() from public, anon, authenticated;
revoke all on function public.advance_sandbox_emergency(uuid, text) from public, anon, authenticated;
grant execute on function public.sandbox_emergency_request(uuid, uuid, text, boolean) to anon, authenticated;
grant execute on function public.list_sandbox_emergencies() to authenticated;
grant execute on function public.advance_sandbox_emergency(uuid, text) to authenticated;

commit;

