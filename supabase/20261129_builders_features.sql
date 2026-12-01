-- ============================================================================
-- RR ASSOCIATES — Builders features
-- Timeline, documents, notifications, calendar support, reports and website
-- settings.
--
-- REVIEW ONLY. Do not run until:
--   1. The P0 security SQL has been reviewed/applied.
--   2. supabase/20261128_dashboard_upgrade.sql has been reviewed/applied.
--
-- This migration is additive. It does not delete business data.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Shared project permission helper
-- ---------------------------------------------------------------------------
create or replace function public.can_manage_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        public.dashboard_role() = 'admin'
        or (public.dashboard_role() = 'owner' and p.created_by = auth.uid())
      )
  );
$$;

revoke all on function public.can_manage_project(uuid) from public;
grant execute on function public.can_manage_project(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Project milestones / timeline
-- ---------------------------------------------------------------------------
create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'planned',
  start_date date,
  due_date date,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_milestones_title_check
    check (char_length(btrim(title)) between 2 and 160),
  constraint project_milestones_status_check
    check (status in ('planned', 'in_progress', 'completed', 'blocked')),
  constraint project_milestones_dates_check
    check (start_date is null or due_date is null or due_date >= start_date)
);

create index if not exists project_milestones_project_idx
  on public.project_milestones (project_id, sort_order, due_date);

create index if not exists project_milestones_due_idx
  on public.project_milestones (due_date);

alter table public.project_milestones enable row level security;
revoke all on public.project_milestones from anon, authenticated;
grant select, insert, update, delete on public.project_milestones to authenticated;

drop policy if exists "project_milestones_staff_select" on public.project_milestones;
create policy "project_milestones_staff_select"
on public.project_milestones
for select
to authenticated
using (public.can_manage_project(project_id));

drop policy if exists "project_milestones_staff_insert" on public.project_milestones;
create policy "project_milestones_staff_insert"
on public.project_milestones
for insert
to authenticated
with check (
  public.can_manage_project(project_id)
  and created_by = auth.uid()
);

drop policy if exists "project_milestones_staff_update" on public.project_milestones;
create policy "project_milestones_staff_update"
on public.project_milestones
for update
to authenticated
using (public.can_manage_project(project_id))
with check (public.can_manage_project(project_id));

drop policy if exists "project_milestones_staff_delete" on public.project_milestones;
create policy "project_milestones_staff_delete"
on public.project_milestones
for delete
to authenticated
using (public.can_manage_project(project_id));

create or replace function public.project_milestones_status_trigger()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'completed' and new.completed_at is null then
    new.completed_at = now();
  elsif new.status <> 'completed' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists project_milestones_status on public.project_milestones;
create trigger project_milestones_status
before insert or update on public.project_milestones
for each row
execute function public.project_milestones_status_trigger();

drop trigger if exists project_milestones_touch_updated_at on public.project_milestones;
create trigger project_milestones_touch_updated_at
before update on public.project_milestones
for each row
execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Project documents
-- ---------------------------------------------------------------------------
create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint project_documents_name_check
    check (char_length(btrim(name)) between 1 and 200),
  constraint project_documents_size_check
    check (size_bytes is null or size_bytes >= 0)
);

create index if not exists project_documents_project_idx
  on public.project_documents (project_id, created_at desc);

alter table public.project_documents enable row level security;
revoke all on public.project_documents from anon, authenticated;
grant select, insert, update, delete on public.project_documents to authenticated;

drop policy if exists "project_documents_staff_select" on public.project_documents;
create policy "project_documents_staff_select"
on public.project_documents
for select
to authenticated
using (public.can_manage_project(project_id));

drop policy if exists "project_documents_staff_insert" on public.project_documents;
create policy "project_documents_staff_insert"
on public.project_documents
for insert
to authenticated
with check (
  public.can_manage_project(project_id)
  and uploaded_by = auth.uid()
);

drop policy if exists "project_documents_staff_update" on public.project_documents;
create policy "project_documents_staff_update"
on public.project_documents
for update
to authenticated
using (public.can_manage_project(project_id))
with check (public.can_manage_project(project_id));

drop policy if exists "project_documents_staff_delete" on public.project_documents;
create policy "project_documents_staff_delete"
on public.project_documents
for delete
to authenticated
using (public.can_manage_project(project_id));

-- Private bucket. Downloads use short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit)
values ('project-documents', 'project-documents', false, 26214400)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit;

