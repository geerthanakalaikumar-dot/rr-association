"use client";

import { useCallback, useEffect, useState } from "react";
import {
  emptyAdminMetrics,
  fetchAdminConsentedVisitors,
  fetchAdminMetrics,
  fetchAdminMostViewedProjects,
  fetchAdminOwnerProjectCounts,
  fetchAdminRecentActivity,
  fetchAdminVisitorSeries,
  type ActivityEntry,
  type AdminMetrics,
  type ConsentedVisitor,
  type OwnerProjectCount,
  type ViewedProject,
  type VisitorDay,
} from "@/lib/supabase/analytics";
import { listEnquiries, type Enquiry } from "@/lib/supabase/enquiries";
import { errorMessage } from "@/lib/supabase/errors";
import MetricCard from "./MetricCard";
import VisitorChart from "./VisitorChart";
import MostViewedProjects from "./MostViewedProjects";
import ActivityFeed from "./ActivityFeed";

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: string): string {
  if (status === "new") return "dash-badge-gold";
  if (status === "responded") return "dash-badge-green";
  if (status === "closed") return "";
  return "dash-badge-blue";
}

export default function AdminOverview() {
  const [metrics, setMetrics] = useState<AdminMetrics>(emptyAdminMetrics());
  const [series, setSeries] = useState<VisitorDay[]>([]);
  const [mostViewed, setMostViewed] = useState<ViewedProject[]>([]);
  const [owners, setOwners] = useState<OwnerProjectCount[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [visitors, setVisitors] = useState<ConsentedVisitor[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [nextMetrics, nextSeries, nextViewed, nextOwners, nextActivity, nextVisitors, nextEnquiries] =
        await Promise.all([
          fetchAdminMetrics(),
          fetchAdminVisitorSeries(30),
          fetchAdminMostViewedProjects(5),
          fetchAdminOwnerProjectCounts(),
          fetchAdminRecentActivity(8),
          fetchAdminConsentedVisitors(8),
          listEnquiries(3),
        ]);

      setMetrics(nextMetrics);
      setSeries(nextSeries);
      setMostViewed(nextViewed);
      setOwners(nextOwners);
      setActivity(nextActivity);
      setVisitors(nextVisitors);
      setEnquiries(nextEnquiries);
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not load the admin overview. Confirm the dashboard upgrade SQL has been applied.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby="admin-overview-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] tracking-widest2 text-gold">ADMIN OVERVIEW</p>
          <h2 id="admin-overview-title" className="mt-1 font-display text-2xl text-bone md:text-3xl">
            Operations &amp; Audience
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-fog">
            Project totals, owner contributions, visitor trends, and customer enquiries.
            Anonymous visitor data stays aggregate; registered names appear only with consent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="dash-btn-secondary"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-[#7f3b32]/70 bg-[#2a1512]/70 px-4 py-3">
          <p className="text-sm text-[#e2a79c]" role="alert">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="dash-btn-ghost text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <MetricCard label="TOTAL PROJECTS" value={metrics.total_projects} accent />
        <MetricCard
          label="OWNER PROJECTS"
          value={metrics.owner_uploaded_projects}
          hint="Uploaded by Owner accounts"
        />
        <MetricCard label="TOTAL IMAGES" value={metrics.total_images} />
        <MetricCard
          label="TOTAL VISITS"
          value={metrics.total_visits}
          hint={`${metrics.unique_visitors} unique sessions`}
        />
        <MetricCard
          label="PROJECT VIEWS"
          value={metrics.total_project_views}
          hint="Published project impressions"
        />
        <MetricCard label="REGISTERED USERS" value={metrics.registered_users} />
        <MetricCard label="NEW ENQUIRIES" value={metrics.new_enquiries} accent={metrics.new_enquiries > 0} />

        <MetricCard
          label="CONSENTED NAMES"
          value={metrics.consented_visitors}
          hint="Registered users who allow name tracking"
        />
        <MetricCard
          label="UNIQUE VISITORS"
          value={metrics.unique_visitors}
          hint="Per browser session"
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="glass-panel border border-line/70 p-4 md:p-5 lg:col-span-2">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <p className="text-[10px] tracking-widest2 text-gold">VISITOR TREND</p>
              <h3 className="mt-1 font-display text-xl text-bone">Last 30 days</h3>
            </div>
            <p className="text-[9px] tracking-[0.12em] text-fog/50">ANONYMOUS SESSIONS</p>
          </div>
          <VisitorChart data={series} />
        </div>

        <div className="glass-panel border border-line/70 p-4 md:p-5">
          <p className="text-[10px] tracking-widest2 text-gold">OWNER CONTRIBUTIONS</p>
          <h3 className="mt-1 font-display text-xl text-bone">Project counts</h3>
          {owners.length === 0 ? (
            <p className="mt-5 border border-dashed border-line px-4 py-6 text-center text-xs text-fog/60">
              No Owner accounts found.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-line/60">
              {owners.map((owner) => (
                <div key={owner.owner_id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-bone">{owner.owner_name || "Unnamed owner"}</p>
                    <p className="text-[9px] tracking-[0.12em] text-fog/50">{owner.image_count} images</p>
                  </div>
                  <span className="shrink-0 border border-gold/30 px-2 py-1 text-[10px] text-gold">
                    {owner.project_count} project{owner.project_count === 1 ? "" : "s"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="glass-panel border border-line/70 p-4 md:p-5">
          <p className="text-[10px] tracking-widest2 text-gold">MOST VIEWED</p>
          <h3 className="mb-4 mt-1 font-display text-xl text-bone">Projects</h3>
          <MostViewedProjects projects={mostViewed} />
        </div>

        <div className="glass-panel border border-line/70 p-4 md:p-5">
          <p className="text-[10px] tracking-widest2 text-gold">RECENT ACTIVITY</p>
          <h3 className="mb-4 mt-1 font-display text-xl text-bone">Latest changes</h3>
          <ActivityFeed entries={activity} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="glass-panel border border-line/70 p-4 md:p-5">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <p className="text-[10px] tracking-widest2 text-gold">ENQUIRIES</p>
              <h3 className="mt-1 font-display text-xl text-bone">Latest customers</h3>
            </div>
            <span className="dash-badge">
              {metrics.new_enquiries} NEW
            </span>
          </div>

          {enquiries.length === 0 ? (
            <p className="border border-dashed border-line px-4 py-7 text-center text-xs text-fog/60">
              No enquiries yet. The public contact form feeds this panel.
            </p>
          ) : (
            <div className="divide-y divide-line/60">
              {enquiries.map((enquiry) => (
                <div key={enquiry.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-bone">{enquiry.name}</p>
                      <a
                        href={`mailto:${enquiry.email}`}
                        className="mt-0.5 block truncate text-[10px] text-fog/70 hover:text-gold"
                      >
                        {enquiry.email}
                      </a>
                    </div>
                    <span className={`dash-badge shrink-0 ${statusClass(enquiry.status)}`}>
                      {enquiry.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fog">{enquiry.message}</p>
                  <p className="mt-1 text-[9px] tracking-[0.12em] text-fog/45">
                    {formatDateTime(enquiry.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>


      </div>

      <div className="mt-5 glass-panel border border-line/70 p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-widest2 text-gold">REGISTERED VISITORS</p>
            <h3 className="mt-1 font-display text-xl text-bone">Consented names only</h3>
          </div>
          <p className="max-w-md text-[9px] leading-relaxed tracking-[0.12em] text-fog/50">
            NO EMAIL OR PHONE DATA IS STORED IN ANALYTICS. NAMES APPEAR ONLY WHILE CONSENT IS ACTIVE.
          </p>
        </div>

        {visitors.length === 0 ? (
          <p className="border border-dashed border-line px-4 py-7 text-center text-xs text-fog/60">
            No registered visitor has consented to name tracking yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visitors.map((visitor, index) => (
              <div
                key={`${visitor.full_name}-${visitor.last_seen}-${index}`}
                className="border border-line/70 bg-ink/30 p-3"
              >
                <p className="truncate text-sm text-bone">{visitor.full_name}</p>
                <p className="mt-1 text-[9px] tracking-[0.12em] text-fog/50">
                  {visitor.visits} visit{visitor.visits === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-[9px] tracking-[0.12em] text-fog/40">
                  Last seen {formatDateTime(visitor.last_seen)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
