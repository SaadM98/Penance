"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { JudgeSpeech } from "@/components/JudgeSpeech";
import type { JudgeMood } from "@/components/Judge";
import { ensureAnonSession, getCourt, listMembers } from "@/lib/courts";
import {
  listRulings,
  MAX_STORY_CHARS,
  MediateError,
  requestMediation,
  saveRuling,
  type StoredRuling,
} from "@/lib/mediate";
import type { Court } from "@/lib/types";
import { PastRulings } from "./PastRulings";
import { RulingCard } from "./RulingCard";
import { StoryBox } from "./StoryBox";

const PROMPTS = [
  "Who left the dishes? Who ate the last dumpling? The Court is all ears.",
  "Spill it all. The Judge has snacks and zero favourites.",
  "Feelings first, facts second. Nobody here is a villain.",
];

type Phase = "loading" | "missing" | "ready" | "thinking" | "ruled";

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Something odd happened in the courtroom. Please try again.";
}

export function MediatorRoom({ code }: { code: string }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [court, setCourt] = useState<Court | null>(null);
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [storyA, setStoryA] = useState("");
  const [storyB, setStoryB] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [judgeMsg, setJudgeMsg] = useState<string | null>(null);
  const [mood, setMood] = useState<JudgeMood>("neutral");
  const [slam, setSlam] = useState(0);
  const [fresh, setFresh] = useState<StoredRuling | null>(null);
  const [past, setPast] = useState<StoredRuling[]>([]);
  const [prompt] = useState(() => PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await ensureAnonSession();
        const found = await getCourt(code);
        if (cancelled) return;
        if (!found) {
          setPhase("missing");
          return;
        }
        const [members, rulings] = await Promise.all([listMembers(found.id), listRulings(found.id)]);
        if (cancelled) return;
        setCourt(found);
        setNameA(members[0]?.nickname ?? "");
        setNameB(members[1]?.nickname ?? "");
        setPast(rulings);
        setPhase("ready");
      } catch (e) {
        if (cancelled) return;
        setError(errorMessage(e));
        setPhase("missing");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const canSubmit =
    phase === "ready" && nameA.trim() && nameB.trim() && storyA.trim() && storyB.trim() && storyA.length <= MAX_STORY_CHARS && storyB.length <= MAX_STORY_CHARS;

  const present = useCallback(async () => {
    if (!court) return;
    const sideA = { name: nameA.trim(), story: storyA.trim() };
    const sideB = { name: nameB.trim(), story: storyB.trim() };
    setError(null);
    setFresh(null);
    setPhase("thinking");
    try {
      const output = await requestMediation(sideA, sideB);
      let saved: StoredRuling;
      try {
        saved = await saveRuling(court.id, sideA, sideB, output);
      } catch (e) {
        // Still show the ruling even if filing failed; tell them honestly.
        saved = {
          id: "unsaved",
          createdAt: new Date().toISOString(),
          sideA,
          sideB,
          summary: output.ruling.summary,
          settlement: output.ruling.settlement,
          mood: output.mood,
          message: output.message,
        };
        setError(`${errorMessage(e)} (Your ruling is below, but it won't show in past rulings.)`);
      }
      setMood(output.mood);
      setJudgeMsg(output.message);
      setSlam((n) => n + 1);
      setFresh(saved);
      if (saved.id !== "unsaved") setPast((p) => [saved, ...p]);
      setPhase("ruled");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 }, scalar: 0.9 });
      }
    } catch (e) {
      setError(e instanceof MediateError ? e.message : errorMessage(e));
      setJudgeMsg(null);
      setPhase("ready");
    }
  }, [court, nameA, nameB, storyA, storyB]);

  function again() {
    setFresh(null);
    setJudgeMsg(null);
    setMood("neutral");
    setStoryA("");
    setStoryB("");
    setPhase("ready");
  }

  const busy = phase === "thinking";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <Link href={`/court/${code.toUpperCase()}`} className="inline-block font-bold underline decoration-4 underline-offset-4">
        &larr; Back to the Court
      </Link>
      <h1 className="display mt-3 text-4xl sm:text-5xl">The Mediator</h1>
      <p className="mt-1 text-lg">A friendly little dispute? Both sides get heard. Nobody is the villain.</p>

      {phase === "loading" && <p className="mt-8 text-lg" role="status">The bailiff is fetching your court...</p>}

      {phase === "missing" && (
        <div className="cartoon-card mt-8 p-5" role="alert">
          <p className="text-lg">{error ?? "The bailiff can't find that court. Check the code, or ask a friend to invite you!"}</p>
        </div>
      )}

      {phase !== "loading" && phase !== "missing" && (
        <>
          <div className="mt-6">
            <JudgeSpeech
              thinking={busy}
              mood={mood}
              slam={slam}
              message={judgeMsg ?? (phase === "ready" ? prompt : null)}
            />
          </div>

          {phase !== "ruled" && (
            <form
              className="mt-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSubmit) void present();
              }}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <StoryBox name={nameA} story={storyA} disabled={busy} tone="tomato" onName={setNameA} onStory={setStoryA} />
                <StoryBox name={nameB} story={storyB} disabled={busy} tone="teal" onName={setNameB} onStory={setStoryB} />
              </div>
              <div className="mt-5">
                <button type="submit" className="cartoon-btn" disabled={!canSubmit}>
                  {busy ? "The Court is deliberating..." : "Present to the Court"}
                </button>
              </div>
            </form>
          )}

          {error && (
            <p className="cartoon-card mt-4 bg-white p-3 font-bold" role="alert">
              {error}
            </p>
          )}

          {phase === "ruled" && fresh && (
            <section className="mt-6" aria-live="polite">
              <RulingCard ruling={fresh} animate />
              <button type="button" className="cartoon-btn alt mt-5" onClick={again}>
                File another dispute
              </button>
            </section>
          )}

          <section className="mt-10">
            <h2 className="display text-3xl">Past Rulings</h2>
            <PastRulings rulings={past} />
          </section>
        </>
      )}
    </main>
  );
}
