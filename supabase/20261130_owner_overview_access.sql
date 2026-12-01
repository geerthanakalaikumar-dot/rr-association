-- ============================================================================
-- RR ASSOCIATES — Owner overview read access
--
-- Adds the minimum read-only access needed for the Owner dashboard:
--   1. Aggregate website visit statistics and the 30-day visitor trend.
--   2. Read-only access to customer feedback.
--
-- The Owner still cannot update feedback, enquiries, website settings or any
-- Admin-only data. Review this migration before applying it in Supabase.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Owner website analytics (aggregate only)
-- ---------------------------------------------------------------------------
create or replace function public.owner_website_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.dashboard_role() is distinct from 'owner' then
    raise exception 'Owner access required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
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
    )
  );
end;
$$;

revoke all on function public.owner_website_metrics() from public;
grant execute on function public.owner_website_metrics() to authenticated;

create or replace function public.owner_visitor_series(p_days integer default 30)
returns table (day date, visits bigint, unique_visitors bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 365));
begin
  if public.dashboard_role() is distinct from 'owner' then
    raise exception 'Owner access required.' using errcode = '42501';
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

revoke all on function public.owner_visitor_series(integer) from public;
grant execute on function public.owner_visitor_series(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Owner read-only feedback access
-- ---------------------------------------------------------------------------
-- The existing feedback_admin_select policy remains Admin-only. This separate
-- policy adds SELECT access for Owner accounts. No Owner UPDATE policy is
-- created, so status changes stay Admin-only.
drop policy if exists "feedback_owner_select" on public.feedback;
create policy "feedback_owner_select"
on public.feedback
for select
to authenticated
using (public.dashboard_role() = 'owner');

commit;

-- ============================================================================
-- REVIEW NOTES
-- ----------------------------------------------------------------------------
-- * Owner analytics are aggregate-only and expose no visitor names, emails,
--   phone numbers or raw analytics rows.
-- * Owner feedback access is read-only; the existing Admin update policy is
--   unchanged.
-- * Run this after 20261128_dashboard_upgrade.sql and
--   20261129_builders_features.sql.
-- ============================================================================
