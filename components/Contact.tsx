"use client";

import ContactForms from "./ContactForms";
import type { SiteSettings } from "@/lib/supabase/siteSettings";

type ContactSettings = Pick<SiteSettings, "phone" | "email" | "location">;

const FALLBACK: ContactSettings = {
  phone: "9597009498",
  email: "rrassociates19@hotmail.com",
  location: "Tamil Nadu, Salem",
};

function Icon({ i }: { i: number }) {
  const paths = [
    "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
    "M4 6h16v12H4zM4 7l8 6 8-6",
    "M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  ];
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 text-gold" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d={paths[i]} />
    </svg>
  );
}

export default function Contact({ settings }: { settings?: ContactSettings }) {
  const contact = settings ?? FALLBACK;
  const items = [
    {
      label: "CONTACT US",
      value: contact.phone,
      href: `tel:${contact.phone.replace(/[^\d+]/g, "")}`,
    },
    { label: "EMAIL US", value: contact.email, href: `mailto:${contact.email}` },
    { label: "LOCATION", value: contact.location, href: null },
  ];

  return (
    <section id="contact" className="relative py-20 px-6 bg-coal border-t border-line">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-line text-center">
          {items.map((c, i) => (
            <div key={c.label} className="py-6 md:py-2 px-4">
              <div className="flex justify-center mb-4"><Icon i={i} /></div>
              <p className="text-gold text-[10px] tracking-widest2 mb-2">{c.label}</p>
              {c.href ? (
                <a href={c.href} className="text-bone hover:text-gold transition-colors">{c.value}</a>
              ) : (
                <p className="text-bone">{c.value}</p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
          <a
            href="https://www.linkedin.com/in/rajesh-raju-6b8b99192/"
            target="_blank"
            rel="noopener noreferrer"
            className="border border-line/70 bg-coal/60 p-6 text-center min-h-[150px] flex flex-col justify-center transition-colors hover:border-gold/40"
          >
            <div className="flex justify-center mb-4">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-gold" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4" />
              </svg>
            </div>
            <p className="text-gold text-[10px] tracking-widest2">LINKEDIN</p>
          </a>

          <a
            href="https://www.instagram.com/rr_associates19/"
            target="_blank"
            rel="noopener noreferrer"
            className="border border-line/70 bg-coal/60 p-6 text-center min-h-[150px] flex flex-col justify-center transition-colors hover:border-gold/40"
          >
            <div className="flex justify-center mb-4">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-gold" fill="none" stroke="currentColor" strokeWidth="1.4">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17" cy="7" r="1" />
              </svg>
            </div>
            <p className="text-gold text-[10px] tracking-widest2">INSTAGRAM</p>
          </a>
        </div>

        <ContactForms />
      </div>
    </section>
  );
}
