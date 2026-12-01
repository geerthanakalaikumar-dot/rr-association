"use client";

import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "This email address has not been confirmed yet.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Too many attempts. Please wait a moment and try again.";
  if (m.includes("fetch") || m.includes("network"))
    return "Unable to reach the authentication service. Check your connection and try again.";
  return "Sign in failed. Please check your details and try again.";
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500"
    >
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0F172A] outline-none transition duration-200 placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60";

export default function LoginCard({
  onSignedIn,
  notice,
}: {
  onSignedIn: (session: Session) => void;
  notice?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError(null);
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setError("Enter your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabase();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (authError) {
        setError(friendlyError(authError.message));
        return;
      }

      if (!data.session) {
        setError("Sign in succeeded but no session was returned. Please try again.");
        return;
      }

      setPassword("");
      onSignedIn(data.session);
    } catch {
      setError("Unable to reach the authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white px-7 py-9 shadow-[0_24px_70px_-32px_rgba(15,23,42,0.35)] md:px-9 md:py-10">
      <span className="pointer-events-none absolute left-0 top-0 h-6 w-6 rounded-tl-2xl border-l-2 border-t-2 border-[#D6A64F]/60" aria-hidden />
      <span className="pointer-events-none absolute bottom-0 right-0 h-6 w-6 rounded-br-2xl border-b-2 border-r-2 border-[#D6A64F]/60" aria-hidden />

      <div className="mb-7">
        <div className="mb-4 flex items-center gap-3">
          <span className="h-px w-8 bg-[#2563EB]" aria-hidden />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
            SECURE ACCESS
          </span>
        </div>
        <h1 className="font-display text-3xl leading-tight text-[#142B4A] md:text-4xl">
          Dashboard <span className="text-[#D6A64F]">Sign In</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          Authorised personnel only. Use your RR ASSOCIATES owner or admin account — public sign-up is
          disabled.
        </p>
      </div>

      {notice && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800"
        >
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="space-y-5">
          <div>
            <FieldLabel htmlFor="dashboard-email">EMAIL ADDRESS</FieldLabel>
            <input
              id="dashboard-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="dashboard-password">PASSWORD</FieldLabel>
            <div className="relative">
              <input
                id="dashboard-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                disabled={loading}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-semibold tracking-[0.1em] text-slate-500 transition-colors duration-200 hover:text-[#2563EB] disabled:opacity-60"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-7 w-full rounded-xl bg-[#2563EB] px-5 py-3.5 text-[11px] font-bold tracking-widest2 text-white transition-colors duration-300 hover:bg-[#1D4ED8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "SIGNING IN…" : "SIGN IN"}
        </button>

        <p className="mt-5 text-center text-[10px] leading-relaxed tracking-[0.16em] text-slate-400">
          NO PUBLIC REGISTRATION · OWNER &amp; ADMIN ONLY
        </p>
      </form>
    </div>
  );
}
