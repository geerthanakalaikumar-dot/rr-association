-- ============================================================================
-- RR ASSOCIATES — dashboard upgrade
-- Analytics, enquiries, feedback, activity, and Owner/Admin ownership rules.
--
-- REVIEW ONLY. Do not run this file until:
--   1. The P0 security SQL has been reviewed/applied, and
--   2. The preflight checks in the P0 review have been completed.
--
-- This migration is additive: it adds tables/columns/functions/policies and
-- replaces the existing project/image/storage policies with ownership-aware
-- versions. It does not delete business data.
--
-- Privacy model:
--   * analytics_events stores no IP address, user agent, referrer, email or
--     phone number.
--   * Anonymous analytics rows use a random per-browser-session UUID only.
--   * A registered profile is attached only when analytics_consent = true.
--   * Raw analytics rows are not selectable by anon or authenticated clients.
--   * Aggregate dashboard data is exposed through role-checked RPCs.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Profile consent
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists analytics_consent boolean not null default false;

-- ---------------------------------------------------------------------------
-- 2. Analytics events
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  project_id uuid references public.projects(id) on delete cascade,
  visitor_key uuid not null,
  user_id uuid references public.profiles(id) on delete set null,
  occurred_at timestamptz not null default now(),
  constraint analytics_events_type_check
    check (event_type in ('site_visit', 'project_view')),
  constraint analytics_events_project_check
    check (
      (event_type = 'site_visit' and project_id is null)
      or (event_type = 'project_view' and project_id is not null)
    )
);

create unique index if not exists analytics_events_session_unique
  on public.analytics_events (
    event_type,
    coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid),
    visitor_key
  );

create index if not exists analytics_events_occurred_at_idx
  on public.analytics_events (occurred_at desc);

create index if not exists analytics_events_project_idx
  on public.analytics_events (project_id, occurred_at desc)
  where event_type = 'project_view';

create index if not exists analytics_events_user_idx
  on public.analytics_events (user_id, occurred_at desc)
  where user_id is not null;

alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from anon, authenticated;

-- No direct policies: only security-definer functions may write or read rows.

-- ---------------------------------------------------------------------------
-- 3. Customer enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  message text not null,
  project_id uuid references public.projects(id) on delete set null,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enquiries_name_check
    check (char_length(btrim(name)) between 2 and 120),
  constraint enquiries_email_check
    check (
      char_length(email) <= 254
      and position('@' in email) > 1
      and position('.' in split_part(email, '@', 2)) > 1
    ),
  constraint enquiries_phone_check
    check (phone is null or char_length(btrim(phone)) between 6 and 30),
  constraint enquiries_message_check
    check (char_length(btrim(message)) between 10 and 4000),
  constraint enquiries_status_check
    check (status in ('new', 'read', 'responded', 'closed'))
);

create index if not exists enquiries_created_at_idx
  on public.enquiries (created_at desc);

create index if not exists enquiries_status_idx
  on public.enquiries (status, created_at desc);

alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;
grant select, update on public.enquiries to authenticated;

drop policy if exists "enquiries_admin_select" on public.enquiries;
create policy "enquiries_admin_select"
on public.enquiries
for select
to authenticated
using (public.dashboard_role() = 'admin');

drop policy if exists "enquiries_admin_update" on public.enquiries;
create policy "enquiries_admin_update"
on public.enquiries
for update
to authenticated
using (public.dashboard_role() = 'admin')
with check (public.dashboard_role() = 'admin');

-- ---------------------------------------------------------------------------
-- 4. Customer feedback
-- ---------------------------------------------------------------------------
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text,
  rating smallint not null,
  message text not null,
  project_id uuid references public.projects(id) on delete set null,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_name_check
    check (name is null or char_length(btrim(name)) between 2 and 120),
  constraint feedback_email_check
    check (
      email is null
      or (
        char_length(email) <= 254
        and position('@' in email) > 1
        and position('.' in split_part(email, '@', 2)) > 1
      )
    ),
  constraint feedback_rating_check
    check (rating between 1 and 5),
  constraint feedback_message_check
    check (char_length(btrim(message)) between 5 and 4000),
  constraint feedback_status_check
    check (status in ('new', 'read', 'responded', 'closed'))
);