drop policy if exists "project_documents_storage_staff_select" on storage.objects;
create policy "project_documents_storage_staff_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'project-documents'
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

drop policy if exists "project_documents_storage_staff_insert" on storage.objects;
create policy "project_documents_storage_staff_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'project-documents'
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

drop policy if exists "project_documents_storage_staff_update" on storage.objects;
create policy "project_documents_storage_staff_update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'project-documents'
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
  bucket_id = 'project-documents'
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

drop policy if exists "project_documents_storage_staff_delete" on storage.objects;
create policy "project_documents_storage_staff_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'project-documents'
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
-- 4. Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
on public.notifications
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
on public.notifications
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.notify_user(
  p_user_id uuid,
  p_title text,
  p_body text,
  p_link text,
  p_entity_type text,
  p_entity_id uuid
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, title, body, link, entity_type, entity_id)
  select p_user_id, p_title, p_body, p_link, p_entity_type, p_entity_id
  where p_user_id is not null;
$$;

revoke all on function public.notify_user(uuid, text, text, text, text, uuid) from public;

create or replace function public.notify_admins(
  p_title text,
  p_body text,
  p_link text,
  p_entity_type text,
  p_entity_id uuid
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, title, body, link, entity_type, entity_id)
  select p.id, p_title, p_body, p_link, p_entity_type, p_entity_id
  from public.profiles p
  where lower(p.role::text) = 'admin';
$$;

revoke all on function public.notify_admins(text, text, text, text, uuid) from public;

create or replace function public.notify_project_owner(
  p_project_id uuid,
  p_title text,
  p_body text,
  p_link text,
  p_entity_type text,
  p_entity_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select p.created_by into v_owner
  from public.projects p
  where p.id = p_project_id;

  if v_owner is not null and v_owner is distinct from auth.uid() then
    perform public.notify_user(v_owner, p_title, p_body, p_link, p_entity_type, p_entity_id);
  end if;
end;
$$;

revoke all on function public.notify_project_owner(uuid, text, text, text, text, uuid) from public;

create or replace function public.enquiries_notify_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.notify_admins(
    'New customer enquiry',
    'A new enquiry was submitted by ' || new.name || '.',
    'enquiries',
    'enquiry',
    new.id
  );
  return new;
end;
$$;

drop trigger if exists enquiries_notify on public.enquiries;
create trigger enquiries_notify
after insert on public.enquiries
for each row
execute function public.enquiries_notify_trigger();

create or replace function public.feedback_notify_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.notify_admins(
    'New customer feedback',
    'New ' || new.rating || '-star feedback received.',
    'feedback',
    'feedback',
    new.id
  );
  return new;
end;
$$;

drop trigger if exists feedback_notify on public.feedback;
create trigger feedback_notify
after insert on public.feedback
for each row
execute function public.feedback_notify_trigger();

create or replace function public.projects_notify_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if public.dashboard_role() = 'owner' then
      perform public.notify_admins(
        'New project added',
        new.title || ' was added by an Owner.',
        'projects',
        'project',
        new.id
      );
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    perform public.notify_user(
      old.created_by,
      'Project deleted',
      old.title || ' was deleted.',
      'projects',
      'project',
      old.id
    );
    return old;
  end if;

  if new.created_by is not null and new.created_by is distinct from auth.uid() then
    perform public.notify_user(
      new.created_by,
      case
        when old.is_published is distinct from new.is_published and new.is_published then 'Project published'
        when old.is_published is distinct from new.is_published and not new.is_published then 'Project unpublished'
        else 'Project updated'
      end,
      new.title || ' was updated by Admin.',
      'projects',
      'project',
      new.id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists projects_notify on public.projects;
create trigger projects_notify
after insert or update or delete on public.projects
for each row
execute function public.projects_notify_trigger();

create or replace function public.milestones_notify_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.notify_project_owner(
    new.project_id,
    'Project timeline updated',
    'Milestone "' || new.title || '" was ' || lower(tg_op) || '.',
    'timeline',
    'milestone',
    new.id
  );
  return new;
end;
$$;

drop trigger if exists milestones_notify on public.project_milestones;
create trigger milestones_notify
after insert or update on public.project_milestones
for each row
execute function public.milestones_notify_trigger();

create or replace function public.documents_notify_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.notify_project_owner(
    new.project_id,
    'Project document added',
    new.name || ' was added to the project documents.',
    'documents',
    'document',
    new.id
  );
  return new;
end;
$$;

drop trigger if exists documents_notify on public.project_documents;
create trigger documents_notify
after insert on public.project_documents
for each row
execute function public.documents_notify_trigger();

-- ---------------------------------------------------------------------------
-- 5. Activity logging for the new modules
-- ---------------------------------------------------------------------------
create or replace function public.milestones_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'milestone_created', 'milestone', new.id,
      'Added milestone: ' || new.title,
      jsonb_build_object('project_id', new.project_id, 'status', new.status)
    );
    return new;
  elsif tg_op = 'UPDATE' then
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'milestone_updated', 'milestone', new.id,
      'Updated milestone: ' || new.title,
      jsonb_build_object('project_id', new.project_id, 'status', new.status)
    );
    return new;
  else
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'milestone_deleted', 'milestone', old.id,
      'Deleted milestone: ' || old.title,
      jsonb_build_object('project_id', old.project_id)
    );
    return old;
  end if;
