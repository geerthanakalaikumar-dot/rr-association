-- ============================================================================
-- RR ASSOCIATES — Owner / Admin dashboard security setup
-- Corrected ownership-aware version for review only.
-- Run only after reviewing this file and the migration order.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Role helper
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(p.role::text)
  from public.profiles p
  where p.id = auth.uid()
$$;

revoke all on function public.dashboard_role() from public;
grant execute on function public.dashboard_role() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Profiles
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own_or_owner" on public.profiles;
create policy "profiles_select_own_or_owner"
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.dashboard_role() = 'owner');

drop policy if exists "profiles_owner_update" on public.profiles;
create policy "profiles_owner_update"
on public.profiles
for update
to authenticated
using (public.dashboard_role() = 'owner')
with check (public.dashboard_role() = 'owner');

-- ---------------------------------------------------------------------------
-- 3. Projects
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.projects alter column is_published set default false;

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

-- Keep updated_at current on every edit.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
before update on public.projects
for each row
execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Project images
-- ---------------------------------------------------------------------------
alter table public.project_images enable row level security;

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
-- 5. Storage — public bucket for project photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('project-images', 'project-images', true)
on conflict (id) do update set public = true;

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

commit;

-- ---------------------------------------------------------------------------
-- First-time setup (run separately, after creating users in Authentication):
--
--   update public.profiles set role = 'owner' where id = '<owner-auth-uuid>';
--   update public.profiles set role = 'admin' where id = '<admin-auth-uuid>';
--
--   If a profile row does not exist yet for an account, create it:
--   insert into public.profiles (id, full_name, role)
--   values ('<auth-uuid>', 'Owner Name', 'owner')
--   on conflict (id) do update set role = excluded.role;
-- ---------------------------------------------------------------------------
```