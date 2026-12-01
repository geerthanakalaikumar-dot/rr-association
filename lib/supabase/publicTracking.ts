import { getSupabase, isSupabaseConfigured } from "./client";

const VISITOR_KEY = "rr-analytics-session";
const SITE_VISIT_SENT = "rr-analytics-site-visit-sent";
const VIEWED_PREFIX = "rr-analytics-viewed-";

function storageAvailable(): boolean {
  try {
    const key = "__rr_test__";
    window.sessionStorage.setItem(key, "1");
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function trackingAllowed(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { msDoNotTrack?: string };
  const win = window as Window & { doNotTrack?: string };
  const values = [nav.doNotTrack, win.doNotTrack, nav.msDoNotTrack];
  return !values.some((value) => value === "1" || value === "yes");
}

export function getVisitorKey(): string | null {
  if (typeof window === "undefined" || !storageAvailable()) return null;

  try {
    const existing = window.sessionStorage.getItem(VISITOR_KEY);
    if (existing) return existing;

    const key = crypto.randomUUID();
    window.sessionStorage.setItem(VISITOR_KEY, key);
    return key;
  } catch {
    return null;
  }
}

function markOnce(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

export async function recordSiteVisit(): Promise<void> {
  if (!isSupabaseConfigured() || !trackingAllowed()) return;
  if (!markOnce(SITE_VISIT_SENT)) return;

  const visitorKey = getVisitorKey();
  if (!visitorKey) return;

  try {
    await getSupabase().rpc("record_site_visit", { p_visitor_key: visitorKey });
  } catch {
    // Analytics must never block the public website.
  }
}

export async function recordProjectView(projectId: string): Promise<void> {
  if (!isSupabaseConfigured() || !trackingAllowed() || !projectId) return;
  if (!markOnce(`${VIEWED_PREFIX}${projectId}`)) return;

  const visitorKey = getVisitorKey();
  if (!visitorKey) return;

  try {
    await getSupabase().rpc("record_project_view", {
      p_project_id: projectId,
      p_visitor_key: visitorKey,
    });
  } catch {
    // Analytics must never block the public website.
  }
}
