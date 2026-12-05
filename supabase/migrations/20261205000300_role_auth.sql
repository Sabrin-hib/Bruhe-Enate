begin;

create schema tilla_auth;
revoke all on schema tilla_auth from public, anon, authenticated;

create table tilla_auth.identity_settings (
  singleton boolean primary key default true check (singleton),
  mode text not null check (mode in ('disabled', 'fayda', 'sandbox')),
  provider text,
  check (mode <> 'fayda' or (provider is not null and provider ~ '^custom:[a-z0-9][a-z0-9_-]*$'))
);
insert into tilla_auth.identity_settings (mode) values ('disabled');

create table tilla_auth.membership_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organization text not null check (char_length(btrim(organization)) between 2 and 120),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

alter table tilla_auth.identity_settings enable row level security;
alter table tilla_auth.membership_requests enable row level security;
revoke all on tilla_auth.identity_settings, tilla_auth.membership_requests from public, anon, authenticated;

create table tilla_auth.staff_authenticator (
  user_id uuid primary key references auth.users(id) on delete cascade,
  factor_id uuid not null,
  confirmed_at timestamptz not null default now()
);

alter table tilla_auth.staff_authenticator enable row level security;
revoke all on tilla_auth.staff_authenticator from public, anon, authenticated;

create function tilla_auth.verified_identity(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u cross join tilla_auth.identity_settings settings
    where u.id = p_user and u.email_confirmed_at is not null and (
      (settings.mode = 'fayda' and exists (
        select 1 from auth.identities i where i.user_id = u.id and i.provider = settings.provider
          and i.identity_data ->> 'email_verified' = 'true' and lower(i.identity_data ->> 'email') = lower(u.email)
      ))
      or (settings.mode = 'sandbox' and u.email like '%@example.test'
          and u.raw_app_meta_data ->> 'tilla_fictional_identity' = 'true')
    )
  )
$$;

create function public.tilla_access_state()
returns table(active boolean, verified boolean, registered boolean, passcode_session boolean,
  administrator boolean, action_taker boolean, strong boolean, membership_pending boolean, authenticator_bound boolean)
language sql stable security definer set search_path = ''
as $$
  select
    exists (select 1 from auth.sessions s
      where s.id::text = (select auth.jwt()) ->> 'session_id' and s.user_id = (select auth.uid())
      and s.created_at > now() - interval '8 hours' and (s.not_after is null or s.not_after > now())),
    tilla_auth.verified_identity((select auth.uid())),
    exists (select 1 from auth.users u where u.id = (select auth.uid()) and nullif(u.encrypted_password, '') is not null),
    coalesce((select auth.jwt()) -> 'amr' @> '[{"method":"password"}]'::jsonb, false),
    exists (select 1 from public.staff_access s where s.user_id = (select auth.uid()) and s.role = 'administrator'),
    exists (select 1 from public.staff_access s join tilla_auth.membership_requests m on m.user_id = s.user_id
      where s.user_id = (select auth.uid()) and s.role = 'action-taker' and m.reviewed_at is not null and m.reviewed_by is not null),
    coalesce((select auth.jwt()) ->> 'aal' = 'aal2', false) and exists (
      select 1 from tilla_auth.staff_authenticator a join auth.mfa_factors f on f.id = a.factor_id and f.user_id = a.user_id
      where a.user_id = (select auth.uid()) and f.status = 'verified' and f.factor_type = 'totp'
    ),
    exists (select 1 from tilla_auth.membership_requests m
      where m.user_id = (select auth.uid()) and m.reviewed_at is null),
    exists (select 1 from tilla_auth.staff_authenticator a join auth.mfa_factors f on f.id = a.factor_id and f.user_id = a.user_id
      where a.user_id = (select auth.uid()) and f.status = 'verified' and f.factor_type = 'totp')
$$;

create function public.tilla_can_access(p_role text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select active and verified and registered and passcode_session
    and case p_role
      when 'user' then not administrator and not action_taker
      when 'administrator' then administrator and strong
      when 'action-taker' then action_taker and strong
      else false end
  from public.tilla_access_state()
$$;

create function public.tilla_confirm_staff_mfa(p_factor uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  account uuid := auth.uid();
  identity_mode text := (select mode from tilla_auth.identity_settings);
begin
  if not exists (
    select 1 from public.tilla_access_state() s
    where s.active and s.verified and s.registered and (s.administrator or s.action_taker)
  ) or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' or not exists (
    select 1 from auth.mfa_factors f where f.user_id = account and f.id = p_factor and f.status = 'verified' and f.factor_type = 'totp'
  ) then return false; end if;

  if identity_mode = 'fayda' and not jsonb_path_exists(coalesce(auth.jwt(), '{}'::jsonb),
      '$.amr[*] ? (@.method == "oauth" && @.timestamp > $since)',
      jsonb_build_object('since', extract(epoch from now() - interval '10 minutes'))) then return false; end if;
  if identity_mode = 'sandbox' and not coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]'::jsonb, false)
  then return false; end if;

  insert into tilla_auth.staff_authenticator (user_id, factor_id) values (account, p_factor)
  on conflict (user_id) do update set factor_id = excluded.factor_id, confirmed_at = clock_timestamp();
  return true;
