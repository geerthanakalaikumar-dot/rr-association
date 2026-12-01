"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  updateSiteSettings,
  type SiteSettings,
} from "@/lib/supabase/siteSettings";
import { errorMessage } from "@/lib/supabase/errors";

export default function WebsitePanel({ userId }: { userId: string }) {
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setForm(await fetchSiteSettings());
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Could not load website settings. Confirm the builders features SQL has been applied.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function setField<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setNotice(null);

    if (!form.phone.trim() || !form.email.trim() || !form.location.trim()) {
      setError("Phone, email and location are required for the public contact section.");
      return;
    }

    setSaving(true);
    try {
      const { id: _id, updated_at: _updatedAt, updated_by: _updatedBy, ...input } = form;
      await updateSiteSettings(input, userId);
      setNotice("Website content saved. The public homepage refreshes within about a minute.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not save website content. Admin permission is required."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="website-panel-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dash-eyebrow">WEBSITE MANAGEMENT</p>
          <h2 id="website-panel-title" className="mt-1 text-2xl font-semibold text-[#142B4A] md:text-3xl">
            Public homepage content
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Update the hero, contact details, about introduction and footer without changing the public
            layout or requiring a redeploy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="dash-btn-secondary">
            View website ↗
          </a>
          <button type="button" onClick={() => void load()} disabled={loading} className="dash-btn-secondary">
            {loading ? "Loading…" : "Reload"}
          </button>
        </div>
      </div>

      {notice && (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" aria-live="polite">
          {notice}
        </p>
      )}

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
          <button type="button" onClick={() => void load()} className="dash-btn-ghost text-red-700">
            Retry
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_360px]">
        <form onSubmit={save} className="dash-card p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="dash-eyebrow">CONTENT</p>
              <h3 className="mt-1 text-base font-semibold text-[#142B4A]">Edit public copy</h3>
            </div>
            <span className="dash-badge dash-badge-gold">Admin only</span>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Company</p>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <Field label="Company name">
                  <input
                    value={form.company_name}
                    onChange={(event) => setField("company_name", event.target.value)}
                    maxLength={80}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
                <Field label="Tagline">
                  <input
                    value={form.tagline}
                    onChange={(event) => setField("tagline", event.target.value)}
                    maxLength={120}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Contact</p>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <Field label="Phone">
                  <input
                    value={form.phone}
                    onChange={(event) => setField("phone", event.target.value)}
                    maxLength={40}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setField("email", event.target.value)}
                    maxLength={120}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
                <Field label="Location">
                  <input
                    value={form.location}
                    onChange={(event) => setField("location", event.target.value)}
                    maxLength={120}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Hero</p>
              <div className="mt-2 space-y-4">
                <Field label="Eyebrow">
                  <input
                    value={form.hero_eyebrow}
                    onChange={(event) => setField("hero_eyebrow", event.target.value)}
                    maxLength={100}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Title line 1">
                    <input
                      value={form.hero_line1}
                      onChange={(event) => setField("hero_line1", event.target.value)}
                      maxLength={40}
                      disabled={saving || loading}
                      className="dash-input"
                    />
                  </Field>
                  <Field label="Title line 2">
                    <input
                      value={form.hero_line2}
                      onChange={(event) => setField("hero_line2", event.target.value)}
                      maxLength={40}
                      disabled={saving || loading}
                      className="dash-input"
                    />
                  </Field>
                  <Field label="Gold accent">
                    <input
                      value={form.hero_accent}
                      onChange={(event) => setField("hero_accent", event.target.value)}
                      maxLength={40}
                      disabled={saving || loading}
                      className="dash-input"
                    />
                  </Field>
                </div>
                <Field label="Hero subtitle">
                  <textarea
                    value={form.hero_subtitle}
                    onChange={(event) => setField("hero_subtitle", event.target.value)}
                    rows={2}
                    maxLength={240}
                    disabled={saving || loading}
                    className="dash-input resize-y"
                  />
                </Field>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">About &amp; footer</p>
              <div className="mt-2 space-y-4">
                <Field label="About introduction">
                  <textarea
                    value={form.about_intro}
                    onChange={(event) => setField("about_intro", event.target.value)}
                    rows={4}
                    maxLength={700}
                    disabled={saving || loading}
                    className="dash-input resize-y"
                  />
                </Field>
                <Field label="Footer tagline">
                  <input
                    value={form.footer_tagline}
                    onChange={(event) => setField("footer_tagline", event.target.value)}
                    maxLength={120}
                    disabled={saving || loading}
                    className="dash-input"
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-slate-500">
              {form.updated_at ? `Last saved ${new Date(form.updated_at).toLocaleString("en-GB")}` : "Not saved yet"}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void load()} disabled={saving || loading} className="dash-btn-secondary">
                Reset
              </button>
              <button type="submit" disabled={saving || loading} className="dash-btn-primary">
                {saving ? "Saving…" : "Save website content"}
              </button>
            </div>
          </div>
        </form>

        <aside className="dash-card overflow-hidden">
          <div className="bg-[#142B4A] p-5 text-white">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#D6A64F]">
              {form.hero_eyebrow || "HERO EYEBROW"}
            </p>
            <h3 className="mt-3 font-display text-2xl leading-tight">
              {form.hero_line1 || "TITLE LINE 1"}
              <br />
              {form.hero_line2 || "TITLE LINE 2"}
              <br />
              <span className="text-[#D6A64F]">{form.hero_accent || "ACCENT"}</span>
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              {form.hero_subtitle || "Hero subtitle preview."}
            </p>
            <span className="mt-4 inline-flex rounded-lg border border-[#D6A64F] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#D6A64F]">
              Our projects →
            </span>
          </div>
          <div className="p-5">
            <p className="dash-eyebrow">CONTACT PREVIEW</p>
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <p><span className="font-semibold text-[#142B4A]">Phone:</span> {form.phone || "—"}</p>
              <p><span className="font-semibold text-[#142B4A]">Email:</span> {form.email || "—"}</p>
              <p><span className="font-semibold text-[#142B4A]">Location:</span> {form.location || "—"}</p>
            </div>
            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="text-[10px] leading-relaxed text-slate-500">
                Public visitors can read this content without signing in. Only Admin accounts can save changes.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="dash-label">{label}</span>
      {children}
    </label>
  );
}
