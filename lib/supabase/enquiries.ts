import { getSupabase } from "./client";

export type EnquiryStatus = "new" | "read" | "responded" | "closed";

export type Enquiry = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  project_id: string | null;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
};

export const ENQUIRY_STATUSES: EnquiryStatus[] = ["new", "read", "responded", "closed"];

export async function listEnquiries(limit = 200): Promise<Enquiry[]> {
  const { data, error } = await getSupabase()
    .from("enquiries")
    .select("id,name,email,phone,message,project_id,status,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as Enquiry[] | null) ?? [];
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus): Promise<void> {
  const { error } = await getSupabase()
    .from("enquiries")
    .update({ status })
    .eq("id", id);

  if (error) throw error;
}
