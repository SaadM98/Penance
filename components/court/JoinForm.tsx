"use client";

import { useId, useState, type FormEvent } from "react";
import { ensureAnonSession, joinCourt } from "@/lib/courts";
import type { Court } from "@/lib/types";
import { DEFAULT_EMOJI, errorMessage } from "./emojis";
import { ProfileFields, inputClass } from "./ProfileFields";

export const CODE_LENGTH = 6;

interface JoinFormProps {
  /** Prefilled code. When `lockCode` is set the code field is read-only. */
  initialCode?: string;
  lockCode?: boolean;
  onJoined: (court: Court) => void;
}

function friendlyJoinError(err: unknown): string {
  const raw = errorMessage(err).toLowerCase();
  if (raw.includes("not found") || raw.includes("no court") || raw.includes("invalid") || raw.includes("code")) {
    return "The court has no record of that code. Check the letters and try again!";
  }
  return `The bailiff tripped over the doorstep! ${errorMessage(err)} Try again?`;
}

export function JoinForm({ initialCode = "", lockCode = false, onJoined }: JoinFormProps) {
  const codeId = useId();
  const [code, setCode] = useState(initialCode.toUpperCase().slice(0, CODE_LENGTH));
  const [nickname, setNickname] = useState("");
  const [emoji, setEmoji] = useState<string>(DEFAULT_EMOJI);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Court codes are ${CODE_LENGTH} characters long. Count again, counselor!`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await ensureAnonSession();
      onJoined(await joinCourt(code, nickname.trim(), emoji));
    } catch (err) {
      setError(friendlyJoinError(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="cartoon-card flex flex-col gap-5 p-6">
      <div>
        <label htmlFor={codeId} className="mb-1 block text-sm uppercase tracking-widest">
          Court code
        </label>
        <input
          id={codeId}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH))}
          readOnly={lockCode}
          required
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="ABC123"
          className={`${inputClass} !text-3xl text-center font-extrabold uppercase tracking-[0.3em] ${lockCode ? "bg-mustard/40" : ""}`}
        />
      </div>

      <ProfileFields nickname={nickname} emoji={emoji} onNickname={setNickname} onEmoji={setEmoji} />

      {error ? (
        <p role="alert" className="rounded-xl border-4 border-ink bg-tomato/15 px-4 py-3">
          {error}
        </p>
      ) : null}

      <button type="submit" className="cartoon-btn alt disabled:opacity-60" disabled={busy}>
        {busy ? "Sneaking in..." : "Enter the Court"}
      </button>
    </form>
  );
}
