"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchProjectsForStaff, type Project } from "@/lib/supabase/projects";
import {
  deleteDocument,
  formatFileSize,
  listDocuments,
  signedDocumentUrl,
  uploadDocument,
  validateDocumentFile,
  type ProjectDocument,
} from "@/lib/supabase/documents";
import { errorMessage } from "@/lib/supabase/errors";
import type { DashboardRole } from "@/lib/supabase/profiles";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase().slice(0, 4) : "FILE";
}

export default function DocumentsPanel({
  role,
  userId,
}: {
  role: DashboardRole;
  userId: string;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [filter, setFilter] = useState("all");
  const [showUpload, setShowUpload] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextProjects, nextDocuments] = await Promise.all([
        fetchProjectsForStaff(role, userId),
        listDocuments(),
      ]);
      setProjects(nextProjects);
      setDocuments(nextDocuments);
      setProjectId((current) => current || nextProjects[0]?.id || "");
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not load project documents. Confirm the builders features SQL and private storage bucket are applied.",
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
    () => (filter === "all" ? documents : documents.filter((document) => document.project_id === filter)),
    [documents, filter],
  );

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;
    setError(null);
    setNotice(null);

    if (!projectId) {
      setError("Choose a project for this document.");
      return;
    }
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    const problem = validateDocumentFile(file);
    if (problem) {
      setError(problem);
      return;
    }

    setUploading(true);
    try {
      await uploadDocument(projectId, file, userId, displayName.trim() || file.name);
      setDisplayName("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setShowUpload(false);
      setNotice("Document uploaded securely.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not upload this document. Check the storage policy and file size."));
    } finally {
      setUploading(false);
    }
  }

  async function download(document: ProjectDocument) {
    setBusyId(document.id);
    setError(null);
    try {
      const url = await signedDocumentUrl(document);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(errorMessage(err, "Could not create a secure download link."));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(document: ProjectDocument) {
    if (!window.confirm(`Delete “${document.name}”? This removes the stored file.`)) return;
    setBusyId(document.id);
    setError(null);
    try {
      await deleteDocument(document);
      setDocuments((previous) => previous.filter((item) => item.id !== document.id));
      setNotice("Document deleted.");
    } catch (err) {
      setError(errorMessage(err, "Could not delete this document."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="documents-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dash-eyebrow">DOCUMENTS</p>
          <h2 id="documents-panel-title" className="mt-1 text-2xl font-semibold text-[#142B4A] md:text-3xl">
            Project files &amp; secure storage
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Drawings, approvals, contracts and site records stay in a private bucket. Downloads use short-lived signed links. {role === "owner" ? "Only files for your projects are visible." : "Admin can access files for every project."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setShowUpload((current) => !current)}
            disabled={projects.length === 0}
            className="dash-btn-primary"
          >
            {showUpload ? "Close upload" : "+ Upload document"}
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

      {showUpload && (
        <form onSubmit={handleUpload} className="dash-card mt-5 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="dash-eyebrow">SECURE UPLOAD</p>
              <h3 className="mt-1 text-base font-semibold text-[#142B4A]">Add a project document</h3>
            </div>
            <span className="dash-badge dash-badge-blue">Max 25 MB</span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="document-project" className="dash-label">
                Project
              </label>
              <select
                id="document-project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                disabled={uploading}
                className="dash-input"
              >
                <option value="" disabled>
                  Select a project
                </option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="document-name" className="dash-label">
                Display name (optional)
              </label>
              <input
                id="document-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={200}
                disabled={uploading}
                className="dash-input"
                placeholder="Example: Structural drawings — revision B"
              />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="document-file" className="dash-label">
              File
            </label>
            <input
              id="document-file"
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
              disabled={uploading}
              className="dash-input file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700"
            />
            <p className="mt-1 text-[10px] text-slate-500">
              PDF, Word, Excel, CSV, text and image files. Stored privately and available only to authorised staff.
            </p>
          </div>

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setShowUpload(false)} disabled={uploading} className="dash-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={uploading || !file || !projectId} className="dash-btn-primary">
              {uploading ? "Uploading…" : "Upload securely"}
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#142B4A]">Filter documents</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{documents.length} file{documents.length === 1 ? "" : "s"} available</p>
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="dash-input sm:max-w-xs"
          aria-label="Filter documents by project"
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
              <div className="h-10 w-10 rounded-lg bg-slate-100" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-56 rounded bg-slate-100" />
                <div className="h-2.5 w-36 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No documents yet</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500">
            Upload drawings, contracts, approvals or site records to keep project files in one private place.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {filtered.map((document) => (
            <article key={document.id} className="dash-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-[10px] font-bold text-blue-700">
                  {fileExtension(document.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#142B4A]">{document.name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {projectMap.get(document.project_id)?.title ?? "Project"} · {formatFileSize(document.size_bytes)} · {formatDate(document.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => void download(document)}
                  disabled={busyId === document.id}
                  className="dash-btn-secondary"
                >
                  {busyId === document.id ? "Preparing…" : "Download"}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(document)}
                  disabled={busyId === document.id}
                  className="dash-btn-danger"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        Privacy: the document bucket is private. Public website visitors cannot list or download project documents. Signed links expire after two minutes.
      </p>
    </section>
  );
}
