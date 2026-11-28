import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export interface MythSuggestion {
  id: string;
  body: string;
  status: "new" | "shortlisted" | "used" | "dismissed";
  createdAt: string;
}

/** Admin-only: parents' suggestions, newest first. Empty before migration 0119. */
export async function getMythSuggestions(): Promise<MythSuggestion[]> {
  const { data, error } = await createAdminClient()
    .from("myth_suggestions")
    .select("id, body, status, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    body: r.body,
    status: r.status as MythSuggestion["status"],
    createdAt: r.created_at,
  }));
}
