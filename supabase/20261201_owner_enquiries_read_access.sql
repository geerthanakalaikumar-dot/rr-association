-- ============================================================================
-- RR ASSOCIATES — Owner enquiries read access
--
-- Adds read-only SELECT access for Owner accounts to customer enquiries.
--
-- The Owner still cannot update, insert, or delete enquiries. Enquiry status
-- changes remain Admin-only. Review this migration before applying it.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Owner read-only enquiries access
-- ---------------------------------------------------------------------------
-- The existing enquiries_admin_select and enquiries_admin_update policies remain
-- Admin-only. This separate policy adds SELECT access for Owner accounts.
drop policy if exists "enquiries_owner_select" on public.enquiries;
create policy "enquiries_owner_select"
on public.enquiries
for select
to authenticated
using (public.dashboard_role() = 'owner');

commit;

-- ============================================================================
-- REVIEW NOTES
-- ----------------------------------------------------------------------------
-- * Owner access is read-only; no Owner UPDATE, INSERT, or DELETE policy is
--   created.
-- * Admin permissions and existing Admin policies are unchanged.
-- * Public enquiry submission through submit_enquiry is unchanged.
-- * Run this after 20261128_dashboard_upgrade.sql.
-- ============================================================================
