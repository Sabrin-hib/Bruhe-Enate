begin;

create table tilla_auth.locked_sessions (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  locked_at timestamptz not null default now()
);
alter table tilla_auth.locked_sessions enable row level security;
revoke all on tilla_auth.locked_sessions from public, anon, authenticated;

create function public.tilla_lock_current_session()
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  insert into tilla_auth.locked_sessions (session_id)
  select s.id from auth.sessions s
  where s.id::text = (select auth.jwt()) ->> 'session_id' and s.user_id = (select auth.uid())
  on conflict (session_id) do nothing;
  return exists (
    select 1 from tilla_auth.locked_sessions l join auth.sessions s on s.id = l.session_id
    where s.id::text = (select auth.jwt()) ->> 'session_id' and s.user_id = (select auth.uid())
  );
end
$$;
revoke all on function public.tilla_lock_current_session() from public, anon, authenticated;
grant execute on function public.tilla_lock_current_session() to authenticated;


create or replace function public.tilla_access_state()
returns table(active boolean, verified boolean, registered boolean, passcode_session boolean,
  administrator boolean, action_taker boolean, strong boolean, membership_pending boolean, authenticator_bound boolean)
language sql stable security definer set search_path = ''
as $$
  select
    exists (select 1 from auth.sessions s
      where s.id::text = (select auth.jwt()) ->> 'session_id' and s.user_id = (select auth.uid())
      and not exists (select 1 from tilla_auth.locked_sessions l where l.session_id = s.id)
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


commit;

