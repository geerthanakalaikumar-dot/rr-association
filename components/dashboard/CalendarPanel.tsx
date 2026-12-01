"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchProjectsForStaff, type Project } from "@/lib/supabase/projects";
import {
  isMilestoneOverdue,
  listMilestones,
  type ProjectMilestone,
} from "@/lib/supabase/timeline";
import { errorMessage } from "@/lib/supabase/errors";
import type { DashboardRole } from "@/lib/supabase/profiles";

type CalendarEventType = "start" | "due" | "completed" | "completion";

type CalendarEvent = {
  id: string;
  date: string;
  title: string;
  project: string;
  projectId: string;
  type: CalendarEventType;
  milestoneStatus?: string;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function eventClass(type: CalendarEventType): string {
  if (type === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (type === "completion") return "border-slate-300 bg-slate-100 text-slate-700";
  if (type === "due") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-blue-200 bg-blue-50 text-blue-800";
}

function eventLabel(type: CalendarEventType): string {
  if (type === "start") return "Start";
  if (type === "due") return "Due";
  if (type === "completed") return "Completed";
  return "Project completion";
}

function longDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function CalendarPanel({
  role,
  userId,
}: {
  role: DashboardRole;
  userId: string;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return dateKey(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
          "Could not load calendar dates. Confirm the builders features SQL has been applied.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [role, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const projectMap = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );

  const events = useMemo(() => {
    const next: CalendarEvent[] = [];

    for (const project of projects) {
      if (project.completion_date) {
        next.push({
          id: `${project.id}-completion`,
          date: project.completion_date.slice(0, 10),
          title: `${project.title} completion`,
          project: project.title,
          projectId: project.id,
          type: "completion",
        });
      }
    }

    for (const milestone of milestones) {
      const project = projectMap.get(milestone.project_id);
      const projectName = project?.title ?? "Project";
      if (milestone.start_date) {
        next.push({
          id: `${milestone.id}-start`,
          date: milestone.start_date,
          title: milestone.title,
          project: projectName,
          projectId: milestone.project_id,
          type: "start",
          milestoneStatus: milestone.status,
        });
      }
      if (milestone.due_date) {
        next.push({
          id: `${milestone.id}-due`,
          date: milestone.due_date,
          title: milestone.title,
          project: projectName,
          projectId: milestone.project_id,
          type: "due",
          milestoneStatus: milestone.status,
        });
      }
      if (milestone.completed_at) {
        next.push({
          id: `${milestone.id}-completed`,
          date: milestone.completed_at.slice(0, 10),
          title: milestone.title,
          project: projectName,
          projectId: milestone.project_id,
          type: "completed",
          milestoneStatus: milestone.status,
        });
      }
    }

    return next
      .filter((event) => filter === "all" || event.projectId === filter)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filter, milestones, projectMap, projects]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    }
    return map;
  }, [events]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthKey = `${year}-${pad(month + 1)}`;
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ key: string; day: number } | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => ({
      key: dateKey(year, month, index + 1),
      day: index + 1,
    })),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const monthEvents = events.filter((event) => event.date.startsWith(monthKey));
  const overdue = milestones.filter((milestone) => isMilestoneOverdue(milestone)).length;
  const completed = milestones.filter((milestone) => milestone.status === "completed").length;
  const today = dateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

  function moveMonth(delta: number) {
    const next = new Date(year, month + delta, 1);
    setCursor(next);
    setSelectedDate(dateKey(next.getFullYear(), next.getMonth(), 1));
  }

  return (
    <section aria-labelledby="calendar-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dash-eyebrow">CALENDAR</p>
          <h2 id="calendar-panel-title" className="mt-1 text-2xl font-semibold text-[#142B4A] md:text-3xl">
            Project delivery calendar
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Milestone dates and project completion dates are collected here automatically. {role === "owner" ? "Only your projects are included." : "All projects are included."}
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
          {loading ? "Refreshing…" : "Refresh"}
        </button>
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

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Events this month", value: monthEvents.length, tone: "text-[#142B4A]" },
          { label: "Overdue milestones", value: overdue, tone: "text-red-700" },
          { label: "Completed milestones", value: completed, tone: "text-emerald-700" },
          { label: "Tracked projects", value: projects.length, tone: "text-[#2563EB]" },
        ].map((item) => (
          <div key={item.label} className="dash-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              {item.label}
            </p>
            <p className={`mt-2 text-3xl font-semibold ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="dash-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => moveMonth(-1)} className="dash-btn-secondary px-3" aria-label="Previous month">
                ←
              </button>
              <h3 className="min-w-[170px] text-center text-base font-semibold text-[#142B4A]">
                {MONTHS[month]} {year}
              </h3>
              <button type="button" onClick={() => moveMonth(1)} className="dash-btn-secondary px-3" aria-label="Next month">
                →
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCursor(now);
                  setSelectedDate(dateKey(now.getFullYear(), now.getMonth(), now.getDate()));
                }}
                className="dash-btn-ghost"
              >
                Today
              </button>
            </div>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="dash-input sm:max-w-[220px]"
              aria-label="Filter calendar by project"
            >
              <option value="all">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAYS.map((day) => (
              <div key={day} className="px-2 py-2 text-center text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell, index) => {
              if (!cell) {
                return <div key={`blank-${index}`} className="min-h-[92px] border-b border-r border-slate-100 bg-slate-50/50" />;
              }
              const dayEvents = eventsByDate.get(cell.key) ?? [];
              const selected = selectedDate === cell.key;
              const isToday = today === cell.key;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDate(cell.key)}
                  className={`min-h-[92px] border-b border-r border-slate-100 p-1.5 text-left align-top transition-colors hover:bg-blue-50/60 ${
                    selected ? "bg-blue-50 ring-2 ring-inset ring-blue-500" : "bg-white"
                  }`}
                  aria-label={`${longDate(cell.key)}, ${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"}`}
                >
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                      isToday ? "bg-[#142B4A] text-white" : "text-slate-600"
                    }`}
                  >
                    {cell.day}
                  </span>
                  <span className="mt-1 block space-y-1">
                    {dayEvents.slice(0, 2).map((event) => (
                      <span
                        key={event.id}
                        className={`block truncate rounded border px-1.5 py-0.5 text-[8px] font-semibold ${eventClass(event.type)}`}
                        title={`${event.title} · ${event.project}`}
                      >
                        {event.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="block text-[8px] font-semibold text-slate-500">
                        +{dayEvents.length - 2} more
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <aside className="dash-card p-4">
          <p className="dash-eyebrow">SELECTED DAY</p>
          <h3 className="mt-1 text-base font-semibold text-[#142B4A]">{longDate(selectedDate)}</h3>
          <p className="mt-1 text-[11px] text-slate-500">
            {selectedEvents.length} event{selectedEvents.length === 1 ? "" : "s"}
          </p>

          {selectedEvents.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
              <p className="text-xs text-slate-500">No milestone or completion date on this day.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {selectedEvents.map((event) => (
                <div key={event.id} className={`rounded-xl border p-3 ${eventClass(event.type)}`}>
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em]">{eventLabel(event.type)}</p>
                  <p className="mt-1 text-sm font-semibold">{event.title}</p>
                  <p className="mt-0.5 text-[11px] opacity-80">{event.project}</p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Legend</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-slate-600">
              {(["start", "due", "completed", "completion"] as CalendarEventType[]).map((type) => (
                <span key={type} className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full border ${eventClass(type)}`} aria-hidden />
                  {eventLabel(type)}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
