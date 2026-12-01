"use client";

import { useState } from "react";
import {
  createMilestone,
  updateMilestone,
  MILESTONE_STATUSES,
  milestoneStatusLabel,
  type MilestoneFields,
  type MilestoneStatus,
  type ProjectMilestone,
} from "@/lib/supabase/timeline";
import type { Project } from "@/lib/supabase/projects";
import { errorMessage } from "@/lib/supabase/errors";

export default function MilestoneForm({
  projects,
  milestone,
  userId,
  onClose,
  onSaved,
}: {
  projects: Project[];
  milestone: ProjectMilestone | null;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [projectId, setProjectId] = useState(
    milestone?.project_id ?? projects[0]?.id ?? "",
  );
  const [title, setTitle] = useState(milestone?.title ?? "");
  const [description, setDescription] = useState(milestone?.description ?? "");
  const [status, setStatus] = useState<MilestoneStatus>(milestone?.status ?? "planned");
  const [startDate, setStartDate] = useState(milestone?.start_date ?? "");
  const [dueDate, setDueDate] = useState(milestone?.due_date ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setError(null);
    const cleanTitle = title.trim();

    if (!projectId) {
      setError("Choose a project for this milestone.");
      return;
    }
    if (cleanTitle.length < 2) {
      setError("Enter a milestone title with at least 2 characters.");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError("The due date cannot be before the start date.");
      return;
    }

    setSaving(true);
    const fields: MilestoneFields = {
      project_id: projectId,
      title: cleanTitle,
      description,
      status,
      start_date: startDate,
      due_date: dueDate,
    };

    try {
      if (milestone) {
        await updateMilestone(milestone.id, fields);
        onSaved("Milestone updated.");
      } else {
        await createMilestone(fields, userId);
        onSaved("Milestone added to the project timeline.");
      }
      onClose();
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not save the milestone. Confirm the builders features SQL has been applied.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="dashboard-modal-overlay fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="milestone-form-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="dash-eyebrow">{milestone ? "EDIT MILESTONE" : "NEW MILESTONE"}</p>
            <h2 id="milestone-form-title" className="mt-1 text-xl font-semibold text-[#142B4A]">
              {milestone ? "Update project timeline" : "Add to project timeline"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Timeline items appear on the calendar and in reports. Owner accounts only see their own
              projects.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="dash-btn-ghost px-2 py-1"
            aria-label="Close milestone form"
          >
            ✕
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="milestone-project" className="dash-label">
              Project
            </label>
            <select
              id="milestone-project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              disabled={saving || Boolean(milestone)}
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
            <label htmlFor="milestone-title" className="dash-label">
              Milestone title
            </label>
            <input
              id="milestone-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              disabled={saving}
              className="dash-input"
              placeholder="Example: Foundation completed"
            />
          </div>

          <div>
            <label htmlFor="milestone-description" className="dash-label">
              Description
            </label>
            <textarea
              id="milestone-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              disabled={saving}
              className="dash-input resize-y"
              placeholder="Optional notes for the project team."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="milestone-status" className="dash-label">
                Status
              </label>
              <select
                id="milestone-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as MilestoneStatus)}
                disabled={saving}
                className="dash-input"
              >
                {MILESTONE_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {milestoneStatusLabel(option)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="milestone-start" className="dash-label">
                Start date
              </label>
              <input
                id="milestone-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={saving}
                className="dash-input"
              />
            </div>
            <div>
              <label htmlFor="milestone-due" className="dash-label">
                Due date
              </label>
              <input
                id="milestone-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={saving}
                className="dash-input"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="dash-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving || projects.length === 0} className="dash-btn-primary">
              {saving ? "Saving…" : milestone ? "Save changes" : "Add milestone"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
