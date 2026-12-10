import { createClient } from "./supabase/client";
import { logEvent } from "./courts";
import type { Mood, MediateOutput } from "./judge-schemas";
import type { Ruling } from "./types";

export const MAX_STORY_CHARS = 1500;
export const MAX_NAME_CHARS = 60;

export interface Side {
  name: string;
  story: string;
}

export interface StoredRuling {
  id: string;
  createdAt: string;
  sideA: Side;
  sideB: Side;
  summary: string;
  settlement: { who: string; task: string }[];
  mood: Mood;
  message: string;
}

export class MediateError extends Error {}

/** Calls the Judge. Throws MediateError with a friendly in-voice message on failure. */
export async function requestMediation(sideA: Side, sideB: Side): Promise<MediateOutput> {
  let res: Response;
  try {
    res = await fetch("/api/judge/mediate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sideA, sideB }),
    });
  } catch {
    throw new MediateError("The Judge's carrier pigeon got lost. Check your connection and try again!");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "message" in body && typeof body.message === "string"
        ? body.message
        : "The Judge dropped their gavel. Please try again in a moment.";
    throw new MediateError(message);
  }
  return body as MediateOutput;
}

function toStored(row: Ruling): StoredRuling | null {
  const r = row.ruling;
  const summary = typeof r.summary === "string" ? r.summary : null;
  const settlement = Array.isArray(r.settlement) ? (r.settlement as StoredRuling["settlement"]) : null;
  if (!summary || !settlement) return null;
  return {
    id: row.id,
    createdAt: row.created_at,
    sideA: row.side_a as unknown as Side,
    sideB: row.side_b as unknown as Side,
    summary,
    settlement,
    mood: (typeof r.mood === "string" ? r.mood : "talking") as Mood,
    message: typeof r.message === "string" ? r.message : "",
  };
}

export async function saveRuling(
  courtId: string,
  sideA: Side,
  sideB: Side,
  output: MediateOutput,
): Promise<StoredRuling> {
  const { data, error } = await createClient()
    .from("rulings")
    .insert({
      court_id: courtId,
      side_a: sideA,
      side_b: sideB,
      ruling: { ...output.ruling, mood: output.mood, message: output.message },
    })
    .select("*")
    .single();
  if (error) throw new MediateError(`The clerk couldn't file the ruling: ${error.message}`);
  const stored = toStored(data as Ruling);
  if (!stored) throw new MediateError("The clerk filed the ruling upside down. Please try again.");
  await logEvent(courtId, "ruling", "The Judge ruled on a dispute");
  return stored;
}

export async function listRulings(courtId: string): Promise<StoredRuling[]> {
  const { data, error } = await createClient()
    .from("rulings")
    .select("*")
    .eq("court_id", courtId)
    .order("created_at", { ascending: false });
  if (error) throw new MediateError(`The archives are jammed: ${error.message}`);
  return ((data ?? []) as Ruling[]).map(toStored).filter((r): r is StoredRuling => r !== null);
}

export function rulingToText(r: Pick<StoredRuling, "sideA" | "sideB" | "summary" | "settlement">): string {
  const lines = r.settlement.map((s, i) => `${i + 1}. ${s.who}: ${s.task}`);
  return [
    "PENANCE COURT - OFFICIAL RULING",
    `${r.sideA.name} & ${r.sideB.name}`,
    "",
    r.summary,
    "",
    "Settlement:",
    ...lines,
  ].join("\n");
}
