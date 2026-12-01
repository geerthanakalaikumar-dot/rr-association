import { getSupabase } from "./client";
import { removeProjectDocumentFiles } from "./documents";

export const PHOTO_BUCKET = "project-images";
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

export type ProjectImage = {
  id: string;
  project_id: string;
  image_url: string | null;
  storage_path: string | null;
  alt_text: string | null;
  sort_order: number | null;
};

export type Project = {
  id: string;
  title: string;
  slug: string | null;
  location: string | null;
  description: string | null;
  category: string | null;
  completion_date: string | null;
  cover_image_url: string | null;
  is_published: boolean | null;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  sort_order: number | null;
  project_images?: ProjectImage[];
};

export type ProjectFields = {
  title: string;
  location: string;
  description: string;
  category: string;
  completion_date: string;
  is_published: boolean;
};

export type CoverChoice =
  | { kind: "existing"; imageId: string }
  | { kind: "new"; index: number }
  | { kind: "none" };

export type ImageOrderItem =
  | { kind: "existing"; id: string }
  | { kind: "new"; index: number };

type UploadedPhoto = { path: string; url: string; alt: string };

const PROJECT_COLUMNS =
  "id,title,slug,location,description,category,completion_date,cover_image_url,is_published,created_by,created_at,updated_at,sort_order";

const PROJECT_SELECT = `${PROJECT_COLUMNS},project_images(id,project_id,image_url,storage_path,alt_text,sort_order)`;

export function projectCover(project: Project): string | null {
  if (project.cover_image_url) return project.cover_image_url;
  const image = (project.project_images ?? []).find((photo) => photo.image_url);
  return image?.image_url ?? null;
}

export function validatePhotoFiles(files: File[]): string | null {
  for (const file of files) {
    if (!file.type.startsWith("image/")) return `"${file.name}" is not an image file.`;
    if (file.size > MAX_PHOTO_BYTES) return `"${file.name}" is larger than 12 MB.`;
  }
  return null;
}

export function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  return decodeURIComponent(url.slice(index + marker.length).split("?")[0]);
}

function makeSlug(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return `${base || "project"}-${id.slice(0, 6)}`;
}

async function removeStorage(paths: string[]): Promise<void> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return;
  try {
    await getSupabase().storage.from(PHOTO_BUCKET).remove(unique);
  } catch {
    // Storage cleanup is best-effort; the database record is still removed.
  }
}

