"use client";

import { useState, type FormEvent } from "react";
import { createDebt } from "@/lib/courts";
import { errorMessage } from "@/lib/debts-ui";
import type { DebtUnit, Member } from "@/lib/types";

interface FileDebtFormProps {
  courtId: string;
  members: Member[];
  me: Member;
  onFiled: () => void;
  onCancel: () => void;
}

const FIELD = "w-full rounded-xl border-4 border-ink bg-white px-3 py-2 text-base";

export function FileDebtForm({ courtId, members, me, onFiled, onCancel }: FileDebtFormProps) {
  const other = members.find((m) => m.id !== me.id);
  const [debtorId, setDebtorId] = useState(me.id);
  const [creditorId, setCreditorId] = useState(other?.id ?? "");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<DebtUnit>("$");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!title.trim()) return setError("Every case needs a title. What happened?");
    if (!(value > 0)) return setError("The amount has to be more than zero, counsel!");
    if (!creditorId) return setError("Pick who is owed. The court needs a second person!");
    if (debtorId === creditorId) return setError("Nobody can owe themselves. Nice try!");
    setBusy(true);
    setError(null);
    try {
      await createDebt({ courtId, debtorId, creditorId, title: title.trim(), amount: value, unit });
      onFiled();
    } catch (err) {
      setError(errorMessage(err, "The clerk dropped the paperwork. Try filing again!"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="cartoon-card grid gap-4 p-5" aria-label="File a new debt">
      <h3 className="display text-3xl text-tomato">File a debt</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Who owes?
          <select className={FIELD} value={debtorId} onChange={(e) => setDebtorId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.nickname}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Who is owed?
          <select className={FIELD} value={creditorId} onChange={(e) => setCreditorId(e.target.value)}>
            <option value="">Pick someone...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.nickname}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        What for?
        <input
          className={FIELD}
          value={title}
          maxLength={80}
          placeholder="Stole the last dumpling"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          {unit === "$" ? "How much?" : "How many (weeks, hours, rounds...)?"}
          <input
            className={FIELD}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={amount}
            placeholder={unit === "$" ? "12" : "3"}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <fieldset className="grid gap-1 text-sm">
          <legend className="mb-1">Paid in</legend>
          <div className="flex gap-2" role="radiogroup" aria-label="Unit">
            {(["$", "favour"] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => setUnit(u)}
                className={`flex-1 rounded-xl border-4 border-ink px-3 py-2 ${unit === u ? "bg-mustard" : "bg-white"}`}
              >
                {u === "$" ? "$ Cash" : "Favours"}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl border-4 border-ink bg-tomato/20 px-3 py-2">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="cartoon-btn" disabled={busy}>
          {busy ? "Filing..." : "File it!"}
        </button>
        <button type="button" className="cartoon-btn alt" onClick={onCancel}>
          Never mind
        </button>
      </div>
    </form>
  );
}
