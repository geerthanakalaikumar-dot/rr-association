"use client";

import { useCallback, useEffect, useState } from "react";
import {
  emptyOwnerMetrics,
  emptyWebsiteMetrics,
  fetchOwnerMetrics,
  fetchOwnerMostViewedProjects,
  fetchOwnerVisitorSeries,
  fetchOwnerWebsiteMetrics,
  type OwnerMetrics,
  type ViewedProject,
  type VisitorDay,
  type WebsiteMetrics,
} from "@/lib/supabase/analytics";
import { errorMessage } from "@/lib/supabase/errors";
import MetricCard from "./MetricCard";
import MostViewedProjects from "./MostViewedProjects";
import VisitorChart from "./VisitorChart";

export default function OwnerOverview({ fullName }: { fullName: string | null }) {
  const [metrics, setMetrics] = useState<OwnerMetrics>(emptyOwnerMetrics());
  const [websiteMetrics, setWebsiteMetrics] = useState<WebsiteMetrics>(emptyWebsiteMetrics());
  const [series, setSeries] = useState<VisitorDay[]>([]);
  const [mostViewed, setMostViewed] = useState<ViewedProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [websiteError, setWebsiteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setWebsiteError(null);

    try {
      const [nextMetrics, nextViewed] = await Promise.all([
        fetchOwnerMetrics(),
        fetchOwnerMostViewedProjects(5),
      ]);
      setMetrics(nextMetrics);
      setMostViewed(nextViewed);
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not load your project analytics. Confirm the dashboard upgrade SQL has been applied.",
        ),
      );
    }

    try {
      const [nextWebsiteMetrics, nextSeries] = await Promise.all([
        fetchOwnerWebsiteMetrics(),
        fetchOwnerVisitorSeries(30),
      ]);
      setWebsiteMetrics(nextWebsiteMetrics);
      setSeries(nextSeries);
    } catch (err) {
      setWebsiteError(
        errorMessage(
          err,
          "Could not load website visit statistics. Apply the Owner overview access SQL migration.",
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
    <section aria-labelledby="owner-overview-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] tracking-widest2 text-gold">OWNER OVERVIEW</p>
          <h2 id="owner-overview-title" className="mt-1 font-display text-2xl text-bone md:text-3xl">
            Your Projects &amp; Analytics
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-fog">
            {fullName ? `${fullName}, your` : "Your"} project metrics are scoped to projects you
            created. Website visit totals are aggregate; Admin manages the full project library.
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="MY PROJECTS" value={metrics.own_projects} accent />
        <MetricCard label="PUBLISHED" value={metrics.own_published} />
        <MetricCard label="DRAFTS" value={metrics.own_drafts} />
        <MetricCard label="MY IMAGES" value={metrics.own_images} />
        <MetricCard
          label="PROJECT VIEWS"
          value={metrics.own_project_views}
          hint={`${metrics.own_unique_views} unique sessions`}
        />
        <MetricCard
          label="UNIQUE VIEWS"
          value={metrics.own_unique_views}
          hint="Per browser session"
        />
      </div>

      <div className="mt-5 glass-panel border border-line/70 p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-widest2 text-gold">WEBSITE VISITS</p>
            <h3 className="mt-1 font-display text-xl text-bone">Site audience</h3>
          </div>
          <p className="text-[9px] tracking-[0.12em] text-fog/50">LAST 30 DAYS · READ ONLY</p>
        </div>

        {websiteError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#7f3b32]/70 bg-[#2a1512]/70 px-4 py-3">
            <p className="text-sm text-[#e2a79c]" role="alert">
              {websiteError}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="dash-btn-ghost text-red-700"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MetricCard
                label="TOTAL VISITS"
                value={websiteMetrics.total_visits}
                hint={`${websiteMetrics.unique_visitors} unique sessions`}
              />
              <MetricCard
                label="UNIQUE VISITORS"
                value={websiteMetrics.unique_visitors}
                hint="Per browser session"
              />
              <MetricCard
                label="TOTAL PROJECT VIEWS"
                value={websiteMetrics.total_project_views}
                hint="Published project impressions"
              />
            </div>
            <div className="mt-5">
              <VisitorChart data={series} />
            </div>
          </>
        )}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="glass-panel border border-line/70 p-4 md:p-5 lg:col-span-2">
          <p className="text-[10px] tracking-widest2 text-gold">MY MOST VIEWED</p>
          <h3 className="mb-4 mt-1 font-display text-xl text-bone">Project performance</h3>
          <MostViewedProjects
            projects={mostViewed}
            emptyMessage="Your published project views will appear here after visitors see them on the public website."
          />
        </div>

        <div className="glass-panel border border-line/70 p-4 md:p-5">
          <p className="text-[10px] tracking-widest2 text-gold">PRIVACY</p>
          <h3 className="mt-1 font-display text-xl text-bone">What you can see</h3>
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-fog">
            <p>You see aggregate website visit totals and aggregate views for your own projects.</p>
            <p>Anonymous visitors are never named or identified.</p>
            <p>
              Registered visitor names are visible to Admin only, and only while the visitor has
              consented to name tracking.
            </p>
            <p>Customer enquiries are available as a read-only view.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
