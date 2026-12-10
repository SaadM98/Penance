import { createClient } from "@/lib/supabase/client";
import type { CourtEvent } from "@/lib/types";

/** Most recent events for a court, newest first. */
export async function fetchRecentEvents(courtId: string, limit = 30): Promise<CourtEvent[]> {
  const { data, error } = await createClient()
    .from("events")
    .select("*")
    .eq("court_id", courtId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Loading the docket failed: ${error.message}`);
  return (data ?? []) as CourtEvent[];
}
