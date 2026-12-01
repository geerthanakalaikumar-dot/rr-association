"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FEEDBACK_STATUSES,
  listFeedback,
  updateFeedbackStatus,
  type Feedback,
  type FeedbackStatus,
} from "@/lib/supabase/feedback";
import { errorMessage } from "@/lib/supabase/errors";

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: FeedbackStatus): string {
  if (status === "new") return "dash-badge-gold";
  if (status === "responded") return "dash-badge-green";
  if (status === "closed") return "";
  return "dash-badge-blue";
}

export default function FeedbackPanel({ readOnly = false }: { readOnly?: boolean }) {
  const [items, setItems] = useState<Feedback[]>([]);
  const [filter, setFilter] = useState<"all" | FeedbackStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listFeedback(250));
    } catch (err) {
      setError(
        errorMessage(err, "Could not load feedback. Confirm the feedback read policy has been applied."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.status === filter)),
    [items, filter],
  );

  async function changeStatus(item: Feedback, status: FeedbackStatus) {
    if (status === item.status) return;
    setBusyId(item.id);
    setError(null);
    try {
      await updateFeedbackStatus(item.id, status);
      setItems((previous) =>
        previous.map((entry) => (entry.id === item.id ? { ...entry, status } : entry)),
      );
      setNotice(`Feedback marked ${status}.`);
    } catch (err) {
      setError(errorMessage(err, "Could not update this feedback."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="feedback-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="dash-eyebrow">CUSTOMER FEEDBACK</p>
          <h2 id="feedback-title" className="mt-1 font-display text-2xl text-[#142B4A] md:text-3xl">
            Feedback
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            {readOnly
              ? "Read-only view of ratings and comments submitted from the public website. Submitter details appear where provided."
              : "Ratings and comments submitted from the public website. Contact details are Admin-only."}
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter feedback">
        {(["all", ...FEEDBACK_STATUSES] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.08em] transition-colors ${
              filter === value
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 text-slate-500 hover:border-blue-200 hover:text-blue-700"
            }`}
          >
            {value}
            <span className="ml-2 text-slate-400">
              {value === "all"
                ? items.length
                : items.filter((item) => item.status === value).length}
            </span>
          </button>
        ))}
      </div>

      {notice && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" aria-live="polite">
          {notice}
        </p>
      )}

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
          <button type="button" onClick={() => void load()} className="dash-btn-ghost text-red-700">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-live="polite">
          {[0, 1, 2].map((row) => (
            <div key={row} className="dash-card animate-pulse p-4">
              <div className="h-3 w-36 rounded bg-slate-100" />
              <div className="mt-3 h-2.5 w-24 rounded bg-slate-100" />
              <div className="mt-2 h-2.5 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No feedback in this view</p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
            New ratings and comments from the public feedback form will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const busy = busyId === item.id;
            return (
              <article key={item.id} className="dash-card p-4 md:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl text-[#142B4A]">{item.name || "Anonymous"}</h3>
                      <span className={`dash-badge ${statusClass(item.status)}`}>
                        {item.status}
                      </span>
                    </div>

                    <p className="mt-2 text-base tracking-[0.16em] text-[#D6A64F]" aria-label={`${item.rating} out of 5 stars`}>
                      {"★".repeat(item.rating)}
                      <span className="text-slate-300">{"★".repeat(5 - item.rating)}</span>
                    </p>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-medium tracking-[0.06em] text-slate-500">
                      {item.email && (
                        <a href={`mailto:${item.email}`} className="hover:text-blue-700">
                          {item.email}
                        </a>
                      )}
                      <span>{formatDateTime(item.created_at)}</span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                      {item.message}
                    </p>
                  </div>

                  {!readOnly && (
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">Status</span>
                      <select
                        value={item.status}
                        onChange={(event) =>
                          void changeStatus(item, event.target.value as FeedbackStatus)
                        }
                        disabled={busy}
                        aria-label={`Status for feedback from ${item.name || "anonymous visitor"}`}
                        className="dash-input max-w-[150px] py-2 text-[10px] font-semibold uppercase tracking-[0.08em]"
                      >
                        {FEEDBACK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
