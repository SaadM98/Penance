"use client";

import { useState } from "react";

type State = "idle" | "copied" | "failed";

/** Copies the plain-text ruling to the clipboard. */
export function ShareButton({ text }: { text: string }) {
  const [state, setState] = useState<State>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button type="button" className="cartoon-btn alt" onClick={copy}>
      {state === "copied" ? "Copied! Go forth and be fair" : state === "failed" ? "Couldn't copy, sorry!" : "Share ruling"}
      <span className="sr-only" role="status">
        {state === "copied" ? "Ruling copied to clipboard" : ""}
      </span>
    </button>
  );
}
