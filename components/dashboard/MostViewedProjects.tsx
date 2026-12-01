import type { ViewedProject } from "@/lib/supabase/analytics";

export default function MostViewedProjects({
  projects,
  emptyMessage = "Project views will appear here after published projects are seen on the website.",
}: {
  projects: ViewedProject[];
  emptyMessage?: string;
}) {
  if (!projects.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-5 py-8 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          NO PROJECT VIEWS YET
        </p>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  const max = Math.max(1, ...projects.map((project) => project.views));

  return (
    <div className="space-y-3">
      {projects.map((project, index) => (
        <div key={project.project_id}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-medium text-[#142B4A]">
              <span className="mr-2 text-[9px] font-bold tracking-[0.1em] text-[#A97724]">
                {String(index + 1).padStart(2, "0")}
              </span>
              {project.title}
            </p>
            <p className="shrink-0 text-[10px] font-medium tracking-[0.08em] text-slate-500">
              {project.views} view{project.views === 1 ? "" : "s"}
            </p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#2563EB]"
              style={{ width: `${Math.max(4, Math.round((project.views / max) * 100))}%` }}
            />
          </div>
          <p className="mt-1 text-[9px] tracking-[0.08em] text-slate-400">
            {project.unique_views} unique session{project.unique_views === 1 ? "" : "s"}
          </p>
        </div>
      ))}
    </div>
  );
}
