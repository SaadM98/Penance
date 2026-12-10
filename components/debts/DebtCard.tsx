"use client";

import { useEffect, useRef, useState } from "react";
import { PleaChat } from "@/components/plea/PleaChat";
import { fireConfetti, formatAmount, memberLabel, tiltFor } from "@/lib/debts-ui";
import type { Debt, Member } from "@/lib/types";
import { ForfeitMenu } from "./ForfeitMenu";

interface DebtCardProps {
  debt: Debt;
  members: Member[];
  me: Member;
  courtId: string;
  onChanged: () => void;
}

export function DebtCard({ debt, members, me, courtId, onChanged }: DebtCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pleading, setPleading] = useState(false);
  const previousStatus = useRef(debt.status);

  const debtor = members.find((m) => m.id === debt.debtor_id);
  const creditor = members.find((m) => m.id === debt.creditor_id);
  const paid = debt.status === "paid";
  const percentLeft = debt.amount > 0 ? Math.min(100, Math.max(0, (debt.remaining / debt.amount) * 100)) : 0;

  // Confetti only when a debt flips to paid while we watch, not on every page load.
  useEffect(() => {
    if (previousStatus.current === "open" && debt.status === "paid") {
      void fireConfetti().catch(() => undefined);
    }
    previousStatus.current = debt.status;
  }, [debt.status]);

  useEffect(() => {
    if (!pleading) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPleading(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pleading]);

  return (
    <article
      className="cartoon-card relative p-5"
      style={{ transform: `rotate(${tiltFor(debt.id)}deg)` }}
      aria-label={`${debt.title}: ${memberLabel(debtor)} owes ${memberLabel(creditor)}`}
    >
      {paid && (
        <span
          aria-label="Paid"
          className="display absolute right-3 top-3 -rotate-12 rounded-lg border-4 border-teal px-3 py-1 text-3xl text-teal"
          style={{ textShadow: "none", WebkitTextStroke: "0" }}
        >
          PAID!
        </span>
      )}
      <h3 className="display pr-24 text-2xl text-tomato">{debt.title}</h3>
      <p className="mt-1 text-lg">
        {memberLabel(debtor)} owes {memberLabel(creditor)}{" "}
        <span className="rounded-lg border-2 border-ink bg-mustard px-2">{formatAmount(debt.amount, debt.unit)}</span>
      </p>

      <div className="mt-3">
        <div
          role="progressbar"
          aria-label="Amount still owed"
          aria-valuemin={0}
          aria-valuemax={debt.amount}
          aria-valuenow={debt.remaining}
          className="h-5 overflow-hidden rounded-full border-4 border-ink bg-white"
        >
          <div className="h-full bg-tomato transition-[width] duration-500" style={{ width: `${percentLeft}%` }} />
        </div>
        <p className="mt-1 text-sm">
          {paid ? "All settled. The court is delighted!" : `${formatAmount(debt.remaining, debt.unit)} left of ${formatAmount(debt.amount, debt.unit)}`}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="cartoon-btn !px-4 !py-1 !text-lg"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? "Hide forfeits" : "Forfeits"}
        </button>
        {!paid && me.id === debt.debtor_id && (
          <button type="button" className="cartoon-btn alt !px-4 !py-1 !text-lg" onClick={() => setPleading(true)}>
            Plead your case
          </button>
        )}
      </div>

      {menuOpen && (
        <ForfeitMenu debt={debt} debtor={debtor} creditor={creditor} me={me} courtId={courtId} onChanged={onChanged} />
      )}

      {pleading && debtor && creditor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Plead your case for ${debt.title}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-3 sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPleading(false);
          }}
        >
          <div className="cartoon-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-4" style={{ transform: "none" }}>
            <PleaChat
              debt={debt}
              debtor={debtor}
              creditor={creditor}
              courtId={courtId}
              onClose={() => setPleading(false)}
              onChanged={onChanged}
            />
          </div>
        </div>
      )}
    </article>
  );
}
