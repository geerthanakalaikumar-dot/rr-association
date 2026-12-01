import { getSupabase } from "./client";

export type MilestoneStatus = "planned" | "in_progress" | "completed" | "blocked";

export type ProjectMilestone = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MilestoneFields = {
  project_id: string;
  title: string;
  description: string;
  status: MilestoneStatus;
  start_date: string;
  due_date: string;
};

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  "planned",
  "in_progress",
  "completed",
  "blocked",
];

export function milestoneStatusLabel(status: MilestoneStatus): string {
  if (status === "in_progress") return "In progress";
  if (status === "completed") return "Completed";
  if (status === "blocked") return "Blocked";
  return "Planned";
}

export function isMilestoneOverdue(milestone: ProjectMilestone): boolean {
  if (milestone.status === "completed" || !milestone.due_date) return false;
  const due = new Date(`${milestone.due_date}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
}

export async function listMilestones(projectId?: string): Promise<ProjectMilestone[]> {
  let query = getSupabase()
    .from("project_milestones")
    .select(
      "id,project_id,title,description,status,start_date,due_date,completed_at,sort_order,created_by,created_at,updated_at",
    )
    .order("sort_order", { ascending: true })
    .order("due_date", { ascending: true, nullsFirst: false });

  if (projectId) query = query.eq("project_id", projectId);

  const { data, error } = await query;
  if (error) throw error;
  return (data as ProjectMilestone[] | null) ?? [];
}

export async function createMilestone(
  fields: MilestoneFields,
  userId: string,
): Promise<void> {
  const { error } = await getSupabase().from("project_milestones").insert({
    project_id: fields.project_id,
    title: fields.title.trim(),
    description: fields.description.trim() || null,
    status: fields.status,
    start_date: fields.start_date || null,
    due_date: fields.due_date || null,
    created_by: userId,
    updated_at: new Date().toISOString(),
  });

  if (error) throw error;
}

export async function updateMilestone(
  id: string,
  fields: MilestoneFields,
): Promise<void> {
  const { error } = await getSupabase()
    .from("project_milestones")
    .update({
      project_id: fields.project_id,
      title: fields.title.trim(),
      description: fields.description.trim() || null,
      status: fields.status,
      start_date: fields.start_date || null,
      due_date: fields.due_date || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteMilestone(id: string): Promise<void> {
  const { error } = await getSupabase().from("project_milestones").delete().eq("id", id);
  if (error) throw error;
}
