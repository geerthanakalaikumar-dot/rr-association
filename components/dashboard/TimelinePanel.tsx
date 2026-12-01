"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchProjectsForStaff, type Project } from "@/lib/supabase/projects";
import {
  deleteMilestone,
  isMilestoneOverdue,
  listMilestones,
  milestoneStatusLabel,
  type ProjectMilestone,
} from "@/lib/supabase/timeline";
import { errorMessage } from "@/lib/supabase/errors";
import type { DashboardRole } from "@/lib/supabase/profiles";
import MilestoneForm from "./MilestoneForm";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function statusClass(milestone: ProjectMilestone): string {
  if (isMilestoneOverdue(milestone)) return "dash-badge dash-badge-red";
  if (milestone.status === "completed") return "dash-badge dash-badge-green";
  if (milestone.status === "in_progress") return "dash-badge dash-badge-blue";
  if (milestone.status === "blocked") return "dash-badge dash-badge-red";
  return "dash-badge dash-badge-gold";
}

export default function TimelinePanel({
  role,
  userId,
}: {
  role: DashboardRole;
  userId: string;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProjectMilestone | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextProjects, nextMilestones] = await Promise.all([
        fetchProjectsForStaff(role, userId),
        listMilestones(),
      ]);
      setProjects(nextProjects);
      setMilestones(nextMilestones);
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not load the project timeline. Confirm the builders features SQL has been applied.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [role, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const projectMap = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );

  const filtered = useMemo(
    () => (filter === "all" ? milestones : milestones.filter((item) => item.project_id === filter)),
    [filter, milestones],
  );

  const counts = useMemo(() => {
    const completed = milestones.filter((item) => item.status === "completed").length;
    const inProgress = milestones.filter((item) => item.status === "in_progress").length;
    const overdue = milestones.filter((item) => isMilestoneOverdue(item)).length;
    return { total: milestones.length, completed, inProgress, overdue };
  }, [milestones]);

  async function remove(milestone: ProjectMilestone) {
    if (!window.confirm(`Delete milestone “${milestone.title}”?`)) return;
    setBusyId(milestone.id);
    setError(null);
    try {
      await deleteMilestone(milestone.id);
      setMilestones((previous) => previous.filter((item) => item.id !== milestone.id));
      setNotice("Milestone deleted.");
    } catch (err) {
      setError(errorMessage(err, "Could not delete this milestone."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="timeline-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dash-eyebrow">PROJECT TIMELINE</p>
          <h2 id="timeline-panel-title" className="mt-1 text-2xl font-semibold text-[#142B4A] md:text-3xl">
            Milestones &amp; delivery progress
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Track key project stages, dates and blockers. {role === "owner" ? "You only see milestones for your own projects." : "Admin can manage milestones across every project."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setEditing("new")}
            disabled={projects.length === 0}
            className="dash-btn-primary"
          >
            + Add milestone
          </button>
        </div>
      </div>

      {notice && (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" aria-live="polite">
          {notice}
        </p>
      )}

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

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total milestones", value: counts.total, tone: "text-[#142B4A]" },
          { label: "In progress", value: counts.inProgress, tone: "text-[#2563EB]" },
          { label: "Completed", value: counts.completed, tone: "text-emerald-700" },
          { label: "Overdue", value: counts.overdue, tone: "text-red-700" },
        ].map((item) => (
          <div key={item.label} className="dash-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {item.label}
            </p>
            <p className={`mt-2 text-3xl font-semibold ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#142B4A]">Filter timeline</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Choose a project or view every milestone.</p>
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="dash-input sm:max-w-xs"
          aria-label="Filter milestones by project"
        >
          <option value="all">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="mt-5 space-y-3" aria-live="polite">
          {[0, 1, 2].map((row) => (
            <div key={row} className="dash-card flex animate-pulse items-center gap-4 p-4">
              <div className="h-10 w-10 rounded-full bg-slate-100" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-52 rounded bg-slate-100" />
                <div className="h-2.5 w-32 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No milestones yet</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500">
            {projects.length === 0
              ? "Create or receive a project first, then add timeline milestones."
              : "Add the first milestone to start tracking project delivery."}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {filtered.map((milestone) => {
            const project = projectMap.get(milestone.project_id);
            const overdue = isMilestoneOverdue(milestone);
            return (
              <article key={milestone.id} className="dash-card p-4 md:p-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <span
                      className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
                        milestone.status === "completed"
                          ? "bg-emerald-500"
                          : milestone.status === "in_progress"
                            ? "bg-blue-600"
                            : milestone.status === "blocked" || overdue
                              ? "bg-red-500"
                              : "bg-[#D6A64F]"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#142B4A]">{milestone.title}</h3>
                        <span className={statusClass(milestone)}>
                          {overdue ? "Overdue" : milestoneStatusLabel(milestone.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-[#2563EB]">
                        {project?.title ?? "Project"}
                      </p>
                      {milestone.description && (
                        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-600">
                          {milestone.description}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[10px] font-medium uppercase tracking-[0.08em] text-slate-500">
                        <span>Start: {formatDate(milestone.start_date)}</span>
                        <span>Due: {formatDate(milestone.due_date)}</span>
                        {milestone.completed_at && <span>Completed: {formatDate(milestone.completed_at)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(milestone)}
                      disabled={busyId === milestone.id}
                      className="dash-btn-secondary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(milestone)}
                      disabled={busyId === milestone.id}
                      className="dash-btn-danger"
                    >
                      {busyId === milestone.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <MilestoneForm
          projects={projects}
          milestone={editing === "new" ? null : editing}
          userId={userId}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setNotice(message);
            void load();
          }}
        />
      )}
    </section>
  );
}
