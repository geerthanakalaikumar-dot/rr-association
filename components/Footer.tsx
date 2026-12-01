import type { SiteSettings } from "@/lib/supabase/siteSettings";

type FooterSettings = Pick<SiteSettings, "company_name" | "footer_tagline">;

export default function Footer({ settings }: { settings?: FooterSettings }) {
  const company = settings?.company_name || "RR ASSOCIATES";

  return (
    <footer className="border-t border-line/70 py-16 px-6 text-center bg-ink">
      <div className="max-w-7xl mx-auto">
        <p className="text-fog text-[11px] tracking-widest2">
          {settings?.footer_tagline || "STRONGER STRUCTURES • BRIGHTER FUTURES"}
        </p>
        <p className="font-display tracking-[0.3em] text-sm mt-6 text-white">
          {company}
        </p>
        <p className="text-fog text-[10px] tracking-widest2 mt-4">CONSTRUCTION & INTERIORS</p>
        <div className="mt-8 h-px w-24 mx-auto bg-gold/30" />
        <p className="text-fog/60 text-[10px] tracking-widest2 mt-8">
          © {new Date().getFullYear()} RR ASSOCIATES. ALL RIGHTS RESERVED.
        </p>
      </div>
    </footer>
  );
}
