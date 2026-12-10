import { createClient } from "@/lib/supabase/client";
import type { JudgeMood } from "@/components/Judge";
import type { Debt, DebtUnit, Forfeit } from "@/lib/types";

export interface SentenceResult {
  mood: JudgeMood;
  message: string;
  forfeits: { description: string; value: number }[];
}

export interface SentenceRequest {
  debtTitle: string;
  amount: number;
  unit: DebtUnit;
  debtorName: string;
  creditorName: string;
}

/** Lists forfeits for one debt, oldest first. */
export async function listForfeits(debtId: string): Promise<Forfeit[]> {
  const { data, error } = await createClient()
    .from("forfeits")
    .select("*")
    .eq("debt_id", debtId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Listing forfeits failed: ${error.message}`);
  return (data ?? []) as Forfeit[];
}

/** Asks the Judge for a sentence. Throws an Error whose message is safe to show the user. */
export async function requestSentence(input: SentenceRequest): Promise<SentenceResult> {
  let res: Response;
  try {
    res = await fetch("/api/judge/sentence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error("The Judge's phone line is down. Check your connection and try again!");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "message" in body && typeof body.message === "string"
        ? body.message
        : "The Judge choked on a donut. Try again in a moment!";
    throw new Error(message);
  }
  const result = body as SentenceResult | null;
  if (!result || !Array.isArray(result.forfeits) || typeof result.message !== "string") {
    throw new Error("The Judge mumbled something unintelligible. Try again!");
  }
  return result;
}

export function formatAmount(amount: number, unit: DebtUnit): string {
  return unit === "$" ? `$${amount}` : `${amount} ${amount === 1 ? "favour" : "favours"}`;
}

export function memberLabel(member: { nickname: string; emoji: string } | undefined): string {
  return member ? `${member.emoji} ${member.nickname}` : "Someone";
}

/** Small deterministic tilt (degrees) so cards look hand-stuck but don't jump between renders. */
export function tiltFor(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(hash) % 31) - 15) / 10;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Confetti burst; no-op when the user prefers reduced motion. */
export async function fireConfetti(): Promise<void> {
  if (prefersReducedMotion()) return;
  const { default: confetti } = await import("canvas-confetti");
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ["#ee4b2b", "#ffc928", "#19b5a5", "#fffaf0"] });
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function isOpen(debt: Debt): boolean {
  return debt.status === "open";
}
