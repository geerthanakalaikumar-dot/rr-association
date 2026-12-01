"use client";

/**
 * Cinematic homepage hero.
 * The REAL hospital photograph is revealed bottom-to-top (mask/clip-path)
 * as the user scrolls — a construction-style reveal. Mouse movement adds
 * only a VERY subtle parallax/perspective shift (no rotation animation,
 * no spinning, no separate 3D viewer).
 */

import { useEffect, useRef, useState } from "react";
import type { SiteSettings } from "@/lib/supabase/siteSettings";

export default function Hero({ settings }: { settings?: SiteSettings }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const blueprintRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const parRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  const hero = settings ?? {
    hero_eyebrow: "BUILDING A BETTER TOMORROW",
    hero_line1: "QUALITY",
    hero_line2: "CONSTRUCTION",
    hero_accent: "SOLUTIONS",
    hero_subtitle: "Turning your vision into lasting structures with trust, precision and excellence.",
  };

  // AUTOMATIC bottom-to-top reveal, ~1.8s, on load. No user interaction.
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      if (clipRef.current) clipRef.current.style.clipPath = "inset(0% 0 0 0)";
      if (imgRef.current) imgRef.current.style.filter = "brightness(1) saturate(1)";
      if (blueprintRef.current) blueprintRef.current.style.opacity = "0";
      if (edgeRef.current) edgeRef.current.style.opacity = "0";
      return;
    }

    const DURATION = 1800; // ms
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / DURATION);
      const p = raw * raw * (3 - 2 * raw); // smoothstep easing
      setProgress(p);

      const reveal = 0.02 + p * 0.98;
      const hiddenTop = (1 - reveal) * 100;
      if (clipRef.current) {
        clipRef.current.style.clipPath = `inset(${hiddenTop}% 0 0 0)`;
        clipRef.current.style.transform = `translateY(${(1 - p) * 18}px)`;
      }
      if (imgRef.current) {
        imgRef.current.style.filter = `brightness(${0.35 + p * 0.65}) saturate(${0.5 + p * 0.5})`;
      }
      if (blueprintRef.current) blueprintRef.current.style.opacity = String(Math.max(0, 1 - p / 0.9));
      if (edgeRef.current) {
        edgeRef.current.style.top = `${hiddenTop}%`;
        edgeRef.current.style.opacity = p > 0.02 && p < 0.98 ? "1" : "0";
      }
      if (raw < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Very subtle mouse parallax — desktop only (no mouse tracking on touch).
  const onMouseMove = (e: React.MouseEvent) => {
    if (typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches) return;
    const el = parRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5; // -0.5 → 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1200px) translateX(${x * 10}px) translateY(${y * 6}px) rotateY(${x * 2.5}deg)`;
  };
  const onMouseLeave = () => {
    if (parRef.current) parRef.current.style.transform = "perspective(1200px) translateX(0) translateY(0) rotateY(0deg)";
  };

  const pct = Math.round(progress * 100);

  return (
    <section ref={wrapperRef} id="home" className="relative min-h-screen bg-ink overflow-hidden">
      <div className="sticky top-0 min-h-screen w-full overflow-hidden" onMouseMove={onMouseMove} onMouseLeave={onMouseLeave}>
        <div className="absolute inset-0 blueprint-grid opacity-60" />

        <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-center gap-8 px-6 py-20 md:grid md:grid-cols-2 md:gap-16 md:items-center md:py-0">
          {/* Copy */}
          <div className="min-w-0 max-w-2xl">
            <p className="text-gold text-[11px] md:text-xs tracking-widest2 mb-5 md:mb-8">
              {hero.hero_eyebrow}
            </p>
            <h1 className="font-display text-[clamp(2rem,9vw,2.5rem)] sm:text-6xl md:text-7xl leading-[1.05] sm:leading-[0.95] tracking-[-0.01em] sm:tracking-normal text-cream break-words">
              {hero.hero_line1}
              <br />
              {hero.hero_line2}
              <br />
              <span className="text-gold">{hero.hero_accent}</span>
            </h1>
            <p className="mt-6 md:mt-8 text-fog text-base md:text-lg max-w-xl leading-relaxed">
              {hero.hero_subtitle}
            </p>
            <div className="mt-8 md:mt-12 flex flex-wrap items-center gap-4">
              <a
                href="#projects"
                className="inline-flex items-center gap-3 px-7 md:px-9 py-4 border border-gold text-gold text-xs tracking-widest2 hover:bg-gold hover:text-ink transition-colors duration-500"
              >
                OUR PROJECTS <span aria-hidden>→</span>
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-3 px-7 md:px-9 py-4 border border-cream/30 text-cream text-xs tracking-widest2 hover:border-gold hover:text-gold transition-colors duration-500"
              >
                CONTACT US
              </a>
            </div>
            <p className="mt-6 md:mt-10 text-[10px] tracking-widest2 text-fog/70">REVEAL PROGRESS — {pct}%</p>
          </div>

          {/* Real hospital photograph, construction reveal */}
          <div ref={parRef} className="relative h-[44vh] sm:h-[52vh] md:h-[72vh] w-full min-w-0 will-change-transform transition-transform duration-200 ease-out">
            {/* blueprint frame visible at the start */}
            <div ref={blueprintRef} className="absolute inset-0 border border-gold/20 bg-[#05070b]" />

            <div ref={clipRef} className="absolute inset-0 overflow-hidden will-change-transform" style={{ clipPath: "inset(98% 0 0 0)" }}>
              <img
                ref={imgRef}
                src="/projects/hospital.jpg"
                alt="Completed healthcare facility by RR ASSOCIATES"
                className="absolute inset-0 h-full w-full object-contain object-center"
              />
            </div>

            {/* moving gold reveal front */}
            <div
              ref={edgeRef}
              className="absolute left-0 right-0 h-px bg-gold/80 transition-opacity duration-300 pointer-events-none"
              style={{ top: "98%", opacity: 0, boxShadow: "0 0 18px rgba(200,161,90,0.7)" }}
            />

            <div className="absolute -inset-3 border border-gold/15 pointer-events-none" />
          </div>
        </div>
      </div>
    </section>
  );
}
