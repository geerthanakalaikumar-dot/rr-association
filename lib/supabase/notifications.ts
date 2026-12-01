import { getSupabase } from "./client";

export type AppNotification = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  link: string | null;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};

export async function listNotifications(limit = 30): Promise<AppNotification[]> {
  const { data, error } = await getSupabase()
    .from("notifications")
    .select("id,user_id,title,body,link,entity_type,entity_id,read_at,created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as AppNotification[] | null) ?? [];
}

export async function unreadNotificationCount(): Promise<number> {
  const { count, error } = await getSupabase()
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null);

  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await getSupabase()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);

  if (error) throw error;
}

export function notificationTab(entityType: string | null): string {
  if (entityType === "enquiry") return "enquiries";
  if (entityType === "feedback") return "feedback";
  if (entityType === "milestone") return "timeline";
  if (entityType === "document") return "documents";
  if (entityType === "project") return "projects";
  if (entityType === "site_settings") return "website";
  return "overview";
}
