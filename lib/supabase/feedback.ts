import { getSupabase } from "./client";

export type FeedbackStatus = "new" | "read" | "responded" | "closed";

export type Feedback = {
  id: string;
  name: string | null;
  email: string | null;
  rating: number;
  message: string;
  project_id: string | null;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
};

export const FEEDBACK_STATUSES: FeedbackStatus[] = ["new", "read", "responded", "closed"];

export async function listFeedback(limit = 200): Promise<Feedback[]> {
  const { data, error } = await getSupabase()
    .from("feedback")
    .select("id,name,email,rating,message,project_id,status,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as Feedback[] | null) ?? [];
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  const { error } = await getSupabase()
    .from("feedback")
    .update({ status })
    .eq("id", id);

  if (error) throw error;
}
