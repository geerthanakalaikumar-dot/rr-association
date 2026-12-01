"use client";

import { useEffect, useState } from "react";

const LINKS = [
  { href: "#home", label: "HOME" },
  { href: "#about", label: "ABOUT" },
  { href: "#projects", label: "PROJECTS" },
  { href: "#services", label: "SERVICES" },
  { href: "#contact", label: "CONTACT" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled ? "bg-ink/80 backdrop-blur-xl border-b border-gold/15" : "bg-ink/20"
      }`}
    >
      <nav className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-6 py-4">
        <a href="#home" className="shrink-0 whitespace-nowrap font-display text-xl md:text-2xl tracking-[0.25em] text-white">
          RR ASSOCIATES
        </a>

        <div className="hidden md:flex items-center gap-5 lg:gap-8">
          <ul className="flex items-center gap-5 lg:gap-8">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="text-[11px] tracking-widest2 text-fog hover:text-gold transition-colors duration-300"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-4 lg:gap-5 text-[10px] tracking-widest2">
            <a
              href="https://www.linkedin.com/in/rajesh-raju-6b8b99192/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:inline text-fog hover:text-gold transition-colors"
            >
              LINKEDIN
            </a>
            <a
              href="https://www.instagram.com/rr_associates19/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:inline text-fog hover:text-gold transition-colors"
            >
              INSTAGRAM
            </a>
            <a
              href="/dashboard"
              aria-label="Admin and Owner sign in"
              className="group flex h-9 w-9 items-center justify-center rounded-full border border-gold/35 bg-ink/40 text-gold transition-all duration-300 hover:scale-105 hover:border-gold hover:shadow-[0_0_16px_rgba(200,161,90,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
                <defs>
                  <radialGradient id="rrNavbarAvatarHalo" cx="50%" cy="42%" r="62%">
                    <stop offset="0%" stopColor="#e8c07a" stopOpacity="0.95" />
                    <stop offset="58%" stopColor="#c8a15a" stopOpacity="0.78" />
                    <stop offset="100%" stopColor="#7a5a28" stopOpacity="0.58" />
                  </radialGradient>
                  <linearGradient id="rrNavbarAvatarDepth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f131a" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#07090d" stopOpacity="0.48" />
                  </linearGradient>
                </defs>
                <circle cx="24" cy="24" r="22" fill="url(#rrNavbarAvatarHalo)" />
                <circle cx="24" cy="24" r="22" fill="url(#rrNavbarAvatarDepth)" />
                <circle cx="24" cy="18" r="8" fill="#f3e7d3" opacity="0.96" />
                <path d="M11 40c2-8 7-12 13-12s11 4 13 12" fill="#f3e7d3" opacity="0.9" />
                <circle cx="24" cy="24" r="22" fill="none" stroke="#c8a15a" strokeWidth="1.2" opacity="0.72" />
              </svg>
            </a>
          </div>
        </div>

        <button className="md:hidden text-fog" onClick={() => setOpen(!open)} aria-label="Menu">
          <span className="block w-6 h-px bg-current mb-1.5" />
          <span className="block w-6 h-px bg-current" />
        </button>
      </nav>

      {open && (
        <ul className="md:hidden px-6 pb-6 flex flex-col gap-4 bg-ink/90 backdrop-blur-xl">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} onClick={() => setOpen(false)} className="text-xs tracking-widest2 text-fog">
                {l.label}
              </a>
            </li>
          ))}
          <li>
            <a
              href="https://www.linkedin.com/in/rajesh-raju-6b8b99192/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="text-xs tracking-widest2 text-fog hover:text-gold transition-colors"
            >
              LINKEDIN
            </a>
          </li>
          <li>
            <a
              href="https://www.instagram.com/rr_associates19/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="text-xs tracking-widest2 text-fog hover:text-gold transition-colors"
            >
              INSTAGRAM
            </a>
          </li>
          <li>
            <a href="/dashboard" onClick={() => setOpen(false)} className="text-xs tracking-widest2 text-gold">
              SIGN IN
            </a>
          </li>
        </ul>
      )}
    </header>
  );
}
