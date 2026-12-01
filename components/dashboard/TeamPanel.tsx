"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listProfiles,
  normalizeRole,
  updateProfileRole,
  type DashboardRole,
  type Profile,
} from "@/lib/supabase/profiles";
import { errorMessage } from "@/lib/supabase/errors";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function TeamPanel({ currentUserId }: { currentUserId: string }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProfiles(await listProfiles());
    } catch (err) {
      setError(
        errorMessage(err, "Could not load team members. The owner RLS policy may not be applied yet."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeRole(profile: Profile, role: DashboardRole) {
    setBusyId(profile.id);
    setError(null);
    setNotice(null);
    try {
      await updateProfileRole(profile.id, role);
      setProfiles((previous) =>
        previous.map((item) => (item.id === profile.id ? { ...item, role } : item)),
      );
      setNotice(`${profile.full_name || "Account"} is now ${role}.`);
    } catch (err) {
      setError(errorMessage(err, "Could not update this role."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="team-panel-title">
      <div className="mb-5">
        <p className="dash-eyebrow">OWNER CONTROLS</p>
        <h2 id="team-panel-title" className="mt-1 font-display text-2xl text-[#142B4A] md:text-3xl">
          Team &amp; Access
        </h2>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-500">
          Roles are read from the <span className="font-semibold text-[#142B4A]">profiles</span> table — never from user
          metadata. Create the account in Supabase Authentication, add a matching profile row, then
          assign its role here. Admins can manage projects only; owners can also manage roles.
        </p>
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
          {[0, 1].map((row) => (
            <div key={row} className="dash-card flex animate-pulse items-center gap-4 p-4">
              <div className="h-10 w-10 rounded-full bg-slate-100" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-40 rounded bg-slate-100" />
                <div className="h-2.5 w-24 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#142B4A]">No profiles visible</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500">
            Add a profile row for each owner/admin account in Supabase, then refresh.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {profiles.map((profile) => {
            const role = normalizeRole(profile.role);
            const isSelf = profile.id === currentUserId;
            const busy = busyId === profile.id;

            return (
              <article
                key={profile.id}
                className="dash-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 font-display text-lg text-[#A97724]"
                    aria-hidden
                  >
                    {(profile.full_name || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#142B4A]">
                      {profile.full_name || "Unnamed account"}
                      {isSelf && <span className="ml-2 text-[9px] font-bold uppercase tracking-[0.08em] text-[#A97724]">You</span>}
                    </p>
                    <p className="mt-1 truncate text-[10px] tracking-[0.08em] text-slate-500">
                      {profile.id.slice(0, 8)}… · joined {formatDate(profile.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">Role</span>
                  <select
                    value={role ?? ""}
                    onChange={(event) => {
                      const next = normalizeRole(event.target.value);
                      if (next) void changeRole(profile, next);
                    }}
                    disabled={isSelf || busy}
                    aria-label={`Role for ${profile.full_name || "account"}`}
                    className="dash-input max-w-[150px] py-2 text-[10px] font-semibold uppercase tracking-[0.08em]"
                  >
                    <option value="" disabled>
                      NO ROLE
                    </option>
                    <option value="admin">ADMIN</option>
                    <option value="owner">OWNER</option>
                  </select>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-[10px] leading-relaxed tracking-[0.1em] text-slate-500">
        YOU CANNOT CHANGE YOUR OWN ROLE — ASK ANOTHER OWNER IF NEEDED.
      </p>
    </section>
  );
}