end
$$;

create function public.request_tilla_membership(p_organization text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not (select public.tilla_can_access('user'))
    or p_organization is null or char_length(btrim(p_organization)) not between 2 and 120
  then return false; end if;
  insert into tilla_auth.membership_requests (user_id, organization)
  values ((select auth.uid()), btrim(p_organization))
  on conflict (user_id) do nothing;
  return found;
end
$$;

create function public.list_tilla_memberships()
returns table(user_id uuid, organization text, requested_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, m.organization, m.requested_at
  from tilla_auth.membership_requests m
  where (select public.tilla_can_access('administrator')) and m.reviewed_at is null
  order by m.requested_at limit 100
$$;

create function public.approve_tilla_membership(p_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not (select public.tilla_can_access('administrator')) or p_user is null
     or p_user = (select auth.uid()) or not tilla_auth.verified_identity(p_user)
     or exists (select 1 from public.staff_access where user_id = p_user and role = 'administrator')
  then return false; end if;
  update tilla_auth.membership_requests
    set reviewed_at = clock_timestamp(), reviewed_by = (select auth.uid())
    where user_id = p_user and reviewed_at is null;
  if not found then return false; end if;
  insert into public.staff_access (user_id, role) values (p_user, 'action-taker') on conflict do nothing;
  return true;
end
$$;

revoke all on function tilla_auth.verified_identity(uuid) from public, anon, authenticated;
revoke all on function public.tilla_access_state(), public.tilla_can_access(text),
  public.tilla_confirm_staff_mfa(uuid), public.request_tilla_membership(text), public.list_tilla_memberships(), public.approve_tilla_membership(uuid)
from public, anon, authenticated;
grant execute on function public.tilla_access_state(), public.tilla_can_access(text),
  public.tilla_confirm_staff_mfa(uuid), public.request_tilla_membership(text), public.list_tilla_memberships(), public.approve_tilla_membership(uuid)
to authenticated;

alter policy "Staff can read their own roles" on public.staff_access
  using (user_id = (select auth.uid()) and (select public.tilla_can_access(role)));
alter policy "Survivors can submit their own reports" on public.reports
  with check ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and assigned_to is null and status = 'submitted');
alter policy "Survivors can read their own reports" on public.reports
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()));
alter policy "Action takers can read assigned reports" on public.reports
  using ((select public.tilla_can_access('action-taker')) and assigned_to = (select auth.uid()));
alter policy "Owners can read their private evidence" on storage.objects
  using ((select public.tilla_can_access('user')) and bucket_id = 'confidential-evidence'
    and owner_id = (select auth.uid())::text and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.list_sandbox_emergencies()
returns table(id uuid, demo_area text, status text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.demo_area, r.status, r.created_at, r.updated_at
  from emergency_private.sandbox_requests r
  where (select public.tilla_can_access('action-taker')) and r.created_at > now() - interval '1 day'
    and ((r.status = 'submitted' and r.recipient is null) or r.recipient = (select auth.uid()))
  order by (r.status in ('failed', 'in-progress')), r.created_at desc limit 100
$$;

create or replace function public.advance_sandbox_emergency(p_id uuid, p_status text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare staff_id uuid := auth.uid();
begin
  if not (select public.tilla_can_access('action-taker')) then return false; end if;
  update emergency_private.sandbox_requests r
  set status = p_status, recipient = staff_id, updated_at = clock_timestamp()
  where r.id = p_id and r.created_at > now() - interval '1 day' and (
    (r.recipient is null and r.status = 'submitted' and p_status = 'delivered')
    or (r.recipient = staff_id and (
      (r.status = 'delivered' and p_status in ('acknowledged', 'failed'))
      or (r.status = 'acknowledged' and p_status in ('in-progress', 'failed'))
      or (r.status = 'in-progress' and p_status = 'failed')
    ))
  );
  return found;
end
$$;

commit;



