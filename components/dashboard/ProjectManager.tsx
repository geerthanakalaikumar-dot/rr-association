"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createProject,
  deleteProject,
  fetchProjectsForStaff,
  projectCover,
  setProjectPublished,
  validatePhotoFiles,
  type Project,
} from "@/lib/supabase/projects";
import { errorMessage } from "@/lib/supabase/errors";
import type { DashboardRole } from "@/lib/supabase/profiles";
import ProjectForm from "./ProjectForm";
import { LEGACY_PORTFOLIO, normalizePortfolioTitle } from "@/components/Projects";

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

const VERIFIED_LEGACY_OWNER_ID = "ccbd3777-616f-4809-8857-3887d34e8814";

export default function ProjectManager({
  role,
  userId,
}: {
  role: DashboardRole;
  userId: string;
}) {
  const isOwner = role === "owner";
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Project | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const existingTitles = new Set(projects.map((project) => normalizePortfolioTitle(project.title)));
  const missingLegacyProjects = LEGACY_PORTFOLIO.filter(
    (project) => !existingTitles.has(normalizePortfolioTitle(project.title)),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await fetchProjectsForStaff(role, userId));
    } catch (err) {
      setError(errorMessage(err, "Could not load projects. Check your connection and permissions."));
    } finally {
      setLoading(false);
    }
  }, [role, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function togglePublish(project: Project) {
    setBusyId(project.id);
    setError(null);
    try {
      await setProjectPublished(project.id, !project.is_published);
      setProjects((previous) =>
        previous.map((item) =>
          item.id === project.id ? { ...item, is_published: !project.is_published } : item,
        ),
      );
      setNotice(project.is_published ? "Project unpublished." : "Project published to the website.");
    } catch (err) {
      setError(errorMessage(err, "Could not change the publish status."));
    } finally {
      setBusyId(null);
    }
  }

  async function removeProject(project: Project) {
    const confirmed = window.confirm(
      `Delete "${project.title}"? This removes the project and its uploaded photos permanently.`,
    );
    if (!confirmed) return;

    setBusyId(project.id);
    setError(null);
    try {
      await deleteProject(project);
      setProjects((previous) => previous.filter((item) => item.id !== project.id));
      setNotice("Project deleted.");
    } catch (err) {
      setError(errorMessage(err, "Could not delete the project."));
    } finally {
      setBusyId(null);
    }
  }

  async function importLegacyPortfolio() {
    if (role !== "owner" || userId !== VERIFIED_LEGACY_OWNER_ID || missingLegacyProjects.length === 0) return;

    setImporting(true);
    setError(null);
    setNotice(null);

    let created = 0;
    let skipped = LEGACY_PORTFOLIO.length - missingLegacyProjects.length;
    let uploaded = 0;
    const failures: string[] = [];

    try {
      for (const item of missingLegacyProjects) {
        try {
          const response = await fetch(item.imagePath);
          if (!response.ok) throw new Error(`Could not load ${item.imagePath}.`);
          const blob = await response.blob();
          const fileName = item.imagePath.split("/").pop() || "project.jpg";
          const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
          const fileProblem = validatePhotoFiles([file]);
          if (fileProblem) throw new Error(fileProblem);

          await createProject(
            {
              title: item.title,
              location: "",
              description: item.desc,
              category: item.category,
              completion_date: "",
              is_published: true,
            },
            [file],
            0,
            userId,
          );

          created += 1;
          uploaded += 1;
        } catch (err) {
          failures.push(`${item.title}: ${errorMessage(err, "Import failed.")}`);
        }
      }

      await load();
      setNotice(
        `Legacy portfolio import finished: ${created} created, ${uploaded} uploaded, ${skipped} skipped${
          failures.length ? `, ${failures.length} failed` : ""
        }.`,
      );
      if (failures.length) {
        setError(failures.join(" "));
      }
    } catch (err) {
      setError(errorMessage(err, "Could not import the legacy portfolio."));
    } finally {
      setImporting(false);
    }
  }

  return (
    <section aria-labelledby="project-manager-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] tracking-widest2 text-gold">
            {isOwner ? "MY PROJECT LIBRARY" : "PROJECT LIBRARY"}
          </p>
          <h2 id="project-manager-title" className="mt-1 font-display text-2xl text-bone md:text-3xl">
            {isOwner ? "Manage My Projects" : "Manage All Projects"}
          </h2>
          <p className="mt-1 text-xs text-fog">
            {loading ? "Loading…" : `${projects.length} project${projects.length === 1 ? "" : "s"}`} ·
            {isOwner
              ? " Only projects you created are shown here."
              : " Published projects appear on the public website automatically."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {role === "owner" && userId === VERIFIED_LEGACY_OWNER_ID && missingLegacyProjects.length > 0 && (
            <button
              type="button"
              onClick={() => void importLegacyPortfolio()}
              disabled={importing}
              className="dash-btn-secondary"
            >
              {importing ? "Importing…" : `Import legacy portfolio (${missingLegacyProjects.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="dash-btn-primary"
          >
            + Add project
          </button>
        </div>
      </div>

      {notice && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" aria-live="polite">
          {notice}
        </p>
      )}

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
          <button type="button" onClick={() => void load()} className="dash-btn-ghost text-red-700">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-live="polite">
          {[0, 1, 2].map((row) => (
            <div key={row} className="dash-card flex animate-pulse gap-4 p-4">
              <div className="h-24 w-36 shrink-0 rounded-lg bg-slate-100" />
              <div className="flex-1 space-y-3 py-2">
                <div className="h-2.5 w-24 rounded bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-2.5 w-1/3 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No projects yet</p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
            {isOwner
              ? "Add your first project, upload its photos and publish it to the website."
              : "No projects have been created yet."}
          </p>
          <button type="button" onClick={() => setEditing("new")} className="dash-btn-primary mt-6">
            Add project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const cover = projectCover(project);
            const busy = busyId === project.id;
            const published = Boolean(project.is_published);
            const meta = [project.location, formatDate(project.completion_date)]
              .filter(Boolean)
              .join(" · ");

            return (
              <article
                key={project.id}
                className="dash-card flex h-full flex-col overflow-hidden transition-colors duration-300 hover:border-blue-200"
              >
                <div className="relative w-full overflow-hidden border-b border-slate-200 bg-[#05070b]">
                  {cover ? (
                    <img src={cover} alt="" className="block h-auto w-full object-contain" />
                  ) : (
                    <div className="flex min-h-[120px] w-full items-center justify-center text-[9px] tracking-widest2 text-fog/60">
                      NO PHOTO
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="dash-badge">
                      {(project.category || "UNCATEGORISED").toUpperCase()}
                    </span>
                    <span className={`dash-badge ${published ? "dash-badge-green" : "dash-badge-gold"}`}>
                      {published ? "PUBLISHED" : "DRAFT"}
                    </span>
                  </div>
                  <h3 className="mt-3 line-clamp-2 font-display text-xl text-bone">{project.title}</h3>
                  {meta && <p className="mt-1 text-xs text-fog">{meta}</p>}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(project)}
                      disabled={busy}
                      className="dash-btn-secondary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void togglePublish(project)}
                      disabled={busy}
                      className={published ? "dash-btn-secondary" : "dash-btn-primary"}
                    >
                      {busy ? "…" : published ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeProject(project)}
                      disabled={busy}
                      className="dash-btn-danger"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing !== null && (
        <ProjectForm
          project={editing === "new" ? null : editing}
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
