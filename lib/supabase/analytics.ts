import { getSupabase } from "./client";

export type AdminMetrics = {
  total_projects: number;
  owner_uploaded_projects: number;
  total_images: number;
  total_visits: number;
  unique_visitors: number;
  total_project_views: number;
  registered_users: number;
  new_enquiries: number;
  total_feedback: number;
  consented_visitors: number;
};

export type OwnerMetrics = {
  own_projects: number;
  own_published: number;
  own_drafts: number;
  own_images: number;
  own_project_views: number;
  own_unique_views: number;
};

export type WebsiteMetrics = {
  total_visits: number;
  unique_visitors: number;
  total_project_views: number;
};

export type VisitorDay = {
  day: string;
  visits: number;
  unique_visitors: number;
};

export type ViewedProject = {
  project_id: string;
  title: string;
  views: number;
  unique_views: number;
};

export type OwnerProjectCount = {
  owner_id: string;
  owner_name: string | null;
  project_count: number;
  image_count: number;
};

export type ActivityEntry = {
  id: number;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
};

export type ConsentedVisitor = {
  full_name: string;
  last_seen: string;
  visits: number;
};

export async function fetchAdminMetrics(): Promise<AdminMetrics> {
  const { data, error } = await getSupabase().rpc("admin_dashboard_metrics");
  if (error) throw error;
  return (data as AdminMetrics | null) ?? emptyAdminMetrics();
}

export async function fetchAdminVisitorSeries(days = 30): Promise<VisitorDay[]> {
  const { data, error } = await getSupabase().rpc("admin_visitor_series", { p_days: days });
  if (error) throw error;
  return (data as VisitorDay[] | null) ?? [];
}

export async function fetchAdminMostViewedProjects(limit = 5): Promise<ViewedProject[]> {
  const { data, error } = await getSupabase().rpc("admin_most_viewed_projects", { p_limit: limit });
  if (error) throw error;
  return (data as ViewedProject[] | null) ?? [];
}

export async function fetchAdminOwnerProjectCounts(): Promise<OwnerProjectCount[]> {
  const { data, error } = await getSupabase().rpc("admin_owner_project_counts");
  if (error) throw error;
  return (data as OwnerProjectCount[] | null) ?? [];
}

export async function fetchAdminRecentActivity(limit = 10): Promise<ActivityEntry[]> {
  const { data, error } = await getSupabase().rpc("admin_recent_activity", { p_limit: limit });
  if (error) throw error;
  return (data as ActivityEntry[] | null) ?? [];
}

export async function fetchAdminConsentedVisitors(limit = 10): Promise<ConsentedVisitor[]> {
  const { data, error } = await getSupabase().rpc("admin_consented_visitors", { p_limit: limit });
  if (error) throw error;
  return (data as ConsentedVisitor[] | null) ?? [];
}

export async function fetchOwnerMetrics(): Promise<OwnerMetrics> {
  const { data, error } = await getSupabase().rpc("owner_dashboard_metrics");
  if (error) throw error;
  return (data as OwnerMetrics | null) ?? emptyOwnerMetrics();
}

export async function fetchOwnerMostViewedProjects(limit = 5): Promise<ViewedProject[]> {
  const { data, error } = await getSupabase().rpc("owner_most_viewed_projects", { p_limit: limit });
  if (error) throw error;
  return (data as ViewedProject[] | null) ?? [];
}

export async function fetchOwnerWebsiteMetrics(): Promise<WebsiteMetrics> {
  const { data, error } = await getSupabase().rpc("owner_website_metrics");
  if (error) throw error;
  return (data as WebsiteMetrics | null) ?? emptyWebsiteMetrics();
}

export async function fetchOwnerVisitorSeries(days = 30): Promise<VisitorDay[]> {
  const { data, error } = await getSupabase().rpc("owner_visitor_series", { p_days: days });
  if (error) throw error;
  return (data as VisitorDay[] | null) ?? [];
}

export function emptyAdminMetrics(): AdminMetrics {
  return {
    total_projects: 0,
    owner_uploaded_projects: 0,
    total_images: 0,
    total_visits: 0,
    unique_visitors: 0,
    total_project_views: 0,
    registered_users: 0,
    new_enquiries: 0,
    total_feedback: 0,
    consented_visitors: 0,
  };
}

export function emptyOwnerMetrics(): OwnerMetrics {
  return {
    own_projects: 0,
    own_published: 0,
    own_drafts: 0,
    own_images: 0,
    own_project_views: 0,
    own_unique_views: 0,
  };
}

export function emptyWebsiteMetrics(): WebsiteMetrics {
  return {
    total_visits: 0,
    unique_visitors: 0,
    total_project_views: 0,
  };
}