end;
$$;

drop trigger if exists milestones_activity on public.project_milestones;
create trigger milestones_activity
after insert or update or delete on public.project_milestones
for each row
execute function public.milestones_activity_trigger();

create or replace function public.documents_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'document_uploaded', 'document', new.id,
      'Uploaded document: ' || new.name,
      jsonb_build_object('project_id', new.project_id)
    );
    return new;
  else
    perform public.log_activity(
      auth.uid(), public.dashboard_role(), 'document_deleted', 'document', old.id,
      'Deleted document: ' || old.name,
      jsonb_build_object('project_id', old.project_id)
    );
    return old;
  end if;
end;
$$;

drop trigger if exists documents_activity on public.project_documents;
create trigger documents_activity
after insert or delete on public.project_documents
for each row
execute function public.documents_activity_trigger();

-- ---------------------------------------------------------------------------
-- 6. Website settings
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  id boolean primary key default true,
  company_name text not null default 'RR ASSOCIATES',
  tagline text not null default 'STRONGER STRUCTURES • BRIGHTER FUTURES',
  phone text not null default '9597009498',
  email text not null default 'rrassociates19@hotmail.com',
  location text not null default 'Tamil Nadu, Salem',
  hero_eyebrow text not null default 'BUILDING A BETTER TOMORROW',
  hero_line1 text not null default 'QUALITY',
  hero_line2 text not null default 'CONSTRUCTION',
  hero_accent text not null default 'SOLUTIONS',
  hero_subtitle text not null default 'Turning your vision into lasting structures with trust, precision and excellence.',
  about_intro text not null default 'RR ASSOCIATES is a construction and interior firm led by Rajesh Raju, with more than 9 years of experience in the construction field and 30+ completed projects including residential buildings, apartments and hospitals.',
  footer_tagline text not null default 'STRONGER STRUCTURES • BRIGHTER FUTURES',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  constraint site_settings_singleton check (id = true)
);

insert into public.site_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;

drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read"
on public.site_settings
for select
to anon, authenticated
using (true);

drop policy if exists "site_settings_admin_update" on public.site_settings;
create policy "site_settings_admin_update"
on public.site_settings
for update
to authenticated
using (public.dashboard_role() = 'admin')
with check (public.dashboard_role() = 'admin');

drop trigger if exists site_settings_touch_updated_at on public.site_settings;
create trigger site_settings_touch_updated_at
before update on public.site_settings
for each row
execute function public.touch_updated_at();

create or replace function public.site_settings_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.log_activity(
    auth.uid(), public.dashboard_role(), 'website_updated', 'site_settings', null,
    'Updated public website content',
    '{}'::jsonb
  );
  return new;
end;
$$;

drop trigger if exists site_settings_activity on public.site_settings;
create trigger site_settings_activity
after update on public.site_settings
for each row
execute function public.site_settings_activity_trigger();

commit;

-- ============================================================================
-- REVIEW NOTES
-- ----------------------------------------------------------------------------
-- * Run after P0 and 20261128_dashboard_upgrade.sql.
-- * project-documents is a private bucket. The dashboard uses signed URLs.
-- * The public project-images bucket is unchanged.
-- * Notifications are generated by triggers and are readable only by the
--   signed-in recipient.
-- * Website settings are public-readable and Admin-write-only.
-- ============================================================================