create index if not exists feedback_created_at_idx
  on public.feedback (created_at desc);

create index if not exists feedback_status_idx
  on public.feedback (status, created_at desc);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select, update on public.feedback to authenticated;

drop policy if exists "feedback_admin_select" on public.feedback;
create policy "feedback_admin_select"
on public.feedback
for select
to authenticated
using (public.dashboard_role() = 'admin');

drop policy if exists "feedback_admin_update" on public.feedback;
create policy "feedback_admin_update"
on public.feedback
for update
to authenticated
using (public.dashboard_role() = 'admin')
with check (public.dashboard_role() = 'admin');

-- ---------------------------------------------------------------------------
-- 5. Activity log
-- ---------------------------------------------------------------------------
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_log_created_at_idx
  on public.activity_log (created_at desc);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

drop policy if exists "activity_log_admin_select" on public.activity_log;
create policy "activity_log_admin_select"
on public.activity_log
for select
to authenticated
using (public.dashboard_role() = 'admin');

-- ---------------------------------------------------------------------------
-- 6. Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists enquiries_touch_updated_at on public.enquiries;
create trigger enquiries_touch_updated_at
before update on public.enquiries
for each row
execute function public.touch_updated_at();

drop trigger if exists feedback_touch_updated_at on public.feedback;
create trigger feedback_touch_updated_at
before update on public.feedback
for each row
execute function public.touch_updated_at();

-- Keep created_by immutable so ownership cannot be reassigned through the API.
create or replace function public.projects_protect_created_by()
returns trigger
language plpgsql
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'Project ownership cannot be changed.';
  end if;
  return new;
end;
$$;

drop trigger if exists projects_protect_created_by on public.projects;
create trigger projects_protect_created_by
before update on public.projects
for each row
execute function public.projects_protect_created_by();

