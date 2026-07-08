import type { ImportResult } from "@/types/crm";

// Uses the Next.js rewrite defined in next.config.mjs, so the browser
// always talks to same-origin /api/backend/* — no CORS headaches, and the
// real backend URL is only ever known server-side via NEXT_PUBLIC_API_URL.
const BASE = "/api/backend/import";

export async function confirmImport(file: File): Promise<ImportResult> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${BASE}/confirm`, {
    method: "POST",
    body: formData,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data?.error || `Import failed with status ${res.status}`);
  }

  return data as ImportResult;
}
