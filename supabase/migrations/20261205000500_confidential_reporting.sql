begin;

-- Case data is kept separate from the legacy, short-description reports table.
create table public.survivor_cases (
  id uuid primary key default gen_random_uuid(),
  case_reference text not null unique default ('TIL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  reporter_id uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  state text not null default 'draft' check (state in ('draft', 'submitted', 'in-review', 'closed')),
  violence_type text check (violence_type in ('physical','sexual','psychological','domestic','economic','harassment','forced-marriage','child-marriage','trafficking','technology-abuse','fgm','other','prefer-not-to-say')),
  incident_date date,
  incident_time text check (incident_time is null or incident_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  description text check (description is null or char_length(description) <= 10000),
  safety_situation text check (safety_situation is null or safety_situation in ('safe-now','not-safe','unsure')),
  perpetrator_relationship text check (perpetrator_relationship is null or char_length(perpetrator_relationship) <= 200),
  children_affected boolean,
  preferred_assistance text[] not null default '{}',
  safe_contact_method text check (safe_contact_method is null or safe_contact_method in ('phone','sms','email','in-person','none')),
  safe_contact_time text check (safe_contact_time is null or char_length(safe_contact_time) <= 120),
  region text check (region is null or char_length(region) <= 120),
  zone text check (zone is null or char_length(zone) <= 120),
  woreda text check (woreda is null or char_length(woreda) <= 120),
  city text check (city is null or char_length(city) <= 120),
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  location_precision text check (location_precision is null or location_precision in ('approximate','exact')),
  location_consent boolean not null default false,
  recipient_consent boolean not null default false,
  submission_consent boolean not null default false,
  authorized_services text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  constraint report_service_values check (authorized_services <@ array['police','legal','healthcare','counselor','social-worker','women-protection','child-protection']::text[]
    and preferred_assistance <@ array['police','legal','healthcare','counselor','social-worker','women-protection','child-protection']::text[]),
  constraint submitted_case_complete check (state = 'draft' or (violence_type is not null and cardinality(authorized_services) > 0 and recipient_consent and submission_consent))
);
create index survivor_cases_owner_created on public.survivor_cases (reporter_id, created_at desc);
create index survivor_cases_recipient_queue on public.survivor_cases (assigned_to, state, created_at desc);
create function public.set_survivor_case_updated_at()
returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger survivor_cases_touch_updated_at before update on public.survivor_cases
  for each row execute function public.set_survivor_case_updated_at();
alter table public.survivor_cases enable row level security;
revoke all on public.survivor_cases from public, anon, authenticated;
grant select on public.survivor_cases to authenticated;
grant insert (reporter_id, violence_type, incident_date, incident_time, description, safety_situation,
  perpetrator_relationship, children_affected, preferred_assistance, safe_contact_method, safe_contact_time,
  region, zone, woreda, city, latitude, longitude, location_precision, location_consent,
  recipient_consent, submission_consent, authorized_services)
  on public.survivor_cases to authenticated;
grant update (violence_type, incident_date, incident_time, description, safety_situation,
  perpetrator_relationship, children_affected, preferred_assistance, safe_contact_method, safe_contact_time,
  region, zone, woreda, city, latitude, longitude, location_precision, location_consent,
  recipient_consent, submission_consent, authorized_services)
  on public.survivor_cases to authenticated;
create policy "Survivors manage their own drafts and read their cases" on public.survivor_cases for select to authenticated
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()));
create policy "Survivors create their own drafts" on public.survivor_cases for insert to authenticated
  with check ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and state = 'draft' and assigned_to is null);
create policy "Survivors edit their own drafts" on public.survivor_cases for update to authenticated
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and state = 'draft')
  with check ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and state = 'draft' and assigned_to is null);
create policy "Survivors delete their own drafts" on public.survivor_cases for delete to authenticated
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and state = 'draft');
create policy "Action takers read explicitly assigned cases" on public.survivor_cases for select to authenticated
  using ((select public.tilla_can_access('action-taker')) and assigned_to = (select auth.uid()));

create table public.survivor_case_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.survivor_cases(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  object_path text not null unique,
  original_name text not null check (char_length(original_name) between 1 and 180),
  media_type text not null check (media_type in ('image/jpeg','image/png','image/webp','application/pdf','text/plain','audio/webm','audio/ogg','audio/mpeg','audio/mp4','video/mp4','video/webm')),
  byte_size bigint not null check (byte_size between 1 and 10485760),
  created_at timestamptz not null default now()
);
alter table public.survivor_case_evidence enable row level security;
revoke all on public.survivor_case_evidence from public, anon, authenticated;
grant select, insert, delete on public.survivor_case_evidence to authenticated;
create policy "Survivors read evidence for their cases" on public.survivor_case_evidence for select to authenticated
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and exists (
    select 1 from public.survivor_cases c where c.id = case_id and c.reporter_id = (select auth.uid())
  ));
create policy "Survivors add evidence to their cases" on public.survivor_case_evidence for insert to authenticated
  with check ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and exists (
    select 1 from public.survivor_cases c where c.id = case_id and c.reporter_id = (select auth.uid()) and c.state = 'draft'
  ))
