"use client";

import type { Court, Member } from "@/lib/types";

export interface DebtBoardProps {
  court: Court;
  members: Member[];
  /** The signed-in user's member row in this court. */
  me: Member;
}

/** Scaffold: replaced by the debts agent. Lists debts, filing form, forfeit menu, sentencing. */
export function DebtBoard({ court }: DebtBoardProps) {
  return <section aria-label={`Debts for ${court.name}`} />;
}
