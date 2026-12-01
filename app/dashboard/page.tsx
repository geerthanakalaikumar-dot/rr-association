"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { getMyProfile, normalizeRole, type DashboardRole } from "@/lib/supabase/profiles";
import LoginCard from "@/components/dashboard/LoginCard";
import StatusCard from "@/components/dashboard/StatusCard";
import DashboardApp from "@/components/dashboard/DashboardApp";

type Gate = "checking" | "signed-out" | "ready" | "unconfigured" | "error";

export default function DashboardPage() {
  const [gate, setGate] = useState<Gate>("checking");
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<DashboardRole | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // 1. Restore / track the Supabase session.
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setGate("unconfigured");
      setBooting(false);
      return;
    }

    const supabase = getSupabase();
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        setBooting(false);
      })
      .catch(() => {
        if (!active) return;
        setGate("signed-out");
        setBooting(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // 2. Authorise strictly through the profiles table (never user_metadata).
  useEffect(() => {
    if (booting) return;
    if (!isSupabaseConfigured()) {
      setGate("unconfigured");
      return;
    }
    if (!session) {
      setRole(null);
      setFullName(null);
      setGate("signed-out");
      return;
    }

    let active = true;
    setGate("checking");

    (async () => {
      try {
        const profile = await getMyProfile();
        if (!active) return;

        const nextRole = normalizeRole(profile?.role);
        if (!nextRole) {
          await getSupabase().auth.signOut();
          if (!active) return;
          setSession(null);
          setRole(null);
          setFullName(null);
          setAnalyticsConsent(false);
          setNotice(
            "This account has no Owner or Admin role in the profiles table. Contact the owner and confirm the profiles RLS policy is applied.",
          );
          setGate("signed-out");
          return;
        }

        setRole(nextRole);
        setFullName(profile?.full_name ?? null);
        setAnalyticsConsent(Boolean(profile?.analytics_consent));
        setGate("ready");
      } catch {
        if (!active) return;
        setGate("error");
      }
    })();

    return () => {
      active = false;
    };
  }, [session, booting, retryKey]);

  function handleSignedIn(nextSession: Session) {
    setNotice(null);
    setGate("checking");
    setSession(nextSession);
  }

  async function handleSignOut() {
    setSigningOut(true);
    setNotice(null);
    try {
      await getSupabase().auth.signOut();
    } catch {
      // Local state is cleared even if the network call fails.
    } finally {
      setSigningOut(false);
      setSession(null);
      setRole(null);
      setFullName(null);
      setAnalyticsConsent(false);
      setGate("signed-out");
    }
  }

  if (gate === "ready" && session && role) {
    return (
      <DashboardApp
        session={session}
        role={role}
        fullName={fullName}
        analyticsConsent={analyticsConsent}
        onSignOut={() => void handleSignOut()}
        signingOut={signingOut}
      />
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#F1F5F9]">
      <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-70" aria-hidden />
      <div
        className="pointer-events-none absolute -top-48 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-blue-500/[0.07] blur-[150px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent"
        aria-hidden
      />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6">
        <Link href="/" className="font-display text-lg tracking-[0.25em] text-[#142B4A] md:text-xl">
          RR ASSOCIATES
        </Link>
        <div className="flex items-center gap-3 md:gap-5">
          {session && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[10px] font-semibold tracking-widest2 text-slate-600 transition-colors duration-300 hover:border-blue-300 hover:text-blue-700 disabled:opacity-60"
            >
              {signingOut ? "SIGNING OUT…" : "SIGN OUT"}
            </button>
          )}
          <Link
            href="/"
            className="text-[10px] font-semibold tracking-widest2 text-slate-500 transition-colors duration-300 hover:text-blue-700"
          >
            BACK TO WEBSITE
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 pb-20 pt-6">
        <div className="w-full max-w-md">
          {gate === "checking" && (
            <StatusCard
              eyebrow="SECURE ACCESS"
              title={
                <>
                  Verifying <span className="text-blue-600">session</span>
                </>
              }
              message="Checking your secure dashboard session…"
            >
              <div className="flex items-center gap-3 text-sm text-slate-500" aria-live="polite">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-600" aria-hidden />
                Please wait…
              </div>
            </StatusCard>
          )}

          {gate === "unconfigured" && (
            <StatusCard
              eyebrow="NOT CONFIGURED"
              title={
                <>
                  Dashboard <span className="text-[#D6A64F]">unavailable</span>
                </>
              }
              message="Secure sign in needs the Supabase environment variables."
            >
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-relaxed text-slate-600">
                Add <span className="font-semibold text-[#142B4A]">NEXT_PUBLIC_SUPABASE_URL</span> and{" "}
                <span className="font-semibold text-[#142B4A]">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> to the
                environment, then redeploy.
              </p>
            </StatusCard>
          )}

          {gate === "error" && (
            <StatusCard
              eyebrow="ACCESS ERROR"
              title={
                <>
                  Could not verify <span className="text-blue-600">role</span>
                </>
              }
              message="Your session is active, but the dashboard could not read your role from the profiles table. Confirm the RLS policies are applied."
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setRetryKey((key) => key + 1)}
                  className="dash-btn-primary flex-1 py-3"
                >
                  TRY AGAIN
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="dash-btn-secondary flex-1 py-3"
                >
                  SIGN OUT
                </button>
              </div>
            </StatusCard>
          )}

          {gate === "signed-out" && <LoginCard onSignedIn={handleSignedIn} notice={notice} />}

          <p className="mt-8 text-center text-[10px] font-medium tracking-widest2 text-slate-400">
            © {new Date().getFullYear()} RR ASSOCIATES
          </p>
        </div>
      </main>
    </div>
  );
}
