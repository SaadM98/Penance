"use client";

import type { Debt, Forfeit } from "@/lib/types";

export interface ProofSubmitProps {
  forfeit: Forfeit;
  debt: Debt;
  /** Court id, used as the storage folder: proof/<courtId>/<file>. */
  courtId: string;
  /** Called after the Judge's verdict has been applied to the debt, so the parent refetches. */
  onDone: () => void;
}

/** Scaffold: replaced by the proof agent. Photo upload, Judge review, debt reduction. */
export function ProofSubmit({ forfeit }: ProofSubmitProps) {
  return <div aria-label={`Proof for ${forfeit.description}`} />;
}
