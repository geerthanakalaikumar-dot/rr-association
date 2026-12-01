export default function MetricCard({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="dash-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</p>
        <span
          className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${accent ? "bg-[#D6A64F]" : "bg-[#2563EB]"}`}
          aria-hidden
        />
      </div>
      <p
        className={`mt-3 text-3xl font-semibold leading-none ${
          accent ? "text-[#A97724]" : "text-[#142B4A]"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{hint}</p>}
    </div>
  );
}
