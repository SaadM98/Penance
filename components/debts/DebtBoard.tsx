"use client";

import { useCallback, useEffect, useState } from "react";
import { listDebts } from "@/lib/courts";
import { errorMessage } from "@/lib/debts-ui";
import type { Court, Debt, Member } from "@/lib/types";
import { DebtCard } from "./DebtCard";
import { FileDebtForm } from "./FileDebtForm";

export interface DebtBoardProps {
  court: Court;
  members: Member[];
  /** The signed-in user's member row in this court. */
  me: Member;
}

export function DebtBoard({ court, members, me }: DebtBoardProps) {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filing, setFiling] = useState(false);

  const memberKey = members.map((m) => m.id).join(",");

  const refresh = useCallback(async () => {
    try {
      setDebts(await listDebts(court.id));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, "The court ledger fell off the shelf. Try again!"));
    } finally {
      setLoading(false);
    }
  }, [court.id]);

  useEffect(() => {
    let cancelled = false;
    listDebts(court.id)
      .then((rows) => {
        if (cancelled) return;
        setDebts(rows);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, "The court ledger fell off the shelf. Try again!"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // memberKey: refetch when membership changes.
  }, [court.id, memberKey]);

  const open = debts.filter((d) => d.status === "open");
  const paid = debts.filter((d) => d.status === "paid");

  return (
    <section aria-label={`Debts for ${court.name}`} className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-4xl text-tomato">The Docket</h2>
        {!filing && (
          <button type="button" className="cartoon-btn" onClick={() => setFiling(true)} disabled={members.length < 2}>
            File a debt
          </button>
        )}
      </div>
      {members.length < 2 && (
        <p className="text-sm">A court needs two people to argue. Share your court code to invite a friend!</p>
      )}

      {filing && (
        <FileDebtForm
          courtId={court.id}
          members={members}
          me={me}
          onCancel={() => setFiling(false)}
          onFiled={() => {
            setFiling(false);
            void refresh();
          }}
        />
      )}

      {error ? (
        <p role="alert" className="rounded-xl border-4 border-ink bg-tomato/20 px-3 py-2">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p>Dusting off the docket...</p>
      ) : debts.length === 0 ? (
        <p className="cartoon-card bg-white p-5 text-center">No debts on the docket. A suspiciously peaceful court!</p>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {open.map((d) => (
              <DebtCard key={d.id} debt={d} members={members} me={me} courtId={court.id} onChanged={refresh} />
            ))}
          </div>
          {paid.length > 0 && (
            <>
              <h3 className="display text-3xl text-teal">Case closed</h3>
              <div className="grid gap-6 md:grid-cols-2">
                {paid.map((d) => (
                  <DebtCard key={d.id} debt={d} members={members} me={me} courtId={court.id} onChanged={refresh} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
