export default function StatusCard({
  eyebrow,
  title,
  message,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  message?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white px-7 py-9 shadow-[0_24px_70px_-32px_rgba(15,23,42,0.35)] md:px-9 md:py-10">
      <span className="pointer-events-none absolute left-0 top-0 h-6 w-6 rounded-tl-2xl border-l-2 border-t-2 border-[#2563EB]/50" aria-hidden />
      <span className="pointer-events-none absolute right-0 top-0 h-6 w-6 rounded-tr-2xl border-r-2 border-t-2 border-[#D6A64F]/50" aria-hidden />
      <span className="pointer-events-none absolute bottom-0 left-0 h-6 w-6 rounded-bl-2xl border-b-2 border-l-2 border-[#D6A64F]/50" aria-hidden />
      <span className="pointer-events-none absolute bottom-0 right-0 h-6 w-6 rounded-br-2xl border-b-2 border-r-2 border-[#2563EB]/50" aria-hidden />

      <div className="mb-5 flex items-center gap-3">
        <span className="h-px w-8 bg-[#2563EB]" aria-hidden />
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
          {eyebrow}
        </span>
      </div>
      <h1 className="font-display text-3xl leading-tight text-[#142B4A] md:text-4xl">{title}</h1>
      {message && <p className="mt-3 text-sm leading-relaxed text-slate-500">{message}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
