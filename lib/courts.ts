import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";
import type {
  Court,
  CourtEvent,
  CourtMode,
  Debt,
  Forfeit,
  ForfeitStatus,
  Member,
  NewDebtInput,
  NewForfeitInput,
} from "./types";

function fail(action: string, error: { message: string }): never {
  throw new Error(`${action} failed: ${error.message}`);
}

export async function ensureAnonSession(): Promise<string> {
  const supabase = createClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) fail("Reading session", sessionError);
  if (sessionData.session) return sessionData.session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) fail("Anonymous sign-in (is Anonymous auth enabled in Supabase?)", error);
  if (!data.user) throw new Error("Anonymous sign-in returned no user");
  return data.user.id;
}

export async function createCourt(
  name: string,
  mode: CourtMode,
  nickname: string,
  emoji: string,
): Promise<Court> {
  await ensureAnonSession();
  const supabase = createClient();
  const { data: courtId, error } = await supabase.rpc("create_court", {
    p_name: name,
    p_mode: mode,
    p_nickname: nickname,
    p_emoji: emoji,
  });
  if (error) fail("Creating court", error);
  return getCourtById(courtId as string);
}

export async function joinCourt(code: string, nickname: string, emoji: string): Promise<Court> {
  await ensureAnonSession();
  const supabase = createClient();
  const { data: courtId, error } = await supabase.rpc("join_court", {
    p_code: code,
    p_nickname: nickname,
    p_emoji: emoji,
  });
  if (error) fail("Joining court", error);
  return getCourtById(courtId as string);
}

async function getCourtById(id: string): Promise<Court> {
  const { data, error } = await createClient().from("courts").select("*").eq("id", id).single();
  if (error) fail("Loading court", error);
  return data as Court;
}

/** Returns null when no court with that code is visible to the current user (non-members cannot read courts). */
export async function getCourt(code: string): Promise<Court | null> {
  await ensureAnonSession();
  const { data, error } = await createClient()
    .from("courts")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) fail("Loading court", error);
  return (data as Court | null) ?? null;
}

export async function listMembers(courtId: string): Promise<Member[]> {
  const { data, error } = await createClient()
    .from("members")
    .select("*")
    .eq("court_id", courtId)
    .order("created_at", { ascending: true });
  if (error) fail("Listing members", error);
  return (data ?? []) as Member[];
}

export async function createDebt(input: NewDebtInput): Promise<Debt> {
  if (!(input.amount > 0)) throw new Error("Debt amount must be greater than zero");
  if (input.debtorId === input.creditorId) throw new Error("Debtor and creditor must differ");
  const { data, error } = await createClient()
    .from("debts")
    .insert({
      court_id: input.courtId,
      debtor_id: input.debtorId,
      creditor_id: input.creditorId,
      title: input.title,
      amount: input.amount,
      unit: input.unit,
      remaining: input.amount,
      status: "open",
    })
    .select("*")
    .single();
  if (error) fail("Creating debt", error);
  const debt = data as Debt;
  await logEvent(debt.court_id, "debt_created", `New debt filed: ${debt.title}`);
  return debt;
}

export async function listDebts(courtId: string): Promise<Debt[]> {
  const { data, error } = await createClient()
    .from("debts")
    .select("*")
    .eq("court_id", courtId)
    .order("created_at", { ascending: false });
  if (error) fail("Listing debts", error);
  return (data ?? []) as Debt[];
}

export async function addForfeit(input: NewForfeitInput): Promise<Forfeit> {
  if (!(input.value >= 0)) throw new Error("Forfeit value must be zero or greater");
  const { data, error } = await createClient()
    .from("forfeits")
    .insert({
      debt_id: input.debtId,
      description: input.description,
      value: input.value,
      source: input.source ?? "human",
      status: "offered",
    })
    .select("*")
    .single();
  if (error) fail("Adding forfeit", error);
  return data as Forfeit;
}

export async function setForfeitStatus(
  forfeitId: string,
  status: ForfeitStatus,
  extra: { proofUrl?: string; judgeComment?: string } = {},
): Promise<Forfeit> {
  const patch: Record<string, unknown> = { status };
  if (extra.proofUrl !== undefined) patch.proof_url = extra.proofUrl;
  if (extra.judgeComment !== undefined) patch.judge_comment = extra.judgeComment;
  const { data, error } = await createClient()
    .from("forfeits")
    .update(patch)
    .eq("id", forfeitId)
    .select("*")
    .single();
  if (error) fail("Updating forfeit", error);
  return data as Forfeit;
}

/** Reduces the debt's remaining by the forfeit's value, marks it paid at 0, and logs an event. */
export async function applyForfeitToDebt(forfeitId: string): Promise<Debt> {
  const supabase = createClient();
  const { data: forfeitRow, error: forfeitError } = await supabase
    .from("forfeits")
    .select("*")
    .eq("id", forfeitId)
    .single();
  if (forfeitError) fail("Loading forfeit", forfeitError);
  const forfeit = forfeitRow as Forfeit;

  const { data: debtRow, error: debtError } = await supabase
    .from("debts")
    .select("*")
    .eq("id", forfeit.debt_id)
    .single();
  if (debtError) fail("Loading debt", debtError);
  const debt = debtRow as Debt;

  const remaining = Math.max(0, debt.remaining - forfeit.value);
  const status = remaining === 0 ? "paid" : "open";
  const { data: updated, error: updateError } = await supabase
    .from("debts")
    .update({ remaining, status })
    .eq("id", debt.id)
    .select("*")
    .single();
  if (updateError) fail("Updating debt", updateError);
  const next = updated as Debt;

  const text =
    status === "paid"
      ? `"${debt.title}" is settled in full via forfeit: ${forfeit.description}`
      : `Forfeit worked off ${forfeit.value}${debt.unit === "$" ? "$" : " favour(s)"} of "${debt.title}" (${remaining} left)`;
  await logEvent(debt.court_id, status === "paid" ? "debt_paid" : "forfeit_applied", text);
  return next;
}

export async function logEvent(courtId: string, type: string, text: string): Promise<CourtEvent> {
  const { data, error } = await createClient()
    .from("events")
    .insert({ court_id: courtId, type, text })
    .select("*")
    .single();
  if (error) fail("Logging event", error);
  return data as CourtEvent;
}

/** Subscribes to new events for a court. Returns an unsubscribe function. */
export function subscribeEvents(courtId: string, cb: (event: CourtEvent) => void): () => void {
  const supabase = createClient();
  const channel: RealtimeChannel = supabase
    .channel(`events:${courtId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "events", filter: `court_id=eq.${courtId}` },
      (payload) => cb(payload.new as CourtEvent),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
