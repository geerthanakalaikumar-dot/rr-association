"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationTab,
  type AppNotification,
} from "@/lib/supabase/notifications";
import { errorMessage } from "@/lib/supabase/errors";

function relativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const seconds = Math.max(1, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export default function NotificationBell({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listNotifications(30));
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Notifications are not available yet. Apply the builders features SQL migration.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const unread = items.filter((item) => !item.read_at).length;

  async function openPanel() {
    const next = !open;
    setOpen(next);
    if (next) await load();
  }

  async function select(item: AppNotification) {
    setOpen(false);
    if (!item.read_at) {
      setBusy(true);
      try {
        await markNotificationRead(item.id);
        setItems((previous) =>
          previous.map((entry) =>
            entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry,
          ),
        );
      } catch {
        // Navigation still works if marking read fails.
      } finally {
        setBusy(false);
      }
    }
    onNavigate(notificationTab(item.entity_type));
  }

  async function markAll() {
    if (busy || unread === 0) return;
    setBusy(true);
    setError(null);
    try {
      await markAllNotificationsRead();
      setItems((previous) =>
        previous.map((entry) => ({ ...entry, read_at: entry.read_at ?? new Date().toISOString() })),
      );
    } catch (err) {
      setError(errorMessage(err, "Could not mark notifications as read."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => void openPanel()}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D6A64F] px-1 text-[9px] font-bold text-[#142B4A]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#142B4A]">Notifications</p>
              <p className="text-[10px] text-slate-500">{unread} unread</p>
            </div>
            <button type="button" onClick={() => void markAll()} disabled={busy || unread === 0} className="text-[10px] font-semibold uppercase tracking-[0.08em] text-blue-700 disabled:opacity-40">
              Mark all read
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 p-4" aria-live="polite">
              {[0, 1, 2].map((row) => (
                <div key={row} className="animate-pulse space-y-2">
                  <div className="h-3 w-36 rounded bg-slate-100" />
                  <div className="h-2.5 w-56 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : error ? (
            <p className="p-4 text-xs leading-relaxed text-red-700" role="alert">
              {error}
            </p>
          ) : items.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold text-[#142B4A]">You’re all caught up</p>
              <p className="mt-1 text-xs text-slate-500">Project, timeline and customer updates will appear here.</p>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void select(item)}
                  className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                    item.read_at ? "bg-white" : "bg-blue-50/50"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.read_at ? "bg-slate-300" : "bg-[#2563EB]"
                    }`}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#142B4A]">{item.title}</span>
                    {item.body && (
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">{item.body}</span>
                    )}
                    <span className="mt-1 block text-[9px] font-medium uppercase tracking-[0.08em] text-slate-400">
                      {relativeTime(item.created_at)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5">
            <button type="button" onClick={() => void load()} className="text-[10px] font-semibold text-slate-500 hover:text-[#142B4A]">
              Refresh
            </button>
            <span className="text-[9px] uppercase tracking-[0.1em] text-slate-400">Private to your account</span>
          </div>
        </div>
      )}
    </div>
  );
}
