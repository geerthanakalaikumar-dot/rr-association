"use client";

import { useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { DashboardRole } from "@/lib/supabase/profiles";
import AdminOverview from "./AdminOverview";
import OwnerOverview from "./OwnerOverview";
import EnquiriesPanel from "./EnquiriesPanel";

import ProjectManager from "./ProjectManager";
import TeamPanel from "./TeamPanel";
import TimelinePanel from "./TimelinePanel";
import CalendarPanel from "./CalendarPanel";
import DocumentsPanel from "./DocumentsPanel";
import ReportsPanel from "./ReportsPanel";
import WebsitePanel from "./WebsitePanel";
import NotificationBell from "./NotificationBell";
import ConsentToggle from "./ConsentToggle";

type TabId =
  | "overview"
  | "projects"
  | "timeline"
  | "calendar"
  | "documents"
  | "reports"
  | "enquiries"
  | "website"
  | "team";

type IconName =
  | "overview"
  | "projects"
  | "timeline"
  | "calendar"
  | "documents"
  | "reports"
  | "enquiries"
  | "website"
  | "team";

const ICON_PATHS: Record<IconName, string> = {
  overview: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  projects:
    "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M8 7h4M8 11h4M8 15h4M16 9h2a2 2 0 0 1 2 2v10M3 21h18",
  timeline: "M4 6h16M4 12h10M4 18h7M17 11v7M17 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  calendar: "M4 5h16v16H4zM8 3v4M16 3v4M4 10h16",
  documents: "M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  enquiries: "M4 6h16v12H4zM4 7l8 6 8-6",
  website: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18",
  team: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
};

function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

type NavItem = { id: TabId; label: string; icon: IconName };
type NavGroup = { title: string; items: NavItem[] };

const WORKSPACE: NavItem[] = [
  { id: "overview", label: "Overview", icon: "overview" },
  { id: "projects", label: "Projects", icon: "projects" },
  { id: "timeline", label: "Timeline", icon: "timeline" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "documents", label: "Documents", icon: "documents" },
];

const ADMIN_GROUPS: NavGroup[] = [
  { title: "Workspace", items: WORKSPACE },
  {
    title: "Customer",
    items: [
      { id: "enquiries", label: "Enquiries", icon: "enquiries" },
    ],
  },
  { title: "Insights", items: [{ id: "reports", label: "Reports", icon: "reports" }] },
  {
    title: "Administration",
    items: [{ id: "website", label: "Website management", icon: "website" }],
  },
];

const OWNER_GROUPS: NavGroup[] = [
  { title: "Workspace", items: WORKSPACE },
  {
    title: "Customer",
    items: [{ id: "enquiries", label: "Enquiries", icon: "enquiries" }],
  },
  { title: "Insights", items: [{ id: "reports", label: "Reports", icon: "reports" }] },
  { title: "Account", items: [{ id: "team", label: "Team & access", icon: "team" }] },
];

const PAGE_TITLES: Record<TabId, string> = {
  overview: "Overview",
  projects: "Projects",
  timeline: "Project timeline",
  calendar: "Calendar",
  documents: "Documents",
  reports: "Reports",
  enquiries: "Enquiries",
  website: "Website management",
  team: "Team & access",
};

export default function DashboardApp({
  session,
  role,
  fullName,
  analyticsConsent,
  onSignOut,
  signingOut,
}: {
  session: Session;
  role: DashboardRole;
  fullName: string | null;
  analyticsConsent: boolean;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const isOwner = role === "owner";
  const [tab, setTab] = useState<TabId>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);

  const groups = isOwner ? OWNER_GROUPS : ADMIN_GROUPS;
  const allowedTabs = useMemo(
    () => new Set(groups.flatMap((group) => group.items.map((item) => item.id))),
    [groups],
  );

  function navigate(next: string) {
    const candidate = next as TabId;
    if (allowedTabs.has(candidate)) {
      setTab(candidate);
    } else {
      setTab("overview");
    }
    setMobileOpen(false);
  }

  const displayName = fullName || session.user.email?.split("@")[0] || "Team member";
  const initials = displayName.slice(0, 1).toUpperCase();

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-5">
        <a href="/" className="min-w-0">
          <p className="font-display text-base tracking-[0.18em] text-white">
            RR ASSOCIATES
          </p>
          <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            {isOwner ? "Owner workspace" : "Admin workspace"}
          </p>
        </a>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          ✕
        </button>
      </div>

      <div className="px-4 pt-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-[0.12em] ${
            isOwner
              ? "border-[#D6A64F]/40 bg-[#D6A64F]/10 text-[#E8C07A]"
              : "border-blue-400/30 bg-blue-400/10 text-blue-200"
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${isOwner ? "bg-[#D6A64F]" : "bg-blue-400"}`} />
          {isOwner ? "Owner access" : "Admin access"}
        </span>
      </div>

      <nav className="dash-scrollbar mt-4 flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard sections">
        {groups.map((group) => (
          <div key={group.title} className="mb-4">
            <p className="px-3 pb-2 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-500">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                      active
                        ? isOwner
                          ? "bg-white/10 text-white shadow-[inset_3px_0_0_#D6A64F]"
                          : "bg-white/10 text-white shadow-[inset_3px_0_0_#60A5FA]"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon name={item.icon} className={`h-4 w-4 ${active ? "text-white" : "text-slate-400"}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-3">
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${isOwner ? "bg-[#D6A64F] text-[#142B4A]" : "bg-blue-500 text-white"}`}>
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{displayName}</p>
              <p className="truncate text-[10px] text-slate-400">{session.user.email}</p>
            </div>
          </div>
          <div className="mt-3">
            <ConsentToggle initialConsent={analyticsConsent} />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <a href="/" className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 hover:text-white">
            Public site ↗
          </a>
          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-300 transition-colors hover:border-[#D6A64F]/50 hover:text-[#E8C07A] disabled:opacity-50"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="dashboard-app min-h-screen">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-[#142B4A]/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform bg-[#142B4A] transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {nav}
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
                aria-label="Open navigation"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#142B4A]">{PAGE_TITLES[tab]}</p>
                <p className="truncate text-[10px] text-slate-500">
                  {isOwner ? "Owner workspace" : "Admin control centre"} · RR Associates
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-3">
              <NotificationBell onNavigate={navigate} />
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 sm:flex">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${isOwner ? "bg-[#D6A64F] text-[#142B4A]" : "bg-[#2563EB] text-white"}`}>
                  {initials}
                </span>
                <div className="max-w-[150px]">
                  <p className="truncate text-[11px] font-semibold text-[#142B4A]">{displayName}</p>
                  <p className="truncate text-[9px] uppercase tracking-[0.08em] text-slate-500">{role}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 py-5 md:px-6 md:py-7 lg:px-8">
          {tab === "overview" && (isOwner ? <OwnerOverview fullName={fullName} /> : <AdminOverview />)}
          {tab === "projects" && <ProjectManager role={role} userId={session.user.id} />}
          {tab === "timeline" && <TimelinePanel role={role} userId={session.user.id} />}
          {tab === "calendar" && <CalendarPanel role={role} userId={session.user.id} />}
          {tab === "documents" && <DocumentsPanel role={role} userId={session.user.id} />}
          {tab === "reports" && <ReportsPanel role={role} userId={session.user.id} />}
          {tab === "enquiries" && <EnquiriesPanel readOnly={isOwner} />}
          {tab === "website" && !isOwner && <WebsitePanel userId={session.user.id} />}
          {tab === "team" && isOwner && <TeamPanel currentUserId={session.user.id} />}
        </main>
      </div>
    </div>
  );
}
