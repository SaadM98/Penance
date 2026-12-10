"use client";

import { useId } from "react";
import { COURT_EMOJIS } from "./emojis";

interface ProfileFieldsProps {
  nickname: string;
  emoji: string;
  onNickname: (value: string) => void;
  onEmoji: (value: string) => void;
}

export const inputClass =
  "w-full rounded-xl border-4 border-ink bg-white px-4 py-3 text-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-teal";

/** Nickname input + emoji sticker picker, shared by every court entry form. */
export function ProfileFields({ nickname, emoji, onNickname, onEmoji }: ProfileFieldsProps) {
  const nickId = useId();
  return (
    <>
      <div>
        <label htmlFor={nickId} className="mb-1 block text-sm uppercase tracking-widest">
          Your courtroom nickname
        </label>
        <input
          id={nickId}
          value={nickname}
          onChange={(e) => onNickname(e.target.value)}
          maxLength={20}
          required
          autoComplete="nickname"
          placeholder="e.g. Sir Owes-a-Lot"
          className={inputClass}
        />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm uppercase tracking-widest">Pick your sticker</legend>
        <div className="flex flex-wrap gap-2">
          {COURT_EMOJIS.map((e) => (
            <label
              key={e}
              className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border-4 border-ink text-2xl has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-teal ${
                emoji === e ? "-rotate-6 bg-mustard shadow-[3px_3px_0_var(--ink)]" : "bg-white"
              }`}
            >
              <input
                type="radio"
                name="emoji"
                value={e}
                checked={emoji === e}
                onChange={() => onEmoji(e)}
                className="sr-only"
              />
              <span aria-hidden="true">{e}</span>
              <span className="sr-only">Sticker {e}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
