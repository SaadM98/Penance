import { createClient } from "@/lib/supabase/client";
import { logEvent } from "@/lib/courts";
import type { Debt, Forfeit } from "@/lib/types";

export type Verdict = "approved" | "partial" | "rejected";

const BUCKET = "proof";
const SIGNED_URL_SECONDS = 300;

function fail(action: string, error: { message: string }): never {
  throw new Error(`${action} failed: ${error.message}`);
}

/** Uploads proof to proof/<courtId>/<forfeitId>-<timestamp>.jpg and returns the object path. */
export async function uploadProof(courtId: string, forfeitId: string, blob: Blob): Promise<string> {
  const path = `${courtId}/${forfeitId}-${Date.now()}.jpg`;
  const { error } = await createClient()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) fail("Uploading proof", error);
  return path;
}

/** Short-lived signed URL for display; the bucket is private. Returns null if unavailable. */
export async function getProofUrl(path: string): Promise<string | null> {
  const { data, error } = await createClient().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return error ? null : data.signedUrl;
}

/**
 * Applies the Judge's verdict: updates the forfeit (partial counts as approved with a note),
 * reduces the debt's remaining by awardedValue (floor 0, 'paid' at 0), and logs an event.
 */
export async function applyJudgedAward(
  forfeit: Forfeit,
  debt: Debt,
  awardedValue: number,
  verdict: Verdict,
  judgeComment: string,
  proofPath: string,
): Promise<void> {
  const supabase = createClient();
  const approved = verdict !== "rejected";
  const award = approved && Number.isFinite(awardedValue) ? Math.max(0, awardedValue) : 0;
  const comment = verdict === "partial" ? `Partial credit (${award}): ${judgeComment}` : judgeComment;

  const { error: forfeitError } = await supabase
    .from("forfeits")
    .update({ status: approved ? "approved" : "rejected", proof_url: proofPath, judge_comment: comment })
    .eq("id", forfeit.id);
  if (forfeitError) fail("Saving the verdict", forfeitError);

  if (award > 0) {
    // Read the latest remaining so concurrent forfeits do not clobber each other.
    const { data: fresh, error: readError } = await supabase
      .from("debts")
      .select("remaining")
      .eq("id", debt.id)
      .single();
    if (readError) fail("Reading the debt", readError);
    const remaining = Math.max(0, Number((fresh as { remaining: number }).remaining) - award);
    const { error: debtError } = await supabase
      .from("debts")
      .update({ remaining, status: remaining === 0 ? "paid" : "open" })
      .eq("id", debt.id);
    if (debtError) fail("Updating the debt", debtError);

    const unit = debt.unit === "$" ? "$" : " favour(s)";
    await logEvent(
      debt.court_id,
      remaining === 0 ? "debt_paid" : "forfeit_applied",
      remaining === 0
        ? `"${debt.title}" is settled in full: ${forfeit.description}`
        : `Proof accepted: ${award}${unit} off "${debt.title}" (${remaining} left)`,
    );
    return;
  }
  await logEvent(debt.court_id, "proof_rejected", `The Judge was not convinced by proof for "${forfeit.description}"`);
}
