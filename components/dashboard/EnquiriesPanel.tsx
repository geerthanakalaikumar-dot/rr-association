"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ENQUIRY_STATUSES,
  listEnquiries,
  updateEnquiryStatus,
  type Enquiry,
  type EnquiryStatus,
} from "@/lib/supabase/enquiries";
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

function statusClass(status: EnquiryStatus): string {
  if (status === "new") return "dash-badge-gold";
  if (status === "responded") return "dash-badge-green";
  if (status === "closed") return "";
  return "dash-badge-blue";
}

export default function EnquiriesPanel({ readOnly = false }: { readOnly?: boolean }) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [filter, setFilter] = useState<"all" | EnquiryStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEnquiries(await listEnquiries(250));
    } catch (err) {
      setError(
        errorMessage(err, "Could not load enquiries. Confirm the enquiry read policy has been applied."),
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
    () => (filter === "all" ? enquiries : enquiries.filter((item) => item.status === filter)),
    [enquiries, filter],
  );

  async function changeStatus(enquiry: Enquiry, status: EnquiryStatus) {
    if (status === enquiry.status) return;
    setBusyId(enquiry.id);
    setError(null);
    try {
      await updateEnquiryStatus(enquiry.id, status);
      setEnquiries((previous) =>
        previous.map((item) => (item.id === enquiry.id ? { ...item, status } : item)),
      );
      setNotice(`Enquiry from ${enquiry.name} marked ${status}.`);
    } catch (err) {
      setError(errorMessage(err, "Could not update this enquiry."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="enquiries-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="dash-eyebrow">CUSTOMER ENQUIRIES</p>
          <h2 id="enquiries-title" className="mt-1 font-display text-2xl text-[#142B4A] md:text-3xl">
            Enquiries
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            {readOnly
              ? "Read-only view of customer enquiries. Contact details and messages are shown where available."
              : "Contact details are visible to Admin only. Update the status as each enquiry is handled."}
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter enquiries">
        {(["all", ...ENQUIRY_STATUSES] as const).map((value) => (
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
                ? enquiries.length
                : enquiries.filter((item) => item.status === value).length}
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
              <div className="h-3 w-40 rounded bg-slate-100" />
              <div className="mt-3 h-2.5 w-2/3 rounded bg-slate-100" />
              <div className="mt-2 h-2.5 w-1/2 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No enquiries in this view</p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
            New messages from the public contact form will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enquiry) => {
            const busy = busyId === enquiry.id;
            return (
              <article key={enquiry.id} className="dash-card p-4 md:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl text-[#142B4A]">{enquiry.name}</h3>
                      <span className={`dash-badge ${statusClass(enquiry.status)}`}>
                        {enquiry.status}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-medium tracking-[0.06em] text-slate-500">
                      <a href={`mailto:${enquiry.email}`} className="hover:text-blue-700">
                        {enquiry.email}
                      </a>
                      {enquiry.phone && (
                        <a href={`tel:${enquiry.phone}`} className="hover:text-blue-700">
                          {enquiry.phone}
                        </a>
                      )}
                      {enquiry.project_id && <span>Project ref: {enquiry.project_id}</span>}
                      <span>{formatDateTime(enquiry.created_at)}</span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                      {enquiry.message}
                    </p>
                  </div>

                  {!readOnly && (
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">Status</span>
                      <select
                        value={enquiry.status}
                        onChange={(event) =>
                          void changeStatus(enquiry, event.target.value as EnquiryStatus)
                        }
                        disabled={busy}
                        aria-label={`Status for enquiry from ${enquiry.name}`}
                        className="dash-input max-w-[150px] py-2 text-[10px] font-semibold uppercase tracking-[0.08em]"
                      >
                        {ENQUIRY_STATUSES.map((status) => (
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