-- ---------------------------------------------------------------------------
-- 7. Activity logging
-- ---------------------------------------------------------------------------
create or replace function public.log_activity(
  p_actor_id uuid,
  p_actor_role text,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_summary text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity_log (
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  )
  values (
    p_actor_id,
    p_actor_role,
    p_action,
    p_entity_type,
    p_entity_id,
    p_summary,
    coalesce(p_metadata, '{}'::jsonb)
  );
$$;

revoke all on function public.log_activity(uuid, text, text, text, uuid, text, jsonb) from public;

create or replace function public.projects_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_role text := public.dashboard_role();
  v_action text;
  v_summary text;
begin
  if tg_op = 'INSERT' then
    v_action := case when new.is_published then 'project_published' else 'project_created' end;
    v_summary := case when new.is_published then 'Published project: ' else 'Created project: ' end || new.title;
    perform public.log_activity(
      v_actor, v_role, v_action, 'project', new.id, v_summary,
      jsonb_build_object('is_published', new.is_published)
    );
    return new;
  elsif tg_op = 'UPDATE' then
    if old.is_published is distinct from new.is_published then
      v_action := case when new.is_published then 'project_published' else 'project_unpublished' end;
      v_summary := case when new.is_published then 'Published project: ' else 'Unpublished project: ' end || new.title;
    else
      v_action := 'project_updated';
      v_summary := 'Updated project: ' || new.title;
    end if;
    perform public.log_activity(
      v_actor, v_role, v_action, 'project', new.id, v_summary,
      jsonb_build_object('is_published', new.is_published)
    );
    return new;
  else
    perform public.log_activity(
      v_actor, v_role, 'project_deleted', 'project', old.id,
      'Deleted project: ' || old.title, '{}'::jsonb
    );
    return old;
  end if;
end;
$$;

drop trigger if exists projects_activity on public.projects;
create trigger projects_activity
after insert or update or delete on public.projects
for each row
execute function public.projects_activity_trigger();

create or replace function public.enquiries_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(
      null, null, 'enquiry_received', 'enquiry', new.id,
      'New customer enquiry received', '{}'::jsonb
    );
    return new;
  else
    if old.status is distinct from new.status then
      perform public.log_activity(
        auth.uid(), public.dashboard_role(), 'enquiry_status_changed', 'enquiry', new.id,
        'Enquiry status changed to ' || new.status,
        jsonb_build_object('from', old.status, 'to', new.status)
      );
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists enquiries_activity on public.enquiries;
create trigger enquiries_activity
after insert or update on public.enquiries
for each row
execute function public.enquiries_activity_trigger();

create or replace function public.feedback_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(
      null, null, 'feedback_received', 'feedback', new.id,
      'New customer feedback received', '{}'::jsonb
    );
    return new;
  else
    if old.status is distinct from new.status then
      perform public.log_activity(
        auth.uid(), public.dashboard_role(), 'feedback_status_changed', 'feedback', new.id,
        'Feedback status changed to ' || new.status,
        jsonb_build_object('from', old.status, 'to', new.status)
      );
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists feedback_activity on public.feedback;
create trigger feedback_activity
after insert or update on public.feedback
for each row
execute function public.feedback_activity_trigger();

create or replace function public.profiles_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role then
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'role_changed', 'profile', new.id,
      'Role changed for ' || coalesce(new.full_name, 'account'),
      jsonb_build_object('from', old.role, 'to', new.role)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_activity on public.profiles;
create trigger profiles_activity
after update of role on public.profiles
for each row
execute function public.profiles_activity_trigger();

-- ---------------------------------------------------------------------------
-- 8. Ownership-aware project/image policies
-- ---------------------------------------------------------------------------
drop policy if exists "projects_public_read" on public.projects;
create policy "projects_public_read"
on public.projects
for select
to anon, authenticated
using (
  is_published = true
  or public.dashboard_role() = 'admin'
  or (public.dashboard_role() = 'owner' and created_by = auth.uid())
);

drop policy if exists "projects_staff_insert" on public.projects;
create policy "projects_staff_insert"
on public.projects
for insert
to authenticated
with check (
  public.dashboard_role() in ('owner', 'admin')
  and created_by = auth.uid()
);

drop policy if exists "projects_staff_update" on public.projects;
create policy "projects_staff_update"
on public.projects
for update
to authenticated
using (
  public.dashboard_role() = 'admin'
  or (public.dashboard_role() = 'owner' and created_by = auth.uid())
)
with check (
  public.dashboard_role() = 'admin'
  or (public.dashboard_role() = 'owner' and created_by = auth.uid())
);

drop policy if exists "projects_staff_delete" on public.projects;
create policy "projects_staff_delete"
on public.projects
for delete
to authenticated
using (
  public.dashboard_role() = 'admin'
  or (public.dashboard_role() = 'owner' and created_by = auth.uid())
);

drop policy if exists "project_images_public_read" on public.project_images;
create policy "project_images_public_read"
on public.project_images
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.projects p
    where p.id = project_images.project_id
      and (
        p.is_published = true
        or public.dashboard_role() = 'admin'
        or (public.dashboard_role() = 'owner' and p.created_by = auth.uid())
      )
  )
);

drop policy if exists "project_images_staff_insert" on public.project_images;
create policy "project_images_staff_insert"
on public.project_images
for insert
to authenticated
with check (
  public.dashboard_role() = 'admin'
  or (
    public.dashboard_role() = 'owner'
    and exists (
      select 1
      from public.projects p
      where p.id = project_images.project_id
        and p.created_by = auth.uid()
    )
  )
);

drop policy if exists "project_images_staff_update" on public.project_images;
create policy "project_images_staff_update"
on public.project_images
for update
to authenticated
using (
  public.dashboard_role() = 'admin'
  or (
    public.dashboard_role() = 'owner'
    and exists (
      select 1
      from public.projects p
      where p.id = project_images.project_id
        and p.created_by = auth.uid()
    )
  )
)
with check (
  public.dashboard_role() = 'admin'
  or (
    public.dashboard_role() = 'owner'
    and exists (
      select 1
      from public.projects p
      where p.id = project_images.project_id
        and p.created_by = auth.uid()
    )
  )
);

drop policy if exists "project_images_staff_delete" on public.project_images;
create policy "project_images_staff_delete"
on public.project_images
for delete
to authenticated
using (
  public.dashboard_role() = 'admin'
  or (
    public.dashboard_role() = 'owner'
    and exists (
      select 1
      from public.projects p
      where p.id = project_images.project_id
        and p.created_by = auth.uid()
    )
  )
);

