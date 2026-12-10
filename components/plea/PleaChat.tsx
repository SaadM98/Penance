"use client";

import type { Debt, Member } from "@/lib/types";

export interface PleaChatProps {
  debt: Debt;
  debtor: Member;
  creditor: Member;
  courtId: string;
  onClose: () => void;
  /** Called after a plea outcome has changed the debt, so the parent refetches. */
  onChanged: () => void;
}

/** Scaffold: replaced by the plea agent. Chat with the Judge to lower a sentence. */
export function PleaChat({ debt }: PleaChatProps) {
  return <div aria-label={`Plea for ${debt.title}`} />;
}
