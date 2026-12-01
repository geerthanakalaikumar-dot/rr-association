"use client";

import { useState } from "react";
import { setAnalyticsConsent } from "@/lib/supabase/profiles";
import { errorMessage } from "@/lib/supabase/errors";

export default function ConsentToggle({ initialConsent }: { initialConsent: boolean }) {
  const [consent, setConsent] = useState(initialConsent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (saving) return;
    const next = !consent;
    setSaving(true);
    setError(null);

    try {
      await setAnalyticsConsent(next);
      setConsent(next);
    } catch (err) {
      setError(errorMessage(err, "Could not save your analytics preference."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={consent}
          onChange={() => void toggle()}
          disabled={saving}
          className="mt-0.5 h-3.5 w-3.5 accent-[#2563EB]"
        />
        <span>
          <span className="block text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-600">
            SHOW MY NAME IN VISITOR ANALYTICS
          </span>
          <span className="mt-1 block text-[9px] leading-relaxed text-slate-500">
            Optional. Anonymous visits never show your name. You can turn this off at any time.
          </span>
          {error && (
            <span className="mt-1 block text-[9px] text-red-600" role="alert">
              {error}
            </span>
          )}
        </span>
      </label>
    </div>
  );
}
