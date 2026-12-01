"use client";

import { useEffect, useRef, useState } from "react";
import {
  createProject,
  updateProject,
  validatePhotoFiles,
  type CoverChoice,
  type ImageOrderItem,
  type Project,
  type ProjectFields,
  type ProjectImage,
} from "@/lib/supabase/projects";
import { errorMessage } from "@/lib/supabase/errors";
import ImageEditor from "./ImageEditor";

type NewPhoto = { file: File; preview: string };

const inputClass = "dash-input";

const labelClass = "dash-label";

const CATEGORIES = [
  "Healthcare",
  "Residential",
  "Commercial",
  "Interiors",
  "Renovation",
  "Site Execution",
  "Institutional",
  "Industrial",
];

function initialCover(project: Project | null): string {
  if (!project) return "";
  const images = project.project_images ?? [];
  const match = images.find((image) => image.image_url === project.cover_image_url);
  if (match) return `existing:${match.id}`;
  return images[0] ? `existing:${images[0].id}` : "";
}

export default function ProjectForm({
  project,
  userId,
  onClose,
  onSaved,
}: {
  project: Project | null;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(project?.title ?? "");
  const [location, setLocation] = useState(project?.location ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [category, setCategory] = useState(project?.category ?? "");
  const [completionDate, setCompletionDate] = useState(
    project?.completion_date ? project.completion_date.slice(0, 10) : "",
  );
  const [published, setPublished] = useState(Boolean(project?.is_published));
  const [existing, setExisting] = useState<Array<ProjectImage & { remove: boolean }>>(
    () =>
      (project?.project_images ?? [])
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((image) => ({ ...image, remove: false })),
  );
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() =>
    (project?.project_images ?? [])
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((image) => `existing:${image.id}`),
  );
  const [coverKey, setCoverKey] = useState(() => initialCover(project));
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [editorQueue, setEditorQueue] = useState<File[]>([]);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const photosRef = useRef<NewPhoto[]>(newPhotos);
  useEffect(() => {
    photosRef.current = newPhotos;
  }, [newPhotos]);

  useEffect(
    () => () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
    },
    [],
  );

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const visibleOrder = orderedKeys.filter((key) => {
    if (key.startsWith("existing:")) {
      const id = key.slice("existing:".length);
      const image = existing.find((item) => item.id === id);
      return Boolean(image && !image.remove);
    }
    const preview = key.slice("new:".length);
    return newPhotos.some((photo) => photo.preview === preview);
  });

  const coverOptions = visibleOrder.map((key) => {
    if (key.startsWith("existing:")) {
      const id = key.slice("existing:".length);
      const image = existing.find((item) => item.id === id);
      return { key, url: image?.image_url ?? null, label: "Saved photo" };
    }
    const preview = key.slice("new:".length);
    const index = newPhotos.findIndex((photo) => photo.preview === preview);
    return { key, url: preview, label: `New photo ${index + 1}` };
  });

  useEffect(() => {
    if (!coverKey && coverOptions.length) setCoverKey(coverOptions[0].key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverKey, coverOptions.length]);

  function handleFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    const problem = validatePhotoFiles(files);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setEditorQueue(files);
    setEditorFile(files[0] ?? null);
  }

  function handleEditorConfirm(editedFile: File) {
    const preview = URL.createObjectURL(editedFile);
    setNewPhotos((previous) => [...previous, { file: editedFile, preview }]);
    setOrderedKeys((previous) => [...previous, `new:${preview}`]);
    const remaining = editorQueue.slice(1);
    setEditorQueue(remaining);
    setEditorFile(remaining[0] ?? null);
  }

  function handleEditorCancel() {
    if (editorFile) {
      const preview = URL.createObjectURL(editorFile);
      setNewPhotos((previous) => [...previous, { file: editorFile, preview }]);
      setOrderedKeys((previous) => [...previous, `new:${preview}`]);
    }

    const remaining = editorQueue.slice(1);
    setEditorQueue(remaining);
    setEditorFile(remaining[0] ?? null);
  }

  function handleDirectFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    const problem = validatePhotoFiles(files);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const additions = files.map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setNewPhotos((previous) => [...previous, ...additions]);
    setOrderedKeys((previous) => [...previous, ...additions.map((photo) => `new:${photo.preview}`)]);
  }

  function removeNew(preview: string) {
    const target = newPhotos.find((photo) => photo.preview === preview);
    if (target) URL.revokeObjectURL(target.preview);
    setNewPhotos((previous) => previous.filter((photo) => photo.preview !== preview));
    setOrderedKeys((previous) => previous.filter((key) => key !== `new:${preview}`));
    setCoverKey((current) => (current === `new:${preview}` ? "" : current));
  }

  function toggleExisting(id: string) {
    setExisting((previous) =>
      previous.map((image) => (image.id === id ? { ...image, remove: !image.remove } : image)),
    );
    setCoverKey((current) => (current === `existing:${id}` ? "" : current));
  }

  function moveImage(key: string, targetKey: string) {
    if (key === targetKey) return;
    setOrderedKeys((previous) => {
      const from = previous.indexOf(key);
      const to = previous.indexOf(targetKey);
      if (from < 0 || to < 0 || from === to) return previous;
      const next = [...previous];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setError(null);
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setError("Project title is required.");
      return;
    }
    const orderedNewPhotos = visibleOrder
      .map((key) => (key.startsWith("new:") ? newPhotos.find((photo) => photo.preview === key.slice("new:".length)) : null))
      .filter((photo): photo is NewPhoto => Boolean(photo));

    if (!project && orderedNewPhotos.length === 0) {
      setError("Add at least one project photo — the first one becomes the cover.");
      return;
    }

    const fileProblem = validatePhotoFiles(orderedNewPhotos.map((photo) => photo.file));
    if (fileProblem) {
      setError(fileProblem);
      return;
    }

    setSaving(true);
    try {
      const fields: ProjectFields = {
        title: trimmedTitle,
        location: location.trim(),
        description: description.trim(),
        category: category.trim(),
        completion_date: completionDate,
        is_published: published,
      };

      const effectiveCover = coverKey || coverOptions[0]?.key || "";

      const imageOrder: ImageOrderItem[] = visibleOrder.map((key) => {
        if (key.startsWith("existing:")) {
          return { kind: "existing", id: key.slice("existing:".length) };
        }
        const preview = key.slice("new:".length);
        const index = orderedNewPhotos.findIndex((photo) => photo.preview === preview);
        return { kind: "new", index: index >= 0 ? index : 0 };
      });

      if (!project) {
        const index = orderedNewPhotos.findIndex((photo) => `new:${photo.preview}` === effectiveCover);
        await createProject(
          fields,
          orderedNewPhotos.map((photo) => photo.file),
          index >= 0 ? index : 0,
          userId,
        );
        onSaved("Project added.");
      } else {
        const removed = existing.filter((image) => image.remove);
        let cover: CoverChoice = { kind: "none" };

        if (effectiveCover.startsWith("existing:")) {
          cover = { kind: "existing", imageId: effectiveCover.slice("existing:".length) };
        } else if (effectiveCover.startsWith("new:")) {
          const preview = effectiveCover.slice("new:".length);
          const index = orderedNewPhotos.findIndex((photo) => photo.preview === preview);
          if (index >= 0) cover = { kind: "new", index };
        }

        await updateProject(
          project,
          fields,
          orderedNewPhotos.map((photo) => photo.file),
          removed,
          cover,
          imageOrder,
        );
        onSaved("Project updated.");
      }

      onClose();
    } catch (err) {
      setError(
        errorMessage(err, "Could not save the project. Check your connection and dashboard permissions."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="dashboard-modal-overlay fixed inset-0 z-50 overflow-y-auto bg-ink/85 px-4 py-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div className="mx-auto w-full max-w-3xl">
        <div className="relative dash-card p-6 md:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="dash-eyebrow mb-2">{project ? "EDIT PROJECT" : "NEW PROJECT"}</p>
              <h2 id="project-form-title" className="font-display text-2xl text-[#142B4A] md:text-3xl">
                {project ? project.title : "Add a project"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="dash-btn-ghost"
              aria-label="Close form"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="project-title" className={labelClass}>
                  PROJECT TITLE *
                </label>
                <input
                  id="project-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                  disabled={saving}
                  placeholder="e.g. Multi-Speciality Hospital"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="project-location" className={labelClass}>
                  LOCATION
                </label>
                <input
                  id="project-location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  disabled={saving}
                  placeholder="City / area"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="project-category" className={labelClass}>
                  CATEGORY
                </label>
                <input
                  id="project-category"
                  list="project-category-options"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={saving}
                  placeholder="e.g. Healthcare"
                  className={inputClass}
                />
                <datalist id="project-category-options">
                  {CATEGORIES.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="project-completion" className={labelClass}>
                  COMPLETION DATE
                </label>
                <input
                  id="project-completion"
                  type="date"
                  value={completionDate}
                  onChange={(event) => setCompletionDate(event.target.value)}
                  disabled={saving}
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="project-description" className={labelClass}>
                  DESCRIPTION
                </label>
                <textarea
                  id="project-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={saving}
                  rows={4}
                  placeholder="Scope, materials, execution notes…"
                  className={`${inputClass} resize-y`}
                />
              </div>

              <div className="md:col-span-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <input
                    type="checkbox"
                    checked={published}
                    onChange={(event) => setPublished(event.target.checked)}
                    disabled={saving}
                    className="mt-0.5 h-4 w-4 accent-[#2563EB]"
                  />
                  <span>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-[#142B4A]">
                      Publish on the public website
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                      Published projects appear automatically in the Projects section. Unpublished
                      projects stay private to the dashboard.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="dash-eyebrow">PROJECT PHOTOS</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Select multiple photos. Choose which one is the cover.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="dash-btn-secondary inline-flex cursor-pointer items-center">
                    Add photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={saving}
                      onChange={(event) => {
                        handleFiles(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                  <label className="dash-btn-secondary inline-flex cursor-pointer items-center">
                    Add without editing
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={saving}
                      onChange={(event) => {
                        handleDirectFiles(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              {visibleOrder.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                    No photos selected
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    JPEG, PNG or WebP · up to 12 MB per photo
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {visibleOrder.map((key) => {
                    const isExisting = key.startsWith("existing:");
                    const image = isExisting
                      ? existing.find((item) => item.id === key.slice("existing:".length))
                      : null;
                    const photo = !isExisting
                      ? newPhotos.find((item) => item.preview === key.slice("new:".length))
                      : null;
                    const selected = coverKey === key && !(isExisting && image?.remove);
                    const removed = Boolean(isExisting && image?.remove);

                    return (
                      <div
                        key={key}
                        draggable
                        onDragStart={() => setDragKey(key)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => {
                          if (dragKey) moveImage(dragKey, key);
                          setDragKey(null);
                        }}
                        onDragEnd={() => setDragKey(null)}
                        className={`relative cursor-move overflow-hidden rounded-xl border-2 ${
                          removed
                            ? "border-red-200 opacity-50"
                            : selected
                              ? "border-[#2563EB]"
                              : "border-slate-200"
                        }`}
                      >
                        {isExisting ? (
                          image?.image_url ? (
                            <img
                              src={image.image_url}
                              alt={image.alt_text ?? "Saved project photo"}
                              className="h-auto w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-24 w-full items-center justify-center bg-slate-100 text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                              No preview
                            </div>
                          )
                        ) : (
                          <img
                            src={photo?.preview}
                            alt="New project photo"
                            className="h-auto w-full object-contain"
                          />
                        )}

                        {!removed && (
                          <label className="absolute left-2 top-2 flex cursor-pointer items-center gap-1 rounded-md bg-white/90 px-1.5 py-1 text-[8px] font-bold uppercase tracking-[0.08em] text-[#142B4A]">
                            <input
                              type="radio"
                              name="cover"
                              checked={selected}
                              onChange={() => setCoverKey(key)}
                              className="h-3 w-3 accent-[#2563EB]"
                            />
                            Cover
                          </label>
                        )}

                        {isExisting ? (
                          <button
                            type="button"
                            onClick={() => toggleExisting(image!.id)}
                            className="absolute bottom-2 right-2 rounded-md bg-white/90 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.08em] text-red-600 transition-colors hover:bg-white"
                          >
                            {removed ? "Undo" : "Remove"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => removeNew(photo!.preview)}
                            className="absolute bottom-2 right-2 rounded-md bg-white/90 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.08em] text-red-600 transition-colors hover:bg-white"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="dash-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className="dash-btn-primary">
                {saving ? "Saving…" : project ? "Save changes" : "Add project"}
              </button>
            </div>
          </form>

          {editorFile && (
            <ImageEditor
              file={editorFile}
              onConfirm={handleEditorConfirm}
              onCancel={handleEditorCancel}
            />
          )}
        </div>
      </div>
    </div>
  );
}
