import { getSupabase } from "./client";

export const DOCUMENT_BUCKET = "project-documents";
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;

export type ProjectDocument = {
  id: string;
  project_id: string;
  name: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
};

export function validateDocumentFile(file: File): string | null {
  if (!file.size) return "The selected file is empty.";
  if (file.size > MAX_DOCUMENT_BYTES) return `"${file.name}" is larger than 25 MB.`;
  return null;
}

export function formatFileSize(value: number | null): string {
  if (!value || value < 0) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export async function listDocuments(projectId?: string): Promise<ProjectDocument[]> {
  let query = getSupabase()
    .from("project_documents")
    .select("id,project_id,name,storage_path,mime_type,size_bytes,uploaded_by,created_at")
    .order("created_at", { ascending: false });

  if (projectId) query = query.eq("project_id", projectId);

  const { data, error } = await query;
  if (error) throw error;
  return (data as ProjectDocument[] | null) ?? [];
}

export async function uploadDocument(
  projectId: string,
  file: File,
  userId: string,
  displayName?: string,
): Promise<void> {
  const problem = validateDocumentFile(file);
  if (problem) throw new Error(problem);

  const supabase = getSupabase();
  const safeName =
    file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "document";
  const path = `${projectId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "application/octet-stream",
    });

  if (uploadError) throw uploadError;

  const { error } = await supabase.from("project_documents").insert({
    project_id: projectId,
    name: (displayName || file.name).trim(),
    storage_path: path,
    mime_type: file.type || null,
    size_bytes: file.size,
    uploaded_by: userId,
  });

  if (error) {
    await supabase.storage.from(DOCUMENT_BUCKET).remove([path]);
    throw error;
  }
}

export async function deleteDocument(document: ProjectDocument): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("project_documents")
    .delete()
    .eq("id", document.id);

  if (error) throw error;

  try {
    await supabase.storage.from(DOCUMENT_BUCKET).remove([document.storage_path]);
  } catch {
    // The metadata row is gone; storage cleanup is best-effort.
  }
}

export async function signedDocumentUrl(document: ProjectDocument): Promise<string> {
  const { data, error } = await getSupabase()
    .storage.from(DOCUMENT_BUCKET)
    .createSignedUrl(document.storage_path, 120);

  if (error) throw error;
  if (!data?.signedUrl) throw new Error("Could not create a secure download link.");
  return data.signedUrl;
}

export async function removeProjectDocumentFiles(projectId: string): Promise<void> {
  try {
    const documents = await listDocuments(projectId);
    if (!documents.length) return;
    await getSupabase()
      .storage.from(DOCUMENT_BUCKET)
      .remove(documents.map((document) => document.storage_path));
  } catch {
    // Best-effort cleanup for older databases where the table is not present.
  }
}
