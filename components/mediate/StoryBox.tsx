"use client";

import { useId } from "react";
import { MAX_NAME_CHARS, MAX_STORY_CHARS } from "@/lib/mediate";

interface StoryBoxProps {
  name: string;
  story: string;
  disabled: boolean;
  tone: "tomato" | "teal";
  onName: (v: string) => void;
  onStory: (v: string) => void;
}

/** One side of the dispute: editable name plus a story textarea with a counter. */
export function StoryBox({ name, story, disabled, tone, onName, onStory }: StoryBoxProps) {
  const id = useId();
  const near = story.length > MAX_STORY_CHARS - 150;
  return (
    <div className={`cartoon-card p-4 ${tone === "tomato" ? "bg-[#ffe3da]" : "bg-[#d9f5f1]"}`}>
      <label htmlFor={`${id}-name`} className="text-sm font-bold uppercase tracking-wide">
        Name
      </label>
      <input
        id={`${id}-name`}
        value={name}
        maxLength={MAX_NAME_CHARS}
        disabled={disabled}
        onChange={(e) => onName(e.target.value)}
        className="mt-1 w-full rounded-xl border-4 border-ink bg-white px-3 py-2 text-lg font-bold"
      />
      <label htmlFor={`${id}-story`} className="mt-3 block text-sm font-bold uppercase tracking-wide">
        Your side, with feelings
      </label>
      <textarea
        id={`${id}-story`}
        value={story}
        maxLength={MAX_STORY_CHARS}
        disabled={disabled}
        rows={8}
        onChange={(e) => onStory(e.target.value)}
        placeholder="Tell it like it happened. Feelings welcome, dramatic pauses encouraged."
        className="mt-1 w-full resize-y rounded-xl border-4 border-ink bg-white px-3 py-2 text-base"
      />
      <p className={`mt-1 text-right text-sm font-bold ${near ? "text-tomato" : "text-wood"}`} aria-live="polite">
        {story.length}/{MAX_STORY_CHARS}
      </p>
    </div>
  );
}
