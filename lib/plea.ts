import { createClient } from "@/lib/supabase/client";
import type { Debt, Plea, PleaMessage } from "@/lib/types";

/** Max debtor turns per plea before the court's patience is spent. */
export const MAX_PLEA_TURNS = 5;

export type PleaOutcomeType = "granted" | "denied" | "counter";

export interface PleaOutcome {
  type: PleaOutcomeType;
  adjustment: number;
  counterOffer?: string;
}

export interface PleaVerdict {
  mood: string;
  message: string;
  outcome: PleaOutcome;
}

export interface PleaHistoryEntry {
  role: "debtor" | "judge";
  text: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function fail(action: string, error: { message: string }): never {
  throw new Error(`${action} failed: ${error.message}`);
}

/** Asks the Judge to weigh a plea. Throws an Error carrying the Judge's in-voice message. */
export async function askJudge(
  debt: Pick<Debt, "title" | "amount" | "remaining" | "unit">,
  plea: string,
  history: readonly PleaHistoryEntry[],
): Promise<PleaVerdict> {
  let res: Response;
  try {
    res = await fetch("/api/judge/plea", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        debtTitle: debt.title,
        amount: debt.amount,
        remaining: debt.remaining,
        unit: debt.unit,
        plea,
        history: history.slice(-8),
      }),
    });
  } catch {
    throw new Error("The Judge's line went dead. Check your connection and plead again!");
  }
  const body = (await res.json().catch(() => null)) as (Partial<PleaVerdict> & { message?: string }) | null;
  if (!res.ok || !body || !body.outcome) {
    throw new Error(body?.message ?? "The Judge dropped his gavel in confusion. Try again in a moment!");
  }
  return body as PleaVerdict;
}

/** Stores a new plea conversation row. */
export async function createPlea(debtId: string, messages: readonly PleaMessage[]): Promise<Plea> {
  const { data, error } = await createClient()
    .from("pleas")
    .insert({ debt_id: debtId, messages })
    .select("*")
    .single();
  if (error) fail("Filing the plea", error);
  return data as Plea;
}

/** Updates the stored conversation and its latest outcome. */
export async function savePlea(
  pleaId: string,
  messages: readonly PleaMessage[],
  outcome: PleaOutcome | null,
): Promise<void> {
  const { error } = await createClient().from("pleas").update({ messages, outcome }).eq("id", pleaId);
  if (error) fail("Saving the plea", error);
}

/** Reduces a debt by `adjustment` (never below 0; paid at 0). Returns the updated debt. */
export async function applyPleaAdjustment(debt: Debt, adjustment: number): Promise<Debt> {
  const remaining = Math.max(0, round2(debt.remaining - Math.max(0, adjustment)));
  const status = remaining === 0 ? "paid" : debt.status;
  const { data, error } = await createClient()
    .from("debts")
    .update({ remaining, status })
    .eq("id", debt.id)
    .select("*")
    .single();
  if (error) fail("Reducing the debt", error);
  return data as Debt;
}
