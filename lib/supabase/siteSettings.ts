import { getSupabase } from "./client";

export type SiteSettings = {
  id: boolean;
  company_name: string;
  tagline: string;
  phone: string;
  email: string;
  location: string;
  hero_eyebrow: string;
  hero_line1: string;
  hero_line2: string;
  hero_accent: string;
  hero_subtitle: string;
  about_intro: string;
  footer_tagline: string;
  updated_at: string | null;
  updated_by: string | null;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: true,
  company_name: "RR ASSOCIATES",
  tagline: "STRONGER STRUCTURES • BRIGHTER FUTURES",
  phone: "9597009498",
  email: "rrassociates19@hotmail.com",
  location: "Tamil Nadu, Salem",
  hero_eyebrow: "BUILDING A BETTER TOMORROW",
  hero_line1: "QUALITY",
  hero_line2: "CONSTRUCTION",
  hero_accent: "SOLUTIONS",
  hero_subtitle:
    "Turning your vision into lasting structures with trust, precision and excellence.",
  about_intro:
    "RR ASSOCIATES is a construction and interior firm led by Rajesh Raju, with more than 9 years of experience in the construction field and 30+ completed projects including residential buildings, apartments and hospitals.",
  footer_tagline: "STRONGER STRUCTURES • BRIGHTER FUTURES",
  updated_at: null,
  updated_by: null,
};

const SETTING_FIELDS = [
  "id",
  "company_name",
  "tagline",
  "phone",
  "email",
  "location",
  "hero_eyebrow",
  "hero_line1",
  "hero_line2",
  "hero_accent",
  "hero_subtitle",
  "about_intro",
  "footer_tagline",
  "updated_at",
  "updated_by",
].join(",");

function mergeSettings(row: Partial<SiteSettings> | null | undefined): SiteSettings {
  if (!row) return DEFAULT_SITE_SETTINGS;
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...row,
    id: true,
  };
}

export async function fetchPublicSiteSettings(): Promise<SiteSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return DEFAULT_SITE_SETTINGS;

  try {
    const params = new URLSearchParams({
      select: SETTING_FIELDS,
      id: "eq.true",
      limit: "1",
    });
    const response = await fetch(`${url}/rest/v1/site_settings?${params.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 60 },
    });

    if (!response.ok) return DEFAULT_SITE_SETTINGS;
    const rows = (await response.json()) as Partial<SiteSettings>[];
    return mergeSettings(Array.isArray(rows) ? rows[0] : null);
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await getSupabase()
    .from("site_settings")
    .select(SETTING_FIELDS)
    .eq("id", true)
    .maybeSingle();

  if (error) throw error;
  return mergeSettings(data as Partial<SiteSettings> | null);
}

export async function updateSiteSettings(
  input: Omit<SiteSettings, "id" | "updated_at" | "updated_by">,
  userId: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from("site_settings")
    .update({
      ...input,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);

  if (error) throw error;
}
