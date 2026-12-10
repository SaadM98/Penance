"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCourt, ensureAnonSession } from "@/lib/courts";
import type { CourtMode } from "@/lib/types";
import { DEFAULT_EMOJI, errorMessage } from "./emojis";
import { ProfileFields, inputClass } from "./ProfileFields";

const MODES: { value: CourtMode; label: string; blurb: string }[] = [
  { value: "friends", label: "Friends", blurb: "Group debts, roommates, the whole gang" },
  { value: "couple", label: "Couple", blurb: "Two hearts, one Mediator" },
];

export function NewCourtForm() {
  const router = useRouter();
  const nameId = useId();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<CourtMode>("friends");
  const [nickname, setNickname] = useState("");
  const [emoji, setEmoji] = useState<string>(DEFAULT_EMOJI);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await ensureAnonSession();
      const court = await createCourt(name.trim(), mode, nickname.trim(), emoji);
      router.push(`/court/${court.code}`);
    } catch (err) {
      setError(`The bailiff dropped the paperwork! ${errorMessage(err)} Try again?`);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="cartoon-card flex flex-col gap-5 p-6">
      <div>
        <label htmlFor={nameId} className="mb-1 block text-sm uppercase tracking-widest">
          Name your court
        </label>
        <input
          id={nameId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          required
          placeholder="e.g. The Apartment 4B Tribunal"
          className={inputClass}
        />
      </div>

      <fieldset>
        <legend className="mb-1 text-sm uppercase tracking-widest">Who is on trial?</legend>
        <div className="grid grid-cols-2 gap-3">
          {MODES.map((m) => (
            <label
              key={m.value}
              className={`cursor-pointer rounded-xl border-4 border-ink p-3 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-teal ${
                mode === m.value ? "-rotate-1 bg-mustard shadow-[4px_4px_0_var(--ink)]" : "bg-white"
              }`}
            >
              <input
                type="radio"
                name="mode"
                value={m.value}
                checked={mode === m.value}
                onChange={() => setMode(m.value)}
                className="sr-only"
              />
              <span className="display block text-2xl">{m.label}</span>
              <span className="block text-sm leading-snug">{m.blurb}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <ProfileFields nickname={nickname} emoji={emoji} onNickname={setNickname} onEmoji={setEmoji} />

      {error ? (
        <p role="alert" className="rounded-xl border-4 border-ink bg-tomato/15 px-4 py-3">
          {error}
        </p>
      ) : null}

      <button type="submit" className="cartoon-btn disabled:opacity-60" disabled={busy}>
        {busy ? "Building the courtroom..." : "Open the Court"}
      </button>
    </form>
  );
}
