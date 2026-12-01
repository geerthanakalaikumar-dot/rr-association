import type { VisitorDay } from "@/lib/supabase/analytics";

function shortDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export default function VisitorChart({ data }: { data: VisitorDay[] }) {
  const max = Math.max(1, ...data.map((item) => item.visits));

  if (!data.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          NO VISITOR DATA YET
        </p>
        <p className="mt-2 text-xs text-slate-500">Visits will appear here once the public site is used.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-40 items-end gap-1 border-b border-slate-200 pb-2">
        {data.map((item) => {
          const height = Math.max(3, Math.round((item.visits / max) * 100));
          const peak = item.visits === max;
          return (
            <div key={item.day} className="group relative flex h-full min-w-0 flex-1 items-end">
              <div
                className={`w-full rounded-t-sm transition-colors ${
                  peak ? "bg-[#D6A64F]" : "bg-[#2563EB]/55 group-hover:bg-[#2563EB]"
                }`}
                style={{ height: `${height}%` }}
                title={`${shortDate(item.day)} · ${item.visits} visit${item.visits === 1 ? "" : "s"} · ${item.unique_visitors} unique`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1">
        {data.map((item, index) => (
          <div key={item.day} className="min-w-0 flex-1 text-center">
            {index % 5 === 0 || index === data.length - 1 ? (
              <span className="block truncate text-[8px] font-medium tracking-[0.06em] text-slate-500">
                {shortDate(item.day)}
              </span>
            ) : (
              <span className="block text-[8px] text-transparent">·</span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[9px] font-medium uppercase tracking-[0.08em] text-slate-500">
        <span>Bars = visits</span>
        <span>Max = {max}</span>
        <span>Hover for daily unique sessions</span>
      </div>
    </div>
  );
}
