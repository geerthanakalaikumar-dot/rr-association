import type { ActivityEntry } from "@/lib/supabase/analytics";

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

export default function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
  if (!entries.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-5 py-8 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">NO ACTIVITY YET</p>
        <p className="mt-2 text-xs text-slate-500">Project and enquiry activity will appear here.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {entries.map((entry) => (
        <div key={entry.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-relaxed text-[#142B4A]">{entry.summary}</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.08em] text-slate-400">
              {entry.actor_name || "System"} · {formatDateTime(entry.created_at)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