async function uploadPhotos(projectId: string, files: File[]): Promise<UploadedPhoto[]> {
  if (!files.length) return [];
  const supabase = getSupabase();
  const uploaded: UploadedPhoto[] = [];

  for (const file of files) {
    const safeName =
      file.name
        .toLowerCase()
        .replace(/[^a-z0-9.]+/g, "-")
        .replace(/^-+|-+$/g, "") || "photo.jpg";
    const path = `${projectId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });

    if (error) {
      await removeStorage(uploaded.map((photo) => photo.path));
      throw error;
    }

    const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
    uploaded.push({ path, url: data.publicUrl, alt: file.name });
  }

  return uploaded;
}

function imageRows(projectId: string, photos: UploadedPhoto[], startOrder = 0) {
  return photos.map((photo, index) => ({
    id: crypto.randomUUID(),
    project_id: projectId,
    image_url: photo.url,
    storage_path: photo.path,
    alt_text: photo.alt,
    sort_order: startOrder + index,
  }));
}

export async function fetchPublishedProjects(): Promise<Project[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data as Project[]) ?? [];
}

export async function fetchAllProjects(): Promise<Project[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SELECT)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data as Project[]) ?? [];
}

export async function fetchProjectsForStaff(
  role: "owner" | "admin",
  userId: string,
): Promise<Project[]> {
  const supabase = getSupabase();
  let query = supabase
    .from("projects")
    .select(PROJECT_SELECT)
    .order("created_at", { ascending: false });

  if (role === "owner") {
    query = query.eq("created_by", userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as Project[]) ?? [];
}

export async function createProject(
  fields: ProjectFields,
  files: File[],
  coverIndex: number | null,
  userId: string,
): Promise<void> {
  const supabase = getSupabase();
  const id = crypto.randomUUID();

  // Create the project row first so Storage RLS can verify that the upload
  // folder belongs to a project owned by the authenticated user.
  const { error: projectError } = await supabase.from("projects").insert({
    id,
    title: fields.title.trim(),
    slug: makeSlug(fields.title, id),
    location: fields.location.trim() || null,
    description: fields.description.trim() || null,
    category: fields.category.trim() || null,
    completion_date: fields.completion_date || null,
    cover_image_url: null,
    is_published: fields.is_published,
    created_by: userId,
    sort_order: 0,
    updated_at: new Date().toISOString(),
  });

  if (projectError) {
    throw projectError;
  }

  let uploaded: UploadedPhoto[] = [];

  try {
    uploaded = await uploadPhotos(id, files);

    if (uploaded.length) {
      const { error: imageError } = await supabase
        .from("project_images")
        .insert(imageRows(id, uploaded));

      if (imageError) {
        throw imageError;
      }
    }

    const cover =
      uploaded.length > 0
        ? coverIndex !== null
          ? uploaded[coverIndex] ?? uploaded[0]
          : uploaded[0]
        : null;

    const { error: coverError } = await supabase
      .from("projects")
      .update({
        cover_image_url: cover?.url ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (coverError) {
      throw coverError;
    }
  } catch (error) {
    await removeStorage(uploaded.map((photo) => photo.path));

    const { error: imageCleanupError } = await supabase
      .from("project_images")
      .delete()
      .eq("project_id", id);
    if (imageCleanupError) {
      // Preserve the original upload/insert error; cleanup is best-effort.
    }

    const { error: projectCleanupError } = await supabase
      .from("projects")
      .delete()
      .eq("id", id);
    if (projectCleanupError) {
      // Preserve the original upload/insert error; cleanup is best-effort.
    }

    throw error;
  }
}

export async function updateProject(
  project: Project,
  fields: ProjectFields,
  newFiles: File[],
  removedImages: ProjectImage[],
  cover: CoverChoice,
  imageOrder: ImageOrderItem[] = [],
): Promise<void> {
  const supabase = getSupabase();
  const uploaded = await uploadPhotos(project.id, newFiles);

  if (removedImages.length) {
    await removeStorage(
      removedImages.map((image) => image.storage_path).filter((path): path is string => Boolean(path)),
    );
    const { error } = await supabase
      .from("project_images")
      .delete()
      .in("id", removedImages.map((image) => image.id));
    if (error) throw error;
  }

  const insertedRows: Array<{ id: string }> = [];
  if (uploaded.length) {
    const rows = imageRows(project.id, uploaded, 0);
    const { data, error } = await supabase
      .from("project_images")
      .insert(rows)
      .select("id");
    if (error) throw error;
    insertedRows.push(...((data as Array<{ id: string }> | null) ?? rows.map((row) => ({ id: row.id }))));
  }

  const insertedIds = insertedRows.map((row) => row.id);
  const orderedIds =
    imageOrder.length > 0
      ? imageOrder.map((item) =>
          item.kind === "existing"
            ? item.id
            : insertedIds[item.index] ?? insertedIds[0],
        )
      : [
          ...(project.project_images ?? [])
            .filter((image) => !removedImages.some((removed) => removed.id === image.id))
            .map((image) => image.id),
          ...insertedIds,
        ];

  for (let index = 0; index < orderedIds.length; index += 1) {
    const id = orderedIds[index];
    if (!id) continue;
    const { error } = await supabase
      .from("project_images")
      .update({ sort_order: index })
      .eq("id", id);
    if (error) throw error;
  }

  let coverUrl: string | null = null;
  if (cover.kind === "existing") {
    coverUrl = project.project_images?.find((image) => image.id === cover.imageId)?.image_url ?? null;
  } else if (cover.kind === "new") {
    coverUrl = uploaded[cover.index]?.url ?? uploaded[0]?.url ?? null;
  }

  const { error } = await supabase
    .from("projects")
    .update({
      title: fields.title.trim(),
      slug: project.slug || makeSlug(fields.title, project.id),
      location: fields.location.trim() || null,
      description: fields.description.trim() || null,
      category: fields.category.trim() || null,
      completion_date: fields.completion_date || null,
      cover_image_url: coverUrl,
      is_published: fields.is_published,
      updated_at: new Date().toISOString(),
    })
    .eq("id", project.id);

  if (error) throw error;
}

export async function setProjectPublished(id: string, published: boolean): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("projects")
    .update({ is_published: published, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteProject(project: Project): Promise<void> {
  const supabase = getSupabase();

  const paths = new Set<string>();
  for (const image of project.project_images ?? []) {
    if (image.storage_path) paths.add(image.storage_path);
  }
  const coverPath = storagePathFromUrl(project.cover_image_url);
  if (coverPath) paths.add(coverPath);

  await removeStorage([...paths]);
  await removeProjectDocumentFiles(project.id);

  const { error: imageError } = await supabase
    .from("project_images")
    .delete()
    .eq("project_id", project.id);
  if (imageError) throw imageError;

  const { error } = await supabase.from("projects").delete().eq("id", project.id);
  if (error) throw error;
}