-- ---------------------------------------------------------------------------
-- 9. Storage ownership policies
--    The bucket remains public for now; draft-image privacy is a separate P1.
-- ---------------------------------------------------------------------------
drop policy if exists "project_images_storage_public_read" on storage.objects;
create policy "project_images_storage_public_read"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'project-images');

drop policy if exists "project_images_storage_staff_insert" on storage.objects;
create policy "project_images_storage_staff_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'project-images'
  and (
    public.dashboard_role() = 'admin'
    or (
      public.dashboard_role() = 'owner'
      and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[1]
          and p.created_by = auth.uid()
      )
    )
  )
);

drop policy if exists "project_images_storage_staff_update" on storage.objects;
create policy "project_images_storage_staff_update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'project-images'
  and (
    public.dashboard_role() = 'admin'
    or (
      public.dashboard_role() = 'owner'
      and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[1]
          and p.created_by = auth.uid()
      )
    )
  )
)
with check (
  bucket_id = 'project-images'
  and (
    public.dashboard_role() = 'admin'
    or (
      public.dashboard_role() = 'owner'
      and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[1]
          and p.created_by = auth.uid()
      )
    )
  )
);

drop policy if exists "project_images_storage_staff_delete" on storage.objects;
create policy "project_images_storage_staff_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'project-images'
  and (
    public.dashboard_role() = 'admin'
    or (
      public.dashboard_role() = 'owner'
      and exists (
        select 1
        from public.projects p
        where p.id::text = (storage.foldername(name))[1]
          and p.created_by = auth.uid()
      )
    )
  )
);

