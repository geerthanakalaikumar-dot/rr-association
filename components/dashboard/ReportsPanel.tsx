"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchProjectsForStaff, type Project } from "@/lib/supabase/projects";
import { listMilestones, type ProjectMilestone } from "@/lib/supabase/timeline";
import { listDocuments, type ProjectDocument } from "@/lib/supabase/documents";
import { listEnquiries, type Enquiry } from "@/lib/supabase/enquiries";
import {
  emptyAdminMetrics,
  emptyOwnerMetrics,
  fetchAdminMetrics,
  fetchOwnerMetrics,
  type AdminMetrics,
  type OwnerMetrics,
} from "@/lib/supabase/analytics";
import { downloadCsv, formatReportDate } from "@/lib/supabase/reports";
import { errorMessage } from "@/lib/supabase/errors";
import type { DashboardRole } from "@/lib/supabase/profiles";

function valueOf<T>(result: PromiseSettledResult<T>, fallback: T): T {
  return result.status === "fulfilled" ? result.value : fallback;
}

function todayStamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

export default function ReportsPanel({
  role,
  userId,
}: {
  role: DashboardRole;
  userId: string;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [metricsSummary, setMetricsSummary] = useState<Array<{ label: string; value: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPartialWarning(false);

    const results = await Promise.allSettled([
      fetchProjectsForStaff(role, userId),
      listMilestones(),
      listDocuments(),
      role === "admin" ? listEnquiries(250) : Promise.resolve([] as Enquiry[]),
      role === "admin" ? fetchAdminMetrics() : fetchOwnerMetrics(),
    ]);

    const [projectsResult, milestonesResult, documentsResult, enquiriesResult, metricsResult] =
      results;

    if (projectsResult.status === "rejected") {
      setError(
        errorMessage(
          projectsResult.reason,
          "Could not load the project report. Check your connection and permissions.",
        ),
      );
      setLoading(false);
      return;
    }

    setProjects(projectsResult.value);
    setMilestones(valueOf(milestonesResult, [] as ProjectMilestone[]));
    setDocuments(valueOf(documentsResult, [] as ProjectDocument[]));
    setEnquiries(valueOf(enquiriesResult, [] as Enquiry[]));

    if (role === "admin") {
      const metrics = valueOf(metricsResult, emptyAdminMetrics()) as AdminMetrics;
      setMetricsSummary([
        { label: "Total projects", value: metrics.total_projects },
        { label: "Owner projects", value: metrics.owner_uploaded_projects },
        { label: "Total images", value: metrics.total_images },
        { label: "Total visits", value: metrics.total_visits },
        { label: "Unique visitors", value: metrics.unique_visitors },
        { label: "Project views", value: metrics.total_project_views },
        { label: "Registered users", value: metrics.registered_users },
        { label: "New enquiries", value: metrics.new_enquiries },
      ]);
    } else {
      const metrics = valueOf(metricsResult, emptyOwnerMetrics()) as OwnerMetrics;
      setMetricsSummary([
        { label: "My projects", value: metrics.own_projects },
        { label: "Published", value: metrics.own_published },
        { label: "Drafts", value: metrics.own_drafts },
        { label: "My images", value: metrics.own_images },
        { label: "Project views", value: metrics.own_project_views },
        { label: "Unique views", value: metrics.own_unique_views },
      ]);
    }

    setPartialWarning(
      [milestonesResult, documentsResult, enquiriesResult, metricsResult].some(
        (result) => result.status === "rejected",
      ),
    );
    setLoading(false);
  }, [role, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const projectMap = new Map(projects.map((project) => [project.id, project]));

  function exportProjects() {
    downloadCsv(
      `rr-projects-${todayStamp()}.csv`,
      ["Title", "Category", "Location", "Status", "Completion date", "Created"],
      projects.map((project) => [
        project.title,
        project.category,
        project.location,
        project.is_published ? "Published" : "Draft",
        formatReportDate(project.completion_date),
        formatReportDate(project.created_at),
      ]),
    );
  }

  function exportTimeline() {
    downloadCsv(
      `rr-timeline-${todayStamp()}.csv`,
      ["Project", "Milestone", "Status", "Start date", "Due date", "Completed"],
      milestones.map((milestone) => [
        projectMap.get(milestone.project_id)?.title ?? "Project",
        milestone.title,
        milestone.status,
        formatReportDate(milestone.start_date),
        formatReportDate(milestone.due_date),
        formatReportDate(milestone.completed_at),
      ]),
    );
  }

  function exportDocuments() {
    downloadCsv(
      `rr-documents-${todayStamp()}.csv`,
      ["Project", "Document", "File type", "Size (bytes)", "Uploaded"],
      documents.map((document) => [
        projectMap.get(document.project_id)?.title ?? "Project",
        document.name,
        document.mime_type,
        document.size_bytes,
        formatReportDate(document.created_at),
      ]),
    );
  }

  function exportEnquiries() {
    downloadCsv(
      `rr-enquiries-${todayStamp()}.csv`,
      ["Name", "Email", "Phone", "Status", "Message", "Received"],
      enquiries.map((enquiry) => [
        enquiry.name,
        enquiry.email,
        enquiry.phone,
        enquiry.status,
        enquiry.message,
        formatReportDate(enquiry.created_at),
      ]),
    );
  }

  function exportAnalytics() {
    downloadCsv(
      `rr-analytics-${todayStamp()}.csv`,
      ["Metric", "Value"],
      metricsSummary.map((item) => [item.label, item.value]),
    );
  }

  return (
    <section aria-labelledby="reports-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dash-eyebrow">REPORTS</p>
          <h2 id="reports-panel-title" className="mt-1 text-2xl font-semibold text-[#142B4A] md:text-3xl">
            Operational reports &amp; exports
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Generate CSV reports in the browser for projects, timelines, documents and analytics. {role === "admin" ? "Customer enquiry exports are Admin-only." : "Your exports contain only your own project data."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
            {loading ? "Refreshing…" : "Refresh data"}
          </button>
          <button type="button" onClick={() => window.print()} className="dash-btn-primary">
            Print summary
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
          <button type="button" onClick={() => void load()} className="dash-btn-ghost text-red-700">
            Retry
          </button>
        </div>
      )}

      {partialWarning && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
          Some report sources are not available yet. Project reports still work. Apply the builders features SQL to enable timeline, document, analytics and customer exports.
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Projects", value: projects.length },
          { label: "Milestones", value: milestones.length },
          { label: "Documents", value: documents.length },
          role === "admin"
            ? { label: "Customer records", value: enquiries.length }
            : { label: "Published projects", value: projects.filter((project) => project.is_published).length },
        ].map((item) => (
          <div key={item.label} className="dash-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {item.label}
            </p>
            <p className="mt-2 text-3xl font-semibold text-[#142B4A]">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ReportCard
          title="Project register"
          description="Every project you can access, with publication status and completion date."
          count={`${projects.length} rows`}
          onExport={exportProjects}
        />
        <ReportCard
          title="Timeline report"
          description="Milestone status, start dates, due dates and completion dates."
          count={`${milestones.length} rows`}
          onExport={exportTimeline}
        />
        <ReportCard
          title="Document register"
          description="Project document names, file types, sizes and upload dates."
          count={`${documents.length} rows`}
          onExport={exportDocuments}
        />
        <ReportCard
          title="Analytics summary"
          description="Website visits, project views and account totals from the analytics dashboard."
          count={`${metricsSummary.length} metrics`}
          onExport={exportAnalytics}
        />
        {role === "admin" && (
          <>
            <ReportCard
              title="Enquiry report"
              description="Customer enquiry contact details, status and messages. Admin-only."
              count={`${enquiries.length} rows`}
              onExport={exportEnquiries}
            />

          </>
        )}
      </div>

      <div className="mt-5 dash-card p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="dash-eyebrow">ANALYTICS SNAPSHOT</p>
            <h3 className="mt-1 text-base font-semibold text-[#142B4A]">Current totals</h3>
          </div>
          <button type="button" onClick={exportAnalytics} className="dash-btn-secondary">
            Export analytics
          </button>
        </div>
        {metricsSummary.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-500">
            Analytics will appear here after the dashboard upgrade SQL is applied.
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {metricsSummary.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="text-xs text-slate-600">{item.label}</span>
                <span className="text-sm font-semibold text-[#142B4A]">{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="mt-5 text-[10px] leading-relaxed tracking-[0.08em] text-slate-500">
        REPORTS ARE GENERATED LOCALLY IN YOUR BROWSER. NO CUSTOMER OR PROJECT DATA IS SENT TO A THIRD-PARTY REPORTING SERVICE.
      </p>
    </section>
  );
}

function ReportCard({
  title,
  description,
  count,
  onExport,
}: {
  title: string;
  description: string;
  count: string;
  onExport: () => void;
}) {
  return (
    <article className="dash-card flex flex-col p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" />
          </svg>
        </span>
        <span className="dash-badge">{count}</span>
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#142B4A]">{title}</h3>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">{description}</p>
      <button type="button" onClick={onExport} className="dash-btn-secondary mt-4 w-full">
        Export CSV
      </button>
    </article>
  );
}