;
create policy "Survivors delete evidence on drafts" on public.survivor_case_evidence for delete to authenticated
  using ((select public.tilla_can_access('user')) and reporter_id = (select auth.uid()) and exists (
    select 1 from public.survivor_cases c where c.id = case_id and c.reporter_id = (select auth.uid()) and c.state = 'draft'
  ));
create policy "Assigned action takers read case evidence" on public.survivor_case_evidence for select to authenticated
  using ((select public.tilla_can_access('action-taker')) and exists (
    select 1 from public.survivor_cases c where c.id = case_id and c.assigned_to = (select auth.uid())
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('survivor-case-evidence', 'survivor-case-evidence', false, 10485760,
  array['image/jpeg','image/png','image/webp','application/pdf','text/plain','audio/webm','audio/ogg','audio/mpeg','audio/mp4','video/mp4','video/webm'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Survivors upload evidence to their draft cases" on storage.objects for insert to authenticated
  with check (bucket_id = 'survivor-case-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.survivor_cases c where c.id::text = (storage.foldername(name))[2]
      and c.reporter_id = (select auth.uid()) and c.state = 'draft' and (select public.tilla_can_access('user'))));
create policy "Case owners and assigned action takers read evidence" on storage.objects for select to authenticated
  using (bucket_id = 'survivor-case-evidence' and exists (
    select 1 from public.survivor_cases c where c.id::text = (storage.foldername(name))[2]
      and ((c.reporter_id = (select auth.uid()) and (select public.tilla_can_access('user')))
        or (c.assigned_to = (select auth.uid()) and (select public.tilla_can_access('action-taker'))))
  ));
create policy "Case owners delete evidence on drafts" on storage.objects for delete to authenticated
  using (bucket_id = 'survivor-case-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.survivor_cases c where c.id::text = (storage.foldername(name))[2]
      and c.reporter_id = (select auth.uid()) and c.state = 'draft' and (select public.tilla_can_access('user'))));

-- Keep this RPC narrow: service assignment is explicit and performed only by authorized administrators.
create function public.assign_tilla_case(p_case uuid, p_action_taker uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not (select public.tilla_can_access('administrator')) then return false; end if;
  update public.survivor_cases c set assigned_to = p_action_taker, updated_at = clock_timestamp()
  where c.id = p_case and c.state = 'submitted'
    and exists (select 1 from public.staff_access s where s.user_id = p_action_taker and s.role = 'action-taker'
      and exists (select 1 from tilla_auth.membership_requests m where m.user_id = s.user_id and m.reviewed_at is not null and m.reviewed_by is not null));
  return found;
end
$$;
create function public.delete_tilla_case_draft(p_case uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.tilla_can_access('user')) then return false; end if;
  delete from public.survivor_cases c where c.id = p_case and c.reporter_id = (select auth.uid()) and c.state = 'draft';
  return found;
end
$$;
create function public.list_tilla_unassigned_cases()
returns table(id uuid, case_reference text, authorized_services text[], submitted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.case_reference, c.authorized_services, c.submitted_at
  from public.survivor_cases c
  where (select public.tilla_can_access('administrator')) and c.state = 'submitted' and c.assigned_to is null
  order by c.submitted_at asc limit 100
$$;
create function public.list_tilla_approved_action_takers()
returns table(user_id uuid, organization text)
language sql stable security definer set search_path = '' as $$
  select s.user_id, m.organization from public.staff_access s
  join tilla_auth.membership_requests m on m.user_id = s.user_id
  where (select public.tilla_can_access('administrator')) and s.role = 'action-taker'
    and m.reviewed_at is not null and m.reviewed_by is not null order by m.organization limit 100
$$;
create function public.submit_tilla_case(p_case uuid)
returns table(case_reference text) language plpgsql security definer set search_path = ''
as $$
begin
  if not (select public.tilla_can_access('user')) then return; end if;
  return query update public.survivor_cases c set state = 'submitted', submitted_at = clock_timestamp(), updated_at = clock_timestamp()
    where c.id = p_case and c.reporter_id = (select auth.uid()) and c.state = 'draft'
      and c.violence_type is not null and cardinality(c.authorized_services) > 0
      and c.recipient_consent and c.submission_consent
    returning c.case_reference;
end
$$;
revoke all on function public.assign_tilla_case(uuid, uuid) from public, anon, authenticated;
grant execute on function public.assign_tilla_case(uuid, uuid) to authenticated;
revoke all on function public.delete_tilla_case_draft(uuid) from public, anon, authenticated;
grant execute on function public.delete_tilla_case_draft(uuid) to authenticated;
revoke all on function public.list_tilla_unassigned_cases(), public.list_tilla_approved_action_takers() from public, anon, authenticated;
grant execute on function public.list_tilla_unassigned_cases(), public.list_tilla_approved_action_takers() to authenticated;
revoke all on function public.submit_tilla_case(uuid) from public, anon, authenticated;
grant execute on function public.submit_tilla_case(uuid) to authenticated;

commit;
