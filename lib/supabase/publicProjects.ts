/**
 * Public read-only fetch used by the homepage Projects section.
 * Deliberately avoids importing the Supabase SDK so the public site
 * bundle stays small — it calls the REST endpoint directly with the
 * public anon key (protected by RLS, published rows only).
 */

export type PublicProject = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  cover_image_url: string | null;
  project_images: Array<{ image_url: string | null }> | null;
};

export function publicCover(project: PublicProject): string | null {
  if (project.cover_image_url) return project.cover_image_url;
  const image = (project.project_images ?? []).find((photo) => photo.image_url);
  return image?.image_url ?? null;
}

export async function fetchPublishedPublicProjects(): Promise<PublicProject[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];

  const base = {
    is_published: "eq.true",
    order: "sort_order.asc,created_at.desc",
  };

  const request = (select: string) => {
    const params = new URLSearchParams({ select, ...base });
    return fetch(`${url}/rest/v1/projects?${params.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
  };

  let response = await request(
    "id,title,description,category,cover_image_url,project_images(image_url)",
  );

  // If the images relationship is not exposed, fall back to cover images only.
  if (!response.ok) {
    response = await request("id,title,description,category,cover_image_url");
  }

  if (!response.ok) return [];
  const rows = (await response.json()) as PublicProject[];
  return Array.isArray(rows) ? rows : [];
}
