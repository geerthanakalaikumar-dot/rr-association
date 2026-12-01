import { getSupabase } from "./client";

export type DashboardRole = "owner" | "admin";

export type Profile = {
  id: string;
  role: string | null;
  full_name: string | null;
  analytics_consent: boolean | null;
  created_at: string | null;
};

const PROFILE_COLUMNS = "id,role,full_name,analytics_consent,created_at";
const LEGACY_PROFILE_COLUMNS = "id,role,full_name,created_at";

/** Roles are stored in the profiles table — never in user_metadata. */
export function normalizeRole(value: unknown): DashboardRole | null {
  const role = String(value ?? "").trim().toLowerCase();
  return role === "owner" || role === "admin" ? role : null;
}

function missingConsentColumn(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  const message = (error as { message?: unknown }).message;
  return (
    code === "42703" ||
    (typeof message === "string" && message.toLowerCase().includes("analytics_consent"))
  );
}

function normalizeProfile(row: unknown): Profile | null {
  if (!row || typeof row !== "object") return null;
  const value = row as Partial<Profile>;
  return {
    id: String(value.id ?? ""),
    role: value.role ?? null,
    full_name: value.full_name ?? null,
    analytics_consent: Boolean(value.analytics_consent),
    created_at: value.created_at ?? null,
  };
}

export async function getMyProfile(): Promise<Profile | null> {
  const supabase = getSupabase();

  // getUser() validates the session with the auth server, unlike getSession().
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) return null;

  const first = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userData.user.id)
    .maybeSingle();

  if (!first.error) return normalizeProfile(first.data);
  if (!missingConsentColumn(first.error)) throw first.error;

  // Keep the existing dashboard usable if the upgrade SQL has not been applied yet.
  const legacy = await supabase
    .from("profiles")
    .select(LEGACY_PROFILE_COLUMNS)
    .eq("id", userData.user.id)
    .maybeSingle();

  if (legacy.error) throw legacy.error;
  return normalizeProfile(legacy.data);
}

export async function listProfiles(): Promise<Profile[]> {
  const supabase = getSupabase();
  const first = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .order("created_at", { ascending: true });

  if (!first.error) {
    return ((first.data as unknown[] | null) ?? [])
      .map(normalizeProfile)
      .filter((profile): profile is Profile => Boolean(profile));
  }
  if (!missingConsentColumn(first.error)) throw first.error;

  // Keep the existing Team tab usable if the upgrade SQL has not been applied yet.
  const legacy = await supabase
    .from("profiles")
    .select(LEGACY_PROFILE_COLUMNS)
    .order("created_at", { ascending: true });

  if (legacy.error) throw legacy.error;
  return ((legacy.data as unknown[] | null) ?? [])
    .map(normalizeProfile)
    .filter((profile): profile is Profile => Boolean(profile));
}

export async function updateProfileRole(id: string, role: DashboardRole): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
  if (error) throw error;
}

export async function setAnalyticsConsent(consent: boolean): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("set_analytics_consent", { p_consent: consent });
  if (error) throw error;
}
