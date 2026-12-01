"use client";

import { useEffect, useRef, useState } from "react";
import { fetchPublishedPublicProjects, publicCover } from "@/lib/supabase/publicProjects";
import { recordProjectView } from "@/lib/supabase/publicTracking";

type CardData = {
  key: string;
  projectId?: string;
  title: string;
  desc: string;
  tag: string;
  img: string | null;
};

export type LegacyPortfolioProject = CardData & {
  category: string;
  imagePath: string;
};

export const LEGACY_PORTFOLIO: LegacyPortfolioProject[] = [
  { key: "/projects/project-01.jpg", title: "Healthcare Facility", desc: "A multi-storey healthcare facility built with functional spaces, durable construction and quality finishing.", tag: "HEALTHCARE", category: "Healthcare", imagePath: "/projects/project-01.jpg", img: "/projects/project-01.jpg" },
  { key: "/projects/project-02.jpg", title: "Modern Residential Building", desc: "Contemporary residential construction featuring a distinctive elevation, practical planning and detailed exterior finishing.", tag: "RESIDENTIAL", category: "Residential", imagePath: "/projects/project-02.jpg", img: "/projects/project-02.jpg" },
  { key: "/projects/project-03.jpg", title: "Structural Construction", desc: "On-site structural execution focused on strong construction practices, accuracy and quality workmanship.", tag: "SITE EXECUTION", category: "Site Execution", imagePath: "/projects/project-03.jpg", img: "/projects/project-03.jpg" },
  { key: "/projects/project-04.jpg", title: "Interior Design & Finishing", desc: "Professionally executed interiors combining practical planning, clean finishes and thoughtful detailing.", tag: "INTERIORS", category: "Interiors", imagePath: "/projects/project-04.jpg", img: "/projects/project-04.jpg" },
  { key: "/projects/project-05.jpg", title: "Commercial Construction", desc: "Quality commercial construction delivered with coordinated execution, durable materials and attention to detail.", tag: "COMMERCIAL", category: "Commercial", imagePath: "/projects/project-05.jpg", img: "/projects/project-05.jpg" },
  { key: "/projects/project-06.jpg", title: "Renovation & Restoration", desc: "Building renovation work focused on improving functionality, appearance and overall structural quality.", tag: "RENOVATION", category: "Renovation", imagePath: "/projects/project-06.jpg", img: "/projects/project-06.jpg" },
  { key: "/projects/project-07.jpg", title: "Residential Development", desc: "Well-planned residential construction with modern architectural elements and refined finishing.", tag: "RESIDENTIAL", category: "Residential", imagePath: "/projects/project-07.jpg", img: "/projects/project-07.jpg" },
  { key: "/projects/project-08.jpg", title: "Site Execution", desc: "Practical on-site construction work carried out with experienced workmanship and attention to quality.", tag: "SITE EXECUTION", category: "Site Execution", imagePath: "/projects/project-08.jpg", img: "/projects/project-08.jpg" },
];

const PROJECTS = LEGACY_PORTFOLIO;

export function normalizePortfolioTitle(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export default function Projects() {
  const [published, setPublished] = useState<CardData[]>([]);

  useEffect(() => {
    let active = true;

    fetchPublishedPublicProjects()
      .then((projects) => {
        if (!active) return;
        setPublished(
          projects.map((project) => ({
            key: project.id,
            projectId: project.id,
            title: project.title,
            desc: project.description ?? "",
            tag: (project.category || "PROJECT").toUpperCase(),
            img: publicCover(project),
          })),
        );
      })
      .catch(() => {
        // Keep the built-in portfolio if the public query is unavailable.
      });

    return () => {
      active = false;
    };
  }, []);

  const publishedByTitle = new Map(
    published.map((project) => [normalizePortfolioTitle(project.title), project]),
  );
  const legacyTitles = new Set(LEGACY_PORTFOLIO.map((project) => normalizePortfolioTitle(project.title)));

  const cards = [
    ...LEGACY_PORTFOLIO.map((project) => {
      const databaseProject = publishedByTitle.get(normalizePortfolioTitle(project.title));
      if (!databaseProject) return project;
      return {
        key: databaseProject.key,
        projectId: databaseProject.projectId ?? databaseProject.key,
        title: databaseProject.title,
        desc: databaseProject.desc || project.desc,
        tag: databaseProject.tag || project.tag,
        img: databaseProject.img ?? project.img,
      };
    }),
    ...published
      .filter((project) => !legacyTitles.has(normalizePortfolioTitle(project.title)))
      .map((project) => project),
  ];

  return (
    <section id="projects" className="relative py-24 px-6 blueprint-grid">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-3xl mb-14">
          <p className="text-gold text-[11px] tracking-widest2 mb-5">PORTFOLIO</p>
          <h2 className="font-display text-4xl md:text-5xl leading-tight text-cream">OUR PROJECTS</h2>
          <p className="text-fog mt-5 max-w-2xl">Built with precision. Delivered with purpose.</p>
          <div className="w-20 h-px bg-gold mt-8" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-8">
          {cards.map((p, index) => (
            <ProjectCard key={p.key} p={p} eager={index < 2} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Photo({ src, alt, eager = false }: { src: string | null; alt: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full aspect-[16/10] flex items-center justify-center bg-coal border border-line">
        <p className="text-fog text-[10px] tracking-widest2">PROJECT IMAGE — UPLOAD COMING</p>
      </div>
    );
  }

  return (
    <div className={loaded ? "relative w-full overflow-hidden bg-ink" : "relative aspect-[16/10] w-full overflow-hidden bg-ink"}>
      <img
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={loaded
          ? "block h-auto w-full object-contain object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
          : "block aspect-[16/10] w-full object-contain object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"}
      />
    </div>
  );
}

function ProjectCard({ p, eager = false }: { p: CardData; eager?: boolean }) {
  const cardRef = useRef<HTMLElement | null>(null);
  const projectId = p.projectId;

  useEffect(() => {
    if (!projectId || typeof IntersectionObserver === "undefined") return;
    const element = cardRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void recordProjectView(projectId);
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [projectId]);

  return (
    <article
      ref={cardRef}
      className="group border border-line/70 bg-coal/60 overflow-hidden transition-all duration-500 hover:-translate-y-2 hover:border-gold/40"
    >
      <div className="relative overflow-hidden bg-ink border-b border-gold/15">
        <Photo
          src={p.img}
          alt={`${p.title} — ${p.tag} project by RR ASSOCIATES`}
          eager={eager}
        />
        <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/25 transition-colors duration-500 pointer-events-none" />
        <span className="absolute top-4 right-4 text-gold opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all duration-500">
          →
        </span>
      </div>

      <div className="p-6 md:p-7">
        <p className="text-gold text-[10px] tracking-widest2 mb-3">{p.tag}</p>
        <h3 className="font-display text-2xl md:text-3xl mb-3 text-cream">{p.title}</h3>
        {p.desc && <p className="text-fog text-sm leading-relaxed">{p.desc}</p>}
        <div className="mt-6 h-px w-10 bg-gold/40 group-hover:w-16 transition-all duration-500" />
      </div>
    </article>
  );
}
