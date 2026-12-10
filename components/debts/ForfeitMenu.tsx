"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { JudgeSpeech } from "@/components/JudgeSpeech";
import type { JudgeMood } from "@/components/Judge";
import { ProofSubmit } from "@/components/proof/ProofSubmit";
import { addForfeit, applyForfeitToDebt, setForfeitStatus } from "@/lib/courts";
import { errorMessage, formatAmount, listForfeits, memberLabel, requestSentence } from "@/lib/debts-ui";
import type { Debt, Forfeit, Member } from "@/lib/types";

interface ForfeitMenuProps {
  debt: Debt;
  debtor: Member | undefined;
  creditor: Member | undefined;
  me: Member;
  courtId: string;
  /** Called after anything changes the debt so the board refetches. */
  onChanged: () => void;
}

const STATUS_LABEL: Record<Forfeit["status"], string> = {
  offered: "On the menu",
  accepted: "Accepted",
  submitted: "Proof in",
  approved: "Approved",
  rejected: "Rejected",
};

export function ForfeitMenu({ debt, debtor, creditor, me, courtId, onChanged }: ForfeitMenuProps) {
  const [forfeits, setForfeits] = useState<Forfeit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proofFor, setProofFor] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const [adding, setAdding] = useState(false);
  const [sentencing, setSentencing] = useState(false);
  const [judgeMessage, setJudgeMessage] = useState<string | null>(null);
  const [judgeMood, setJudgeMood] = useState<JudgeMood>("neutral");
  const [slam, setSlam] = useState(0);

  const isDebtor = me.id === debt.debtor_id;
  const isCreditor = me.id === debt.creditor_id;
  const open = debt.status === "open";

  const reload = useCallback(async () => {
    try {
      setForfeits(await listForfeits(debt.id));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, "The forfeit menu got lost in the court archives."));
    } finally {
      setLoading(false);
    }
  }, [debt.id]);

  useEffect(() => {
    let cancelled = false;
    listForfeits(debt.id)
      .then((rows) => {
        if (cancelled) return;
        setForfeits(rows);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, "The forfeit menu got lost in the court archives."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // remaining/status: refetch when the parent reports the debt changed.
  }, [debt.id, debt.remaining, debt.status]);

  async function act(id: string, task: () => Promise<unknown>, failure: string) {
    setBusyId(id);
    setError(null);
    try {
      await task();
      await reload();
      onChanged();
    } catch (err) {
      setError(errorMessage(err, failure));
    } finally {
      setBusyId(null);
    }
  }

  const accept = (f: Forfeit) =>
    act(f.id, () => setForfeitStatus(f.id, "accepted"), "Couldn't accept that forfeit. The pen ran dry!");
  const reject = (f: Forfeit) =>
    act(f.id, () => setForfeitStatus(f.id, "rejected"), "Couldn't reject that forfeit. Try again!");
  const approve = (f: Forfeit) =>
    act(
      f.id,
      async () => {
        await setForfeitStatus(f.id, "approved");
        await applyForfeitToDebt(f.id);
      },
      "Couldn't approve that forfeit. The stamp jammed!",
    );

  async function addHuman(e: FormEvent) {
    e.preventDefault();
    const amount = Number(value);
    if (!description.trim()) return setError("Describe the forfeit first, like 'wash the dishes'.");
    if (!(amount > 0)) return setError("Give the forfeit a worth above zero.");
    setAdding(true);
    setError(null);
    try {
      await addForfeit({ debtId: debt.id, description: description.trim(), value: amount, source: "human" });
      setDescription("");
      setValue("");
      await reload();
    } catch (err) {
      setError(errorMessage(err, "Couldn't add that forfeit. The menu is smudged!"));
    } finally {
      setAdding(false);
    }
  }

  async function sentenceMe() {
    setSentencing(true);
    setError(null);
    setJudgeMessage(null);
    try {
      const result = await requestSentence({
        debtTitle: debt.title,
        amount: debt.remaining,
        unit: debt.unit,
        debtorName: debtor?.nickname ?? "the debtor",
        creditorName: creditor?.nickname ?? "the creditor",
      });
      await Promise.all(
        result.forfeits.map((f) =>
          addForfeit({ debtId: debt.id, description: f.description, value: f.value, source: "judge" }),
        ),
      );
      setJudgeMood(result.mood);
      setJudgeMessage(result.message);
      setSlam((n) => n + 1);
      await reload();
    } catch (err) {
      setError(errorMessage(err, "The Judge is on a snack break. Try again!"));
    } finally {
      setSentencing(false);
    }
  }

  return (
    <div className="mt-4 grid gap-4 border-t-4 border-dashed border-ink pt-4">
      {(sentencing || judgeMessage) && (
        <JudgeSpeech message={judgeMessage} mood={judgeMood} thinking={sentencing} slam={slam} size={120} />
      )}

      {open && (
        <button type="button" className="cartoon-btn alt justify-self-start" onClick={sentenceMe} disabled={sentencing}>
          {sentencing ? "Deliberating..." : "Sentence me!"}
        </button>
      )}

      {error ? (
        <p role="alert" className="rounded-xl border-4 border-ink bg-tomato/20 px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm">Unrolling the forfeit menu...</p>
      ) : forfeits.length === 0 ? (
        <p className="text-sm">No forfeits yet. Add one, or let the Judge cook up some.</p>
      ) : (
        <ul className="grid gap-3">
          {forfeits.map((f) => (
            <li key={f.id} className="rounded-xl border-4 border-ink bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p>{f.description}</p>
                  <p className="text-sm opacity-70">
                    Worth {formatAmount(f.value, debt.unit)} · {f.source === "judge" ? "Judge's idea" : "House special"}
                  </p>
                </div>
                <span className="rounded-full border-2 border-ink bg-mustard px-2 py-0.5 text-xs uppercase">
                  {STATUS_LABEL[f.status]}
                </span>
              </div>
              {f.judge_comment ? <p className="mt-2 text-sm italic">Judge says: {f.judge_comment}</p> : null}

              {open && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.status === "offered" && isDebtor && (
                    <button type="button" className="cartoon-btn !px-4 !py-1 !text-lg" disabled={busyId === f.id} onClick={() => accept(f)}>
                      Accept
                    </button>
                  )}
                  {(f.status === "accepted" || f.status === "submitted") && isDebtor && (
                    <button
                      type="button"
                      className="cartoon-btn alt !px-4 !py-1 !text-lg"
                      aria-expanded={proofFor === f.id}
                      onClick={() => setProofFor(proofFor === f.id ? null : f.id)}
                    >
                      Submit proof
                    </button>
                  )}
                  {f.status === "submitted" && isCreditor && (
                    <>
                      <button type="button" className="cartoon-btn !px-4 !py-1 !text-lg" disabled={busyId === f.id} onClick={() => approve(f)}>
                        Approve
                      </button>
                      <button type="button" className="cartoon-btn alt !px-4 !py-1 !text-lg" disabled={busyId === f.id} onClick={() => reject(f)}>
                        Reject
                      </button>
                    </>
                  )}
                </div>
              )}

              {proofFor === f.id && open && (
                <div className="mt-3">
                  <ProofSubmit
                    forfeit={f}
                    debt={debt}
                    courtId={courtId}
                    onDone={() => {
                      setProofFor(null);
                      void reload();
                      onChanged();
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && (
        <form onSubmit={addHuman} className="grid gap-2 sm:grid-cols-[1fr_7rem_auto]" aria-label="Add a forfeit">
          <label className="sr-only" htmlFor={`ff-desc-${debt.id}`}>
            Forfeit description
          </label>
          <input
            id={`ff-desc-${debt.id}`}
            className="rounded-xl border-4 border-ink bg-white px-3 py-2"
            placeholder={`A forfeit ${memberLabel(debtor)} could do...`}
            maxLength={120}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="sr-only" htmlFor={`ff-val-${debt.id}`}>
            Forfeit value
          </label>
          <input
            id={`ff-val-${debt.id}`}
            className="rounded-xl border-4 border-ink bg-white px-3 py-2"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder={debt.unit === "$" ? "$ worth" : "favours"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button type="submit" className="cartoon-btn !px-4 !py-1 !text-lg" disabled={adding}>
            {adding ? "Adding..." : "Add"}
          </button>
        </form>
      )}
    </div>
  );
}
