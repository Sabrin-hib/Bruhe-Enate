begin;

create table public.staff_access (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('administrator', 'action-taker')),
  primary key (user_id, role)
);

alter table public.staff_access enable row level security;
revoke all on public.staff_access from public, anon, authenticated;
grant select on public.staff_access to authenticated;
grant select, insert, delete on public.staff_access to service_role;

create policy "Staff can read their own roles" on public.staff_access for select to authenticated
  using (user_id = (select auth.uid()));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  description text not null check (char_length(btrim(description)) between 1 and 4000),
  status text not null default 'submitted' check (status in ('submitted', 'in-review', 'closed')),
  created_at timestamptz not null default now()
);

create index reports_by_reporter on public.reports (reporter_id, created_at desc);
create index reports_by_assignee on public.reports (assigned_to, created_at desc) where assigned_to is not null;

alter table public.reports enable row level security;
revoke all on public.reports from public, anon, authenticated;
grant select on public.reports to authenticated;
grant insert (reporter_id, description) on public.reports to authenticated;
grant select, update (assigned_to, status) on public.reports to service_role;

create policy "Survivors can submit their own reports" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and assigned_to is null and status = 'submitted');

create policy "Survivors can read their own reports" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));

create policy "Action takers can read assigned reports" on public.reports for select to authenticated
  using (
    assigned_to = (select auth.uid()) and exists (
      select 1 from public.staff_access
      where user_id = (select auth.uid()) and role = 'action-taker'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit)
values ('confidential-evidence', 'confidential-evidence', false, 5242880);

create policy "Owners can read their private evidence" on storage.objects for select to authenticated
  using (
    bucket_id = 'confidential-evidence' and owner_id = (select auth.uid())::text
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