-- ---------------------------------------------------------------------------
-- 10. Public analytics write functions
-- ---------------------------------------------------------------------------
create or replace function public.record_site_visit(p_visitor_key uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_consent boolean := false;
begin
  if p_visitor_key is null then
    return;
  end if;

  if v_user_id is not null then
    select coalesce(p.analytics_consent, false)
      into v_consent
      from public.profiles p
      where p.id = v_user_id;
  end if;

  insert into public.analytics_events (event_type, project_id, visitor_key, user_id)
  values ('site_visit', null, p_visitor_key, case when v_consent then v_user_id else null end)
  on conflict do nothing;
end;
$$;

revoke all on function public.record_site_visit(uuid) from public;
grant execute on function public.record_site_visit(uuid) to anon, authenticated;

create or replace function public.record_project_view(p_project_id uuid, p_visitor_key uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_consent boolean := false;
begin
  if p_project_id is null or p_visitor_key is null then
    return;
  end if;

  if not exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.is_published = true
  ) then
    return;
  end if;

  if v_user_id is not null then
    select coalesce(p.analytics_consent, false)
      into v_consent
      from public.profiles p
      where p.id = v_user_id;
  end if;

  insert into public.analytics_events (event_type, project_id, visitor_key, user_id)
  values ('project_view', p_project_id, p_visitor_key, case when v_consent then v_user_id else null end)
  on conflict do nothing;
end;
$$;

revoke all on function public.record_project_view(uuid, uuid) from public;
grant execute on function public.record_project_view(uuid, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 11. Public enquiry/feedback write functions
-- ---------------------------------------------------------------------------
create or replace function public.submit_enquiry(
  p_name text,
  p_email text,
  p_phone text,
  p_message text,
  p_project_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_project_id uuid := p_project_id;
begin
  if v_project_id is not null and not exists (
    select 1 from public.projects p
    where p.id = v_project_id and p.is_published = true
  ) then
    v_project_id := null;
  end if;

  insert into public.enquiries (name, email, phone, message, project_id)
  values (
    btrim(p_name),
    lower(btrim(p_email)),
    nullif(btrim(coalesce(p_phone, '')), ''),
    btrim(p_message),
    v_project_id
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_enquiry(text, text, text, text, uuid) from public;
grant execute on function public.submit_enquiry(text, text, text, text, uuid) to anon, authenticated;

create or replace function public.submit_feedback(
  p_name text,
  p_email text,
  p_rating smallint,
  p_message text,
  p_project_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_project_id uuid := p_project_id;
begin
  if v_project_id is not null and not exists (
    select 1 from public.projects p
    where p.id = v_project_id and p.is_published = true
  ) then
    v_project_id := null;
  end if;

  insert into public.feedback (name, email, rating, message, project_id)
  values (
    nullif(btrim(coalesce(p_name, '')), ''),
    nullif(lower(btrim(coalesce(p_email, ''))), ''),
    p_rating,
    btrim(p_message),
    v_project_id
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_feedback(text, text, smallint, text, uuid) from public;
grant execute on function public.submit_feedback(text, text, smallint, text, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 12. Signed-in consent control
-- ---------------------------------------------------------------------------
create or replace function public.set_analytics_consent(p_consent boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;

  update public.profiles
  set analytics_consent = coalesce(p_consent, false)
  where id = auth.uid();
end;
$$;

revoke all on function public.set_analytics_consent(boolean) from public;
grant execute on function public.set_analytics_consent(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 13. Admin dashboard RPCs
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'total_projects', (select count(*) from public.projects),
    'owner_uploaded_projects', (
      select count(*)
      from public.projects p
      join public.profiles pr on pr.id = p.created_by
      where lower(pr.role::text) = 'owner'
    ),
    'total_images', (select count(*) from public.project_images),
    'total_visits', (
      select count(*) from public.analytics_events where event_type = 'site_visit'
    ),
    'unique_visitors', (
      select count(distinct visitor_key)
      from public.analytics_events
      where event_type = 'site_visit'
    ),
    'total_project_views', (
      select count(*) from public.analytics_events where event_type = 'project_view'
    ),
    'registered_users', (select count(*) from public.profiles),
    'new_enquiries', (
      select count(*) from public.enquiries where status = 'new'
    ),
    'total_feedback', (select count(*) from public.feedback),
    'consented_visitors', (
      select count(*) from public.profiles where analytics_consent = true
    )
  );
end;
$$;

revoke all on function public.admin_dashboard_metrics() from public;
grant execute on function public.admin_dashboard_metrics() to authenticated;

create or replace function public.admin_visitor_series(p_days integer default 30)
returns table (day date, visits bigint, unique_visitors bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 365));
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select
    gs::date as day,
    count(e.id)::bigint as visits,
    count(distinct e.visitor_key)::bigint as unique_visitors
  from generate_series(
    current_date - (v_days - 1),
    current_date,
    interval '1 day'
  ) as gs
  left join public.analytics_events e
    on e.event_type = 'site_visit'
   and e.occurred_at::date = gs::date
  group by gs
  order by gs;
end;
$$;

revoke all on function public.admin_visitor_series(integer) from public;
grant execute on function public.admin_visitor_series(integer) to authenticated;

create or replace function public.admin_most_viewed_projects(p_limit integer default 5)
returns table (project_id uuid, title text, views bigint, unique_views bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 5), 50));
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.title,
    count(e.id)::bigint as views,
    count(distinct e.visitor_key)::bigint as unique_views
  from public.analytics_events e
  join public.projects p on p.id = e.project_id
  where e.event_type = 'project_view'
  group by p.id, p.title
  order by views desc, p.title asc
  limit v_limit;
end;
$$;

revoke all on function public.admin_most_viewed_projects(integer) from public;
grant execute on function public.admin_most_viewed_projects(integer) to authenticated;

create or replace function public.admin_owner_project_counts()
returns table (owner_id uuid, owner_name text, project_count bigint, image_count bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select
    pr.id,
    pr.full_name,
    count(distinct p.id)::bigint as project_count,
    count(distinct pi.id)::bigint as image_count
  from public.profiles pr
  left join public.projects p on p.created_by = pr.id
  left join public.project_images pi on pi.project_id = p.id
  where lower(pr.role::text) = 'owner'
  group by pr.id, pr.full_name
  order by project_count desc, pr.full_name asc;
end;
$$;

revoke all on function public.admin_owner_project_counts() from public;
grant execute on function public.admin_owner_project_counts() to authenticated;

create or replace function public.admin_recent_activity(p_limit integer default 10)
returns table (
  id bigint,
  actor_name text,
  actor_role text,
  action text,
  entity_type text,
  entity_id uuid,
  summary text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 50));
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select
    a.id,
    pr.full_name as actor_name,
    a.actor_role,
    a.action,
    a.entity_type,
    a.entity_id,
    a.summary,
    a.created_at
  from public.activity_log a
  left join public.profiles pr on pr.id = a.actor_id
  order by a.created_at desc
  limit v_limit;
end;
$$;

revoke all on function public.admin_recent_activity(integer) from public;
grant execute on function public.admin_recent_activity(integer) to authenticated;

create or replace function public.admin_consented_visitors(p_limit integer default 10)
returns table (full_name text, last_seen timestamptz, visits bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 50));
begin
  if public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select
    coalesce(pr.full_name, 'Registered visitor') as full_name,
    max(e.occurred_at) as last_seen,
    count(*)::bigint as visits
  from public.analytics_events e
  join public.profiles pr on pr.id = e.user_id
  where pr.analytics_consent = true
    and e.event_type = 'site_visit'
  group by pr.id, pr.full_name
  order by last_seen desc
  limit v_limit;
end;
$$;

revoke all on function public.admin_consented_visitors(integer) from public;
grant execute on function public.admin_consented_visitors(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. Owner dashboard RPCs
-- ---------------------------------------------------------------------------
create or replace function public.owner_dashboard_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
begin
  if public.dashboard_role() is distinct from 'owner' then
    raise exception 'Owner access required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'own_projects', (
      select count(*) from public.projects where created_by = v_owner
    ),
    'own_published', (
      select count(*) from public.projects where created_by = v_owner and is_published = true
    ),
    'own_drafts', (
      select count(*) from public.projects where created_by = v_owner and is_published = false
    ),
    'own_images', (
      select count(*)
      from public.project_images pi
      join public.projects p on p.id = pi.project_id
      where p.created_by = v_owner
    ),
    'own_project_views', (
      select count(*)
      from public.analytics_events e
      join public.projects p on p.id = e.project_id
      where e.event_type = 'project_view'
        and p.created_by = v_owner
    ),
    'own_unique_views', (
      select count(distinct e.visitor_key)
      from public.analytics_events e
      join public.projects p on p.id = e.project_id
      where e.event_type = 'project_view'
        and p.created_by = v_owner
    )
  );
end;
$$;

revoke all on function public.owner_dashboard_metrics() from public;
grant execute on function public.owner_dashboard_metrics() to authenticated;

create or replace function public.owner_most_viewed_projects(p_limit integer default 5)
returns table (project_id uuid, title text, views bigint, unique_views bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 5), 50));
  v_owner uuid := auth.uid();
begin
  if public.dashboard_role() is distinct from 'owner' then
    raise exception 'Owner access required.' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.title,
    count(e.id)::bigint as views,
    count(distinct e.visitor_key)::bigint as unique_views
  from public.analytics_events e
  join public.projects p on p.id = e.project_id
  where e.event_type = 'project_view'
    and p.created_by = v_owner
  group by p.id, p.title
  order by views desc, p.title asc
  limit v_limit;
end;
$$;

revoke all on function public.owner_most_viewed_projects(integer) from public;
grant execute on function public.owner_most_viewed_projects(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 15. Analytics retention helper (manual or scheduled)
-- ---------------------------------------------------------------------------
create or replace function public.purge_analytics_events(p_days integer default 180)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 180), 3650));
  v_count bigint;
begin
  if auth.uid() is not null and public.dashboard_role() is distinct from 'admin' then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  with deleted as (
    delete from public.analytics_events
    where occurred_at < now() - make_interval(days => v_days)
    returning 1
  )
  select count(*) into v_count from deleted;

  return v_count;
end;
$$;

revoke all on function public.purge_analytics_events(integer) from public;
grant execute on function public.purge_analytics_events(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 16. Grants needed by the existing browser client
-- ---------------------------------------------------------------------------
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;

grant select on public.project_images to anon, authenticated;
grant insert, update, delete on public.project_images to authenticated;

grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (role) on public.profiles to authenticated;

grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

grant execute on function public.dashboard_role() to anon, authenticated;

commit;

-- ============================================================================
-- REVIEW NOTES
-- ----------------------------------------------------------------------------
-- * Apply only after the P0 security SQL has been reviewed.
-- * The public project-images bucket remains public in this phase. Private
--   draft-image URLs are still a known P1 issue.
-- * Raw analytics rows are intentionally not granted to anon/authenticated.
-- * To purge analytics older than 180 days, an Admin can call:
--       select public.purge_analytics_events(180);
-- * If you use pg_cron, schedule that call separately after review.
-- ============================================================================
