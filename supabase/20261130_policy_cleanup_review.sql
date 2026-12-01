-- ============================================================================
-- RR ASSOCIATES — policy cleanup (REVIEW ONLY)
--
-- Purpose:
--   Identify and remove legacy/conflicting RLS policies on the tables and
--   storage buckets used by the new security model.
--
-- DO NOT RUN until:
--   1. You have reviewed the policy inventory produced by Section 1.
--   2. You have confirmed every policy that will be dropped is legacy.
--   3. The P0 security SQL and both upgrade migrations have been reviewed.
--
-- This script does NOT drop tables, buckets, columns, or user data.
-- It only drops RLS policies whose names are not in the approved list.
-- ============================================================================

begin;

-- ============================================================================
-- Section 1: Inventory current policies (run this first and review the output)
-- ============================================================================
select
  schemaname,
  tablename,
  policyname,
  cmd,
  roles,
  qual,
  with_check
from pg_policies
where
  (
    schemaname = 'public'
    and tablename in (
      'profiles',
      'projects',
      'project_images',
      'analytics_events',
      'enquiries',
      'feedback',
      'activity_log',
      'project_milestones',
      'project_documents',
      'notifications',
      'site_settings'
    )
  )
  or (
    schemaname = 'storage'
    and tablename = 'objects'
    and (
      coalesce(qual, '') ilike '%project-images%'
      or coalesce(qual, '') ilike '%project-documents%'
      or coalesce(with_check, '') ilike '%project-images%'
      or coalesce(with_check, '') ilike '%project-documents%'
    )
  )
order by schemaname, tablename, policyname;

-- ============================================================================
-- Section 2: Approved policy names
-- ============================================================================
-- Public-table approved policies:
--   profiles:
--     profiles_select_own_or_owner
--     profiles_owner_update
--   projects:
--     projects_public_read
--     projects_staff_insert
--     projects_staff_update
--     projects_staff_delete
--   project_images:
--     project_images_public_read
--     project_images_staff_insert
--     project_images_staff_update
--     project_images_staff_delete
--   analytics_events:
--     (none - direct access is intentionally revoked)
--   enquiries:
--     enquiries_admin_select
--     enquiries_owner_select
--     enquiries_admin_update
--   feedback:
--     feedback_admin_select
--     feedback_owner_select
--     feedback_admin_update
--   activity_log:
--     activity_log_admin_select
--   project_milestones:
--     project_milestones_staff_select
--     project_milestones_staff_insert
--     project_milestones_staff_update
--     project_milestones_staff_delete
--   project_documents:
--     project_documents_staff_select
--     project_documents_staff_insert
--     project_documents_staff_update
--     project_documents_staff_delete
--   notifications:
--     notifications_select_own
--     notifications_update_own
--   site_settings:
--     site_settings_public_read
--     site_settings_admin_update
--
-- Storage approved policies:
--   project_images_storage_public_read
--   project_images_storage_staff_insert
--   project_images_storage_staff_update
--   project_images_storage_staff_delete
--   project_documents_storage_staff_select
--   project_documents_storage_staff_insert
--   project_documents_storage_staff_update
--   project_documents_storage_staff_delete

-- ============================================================================
-- Section 3: Drop only non-approved legacy policies
-- ============================================================================
-- Review Section 1 first. If a policy listed there should be kept, add its
-- name to the approved arrays below before running this section.

do $$
declare
  r record;
  approved_public text[] := array[
    'profiles_select_own_or_owner',
    'profiles_owner_update',
    'projects_public_read',
    'projects_staff_insert',
    'projects_staff_update',
    'projects_staff_delete',
    'project_images_public_read',
    'project_images_staff_insert',
    'project_images_staff_update',
    'project_images_staff_delete',
    'enquiries_admin_select',
    'enquiries_owner_select',
    'enquiries_admin_update',
    'feedback_admin_select',
    'feedback_owner_select',
    'feedback_admin_update',
    'activity_log_admin_select',
    'project_milestones_staff_select',
    'project_milestones_staff_insert',
    'project_milestones_staff_update',
    'project_milestones_staff_delete',
    'project_documents_staff_select',
    'project_documents_staff_insert',
    'project_documents_staff_update',
    'project_documents_staff_delete',
    'notifications_select_own',
    'notifications_update_own',
    'site_settings_public_read',
    'site_settings_admin_update'
  ];
  approved_storage text[] := array[
    'project_images_storage_public_read',
    'project_images_storage_staff_insert',
    'project_images_storage_staff_update',
    'project_images_storage_staff_delete',
    'project_documents_storage_staff_select',
    'project_documents_storage_staff_insert',
    'project_documents_storage_staff_update',
    'project_documents_storage_staff_delete'
  ];
begin
  -- Drop legacy policies on public tables.
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles',
        'projects',
        'project_images',
        'analytics_events',
        'enquiries',
        'feedback',
        'activity_log',
        'project_milestones',
        'project_documents',
        'notifications',
        'site_settings'
      )
      and policyname <> all (approved_public)
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      r.policyname,
      r.schemaname,
      r.tablename
    );
    raise notice 'Dropped legacy policy: %.% (%)',
      r.schemaname, r.tablename, r.policyname;
  end loop;

  -- Drop legacy policies on storage.objects for the two RR buckets only.
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%project-images%'
        or coalesce(qual, '') ilike '%project-documents%'
        or coalesce(with_check, '') ilike '%project-images%'
        or coalesce(with_check, '') ilike '%project-documents%'
      )
      and policyname <> all (approved_storage)
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      r.policyname,
      r.schemaname,
      r.tablename
    );
    raise notice 'Dropped legacy storage policy: %', r.policyname;
  end loop;
end
$$;

commit;

-- ============================================================================
-- REVIEW NOTES
-- ----------------------------------------------------------------------------
-- * This script is review-only. Do not run it until the Section 1 inventory
--   has been checked.
-- * It preserves all approved policies listed in Section 2.
-- * It preserves public SELECT access through:
--     projects_public_read
--     project_images_public_read
--     project_images_storage_public_read
--     site_settings_public_read
-- * It preserves Admin and Owner access through the approved staff/owner/admin
--   policies.
-- * It does not drop tables, buckets, columns, or user data.
-- * If a policy should be retained, add its name to the approved arrays before
--   running Section 3.
-- ============================================================================