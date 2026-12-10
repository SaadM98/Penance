"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { JudgeMood } from "@/components/Judge";
import { JudgeSpeech } from "@/components/JudgeSpeech";
import { addForfeit, logEvent, setForfeitStatus } from "@/lib/courts";
import {
  MAX_PLEA_TURNS,
  applyPleaAdjustment,
  askJudge,
  createPlea,
  savePlea,
  type PleaOutcome,
} from "@/lib/plea";
import type { Debt, Member, PleaMessage } from "@/lib/types";

export interface PleaChatProps {
  debt: Debt;
  debtor: Member;
  creditor: Member;
  courtId: string;
  onClose: () => void;
  /** Called after a plea outcome has changed the debt, so the parent refetches. */
  onChanged: () => void;
}

const CHIPS = ["I'll do dishes forever", "I'm a good person", "Bribe: 1 high-five"];
const MOODS: readonly JudgeMood[] = [
  "neutral", "thinking", "talking", "smug", "shocked", "furious", "impressed", "laughing",
];
const STAMPS: Record<PleaOutcome["type"], { label: string; cls: string }> = {
  granted: { label: "GRANTED!", cls: "bg-teal text-white" },
  denied: { label: "DENIED!", cls: "bg-tomato text-white" },
  counter: { label: "COUNTER-OFFER!", cls: "bg-mustard text-ink" },
};
const PATIENCE_SPENT = "The court's patience is spent! Come back when you've found a better excuse. Court adjourned!";

function toMood(m: string): JudgeMood {
  return (MOODS as readonly string[]).includes(m) ? (m as JudgeMood) : "talking";
}

async function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.4 } });
}

export function PleaChat({ debt, debtor, creditor, courtId, onClose, onChanged }: PleaChatProps) {
  const [messages, setMessages] = useState<PleaMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [mood, setMood] = useState<JudgeMood>("neutral");
  const [judgeLine, setJudgeLine] = useState<string | null>(
    `Order in the court! ${debtor.nickname}, you owe ${creditor.nickname} for "${debt.title}". Make your case!`,
  );
  const [slam, setSlam] = useState(0);
  const [stamp, setStamp] = useState<PleaOutcome["type"] | null>(null);
  const [counter, setCounter] = useState<string | null>(null);
  const [counterValue, setCounterValue] = useState(0);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentDebt, setCurrentDebt] = useState<Debt>(debt);
  const pleaId = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const turns = messages.filter((m) => m.role === "debtor").length;
  const turnsLeft = MAX_PLEA_TURNS - turns;
  const canPlead = !thinking && !closed && counter === null && turnsLeft > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, thinking, counter]);

  const persist = useCallback(
    async (msgs: PleaMessage[], outcome: PleaOutcome) => {
      if (pleaId.current) {
        await savePlea(pleaId.current, msgs, outcome);
        return;
      }
      const created = await createPlea(debt.id, msgs);
      pleaId.current = created.id;
      await savePlea(created.id, msgs, outcome);
    },
    [debt.id],
  );

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || !canPlead) return;
      setError(null);
      setDraft("");
      const history = messages.map((m) => ({
        role: m.role === "debtor" ? ("debtor" as const) : ("judge" as const),
        text: m.content,
      }));
      const withPlea: PleaMessage[] = [...messages, { role: "debtor", content: text }];
      setMessages(withPlea);
      setThinking(true);
      setJudgeLine(null);
      try {
        const verdict = await askJudge(currentDebt, text, history);
        const withJudge: PleaMessage[] = [...withPlea, { role: "judge", content: verdict.message }];
        const { outcome } = verdict;
        let latest = currentDebt;
        if (outcome.type === "granted" && outcome.adjustment > 0) {
          latest = await applyPleaAdjustment(currentDebt, outcome.adjustment);
          setCurrentDebt(latest);
        }
        setMessages(withJudge);
        setMood(toMood(verdict.mood));
        setJudgeLine(verdict.message);
        setSlam((s) => s + 1);
        setStamp(outcome.type);
        window.setTimeout(() => setStamp(null), 2200);
        if (outcome.type === "counter" && outcome.counterOffer) {
          setCounter(outcome.counterOffer);
          setCounterValue(outcome.adjustment);
        }
        if (outcome.type === "granted") {
          setClosed(true);
          void celebrate();
        }
        try {
          await persist(withJudge, outcome);
        } catch (e) {
          setError(e instanceof Error ? e.message : "The court clerk lost the paperwork.");
        }
        if (outcome.type === "granted") {
          const unit = debt.unit === "$" ? "$" : " favour(s)";
          try {
            await logEvent(
              courtId,
              "plea_granted",
              `${debtor.nickname} pleaded and the Judge reduced the debt by ${outcome.adjustment}${unit}${
                latest.status === "paid" ? " (debt fully settled!)" : ""
              }`,
            );
          } catch {
            // The debt change is what matters; a missed feed line is not worth alarming the court.
          }
          onChanged();
        }
      } catch (e) {
        setMessages(messages);
        setDraft(text);
        setMood("shocked");
        setError(e instanceof Error ? e.message : "Objection! Something went sideways. Plead again!");
      } finally {
        setThinking(false);
      }
    },
    [canPlead, messages, currentDebt, persist, courtId, debtor.nickname, debt.unit, onChanged],
  );

  // "Deal!" turns the Judge's counter-offer into a real, already-accepted forfeit on the debt,
  // so it follows the normal proof -> approve flow and reduces the debt by `counterValue`.
  const acceptCounter = useCallback(async () => {
    if (!counter) return;
    setError(null);
    try {
      const forfeit = await addForfeit({ debtId: debt.id, description: counter, value: counterValue, source: "judge" });
      await setForfeitStatus(forfeit.id, "accepted");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The clerk couldn't file the deal. Try again!");
      return;
    }
    try {
      await logEvent(courtId, "plea_counter", `${debtor.nickname} accepted the Judge's counter-offer: ${counter}`);
    } catch {
      // The forfeit is saved; a missed feed line is not worth blocking the deal.
    }
    onChanged();
    onClose();
  }, [courtId, debt.id, debtor.nickname, counter, counterValue, onChanged, onClose]);

  const declineCounter = useCallback(() => {
    setCounter(null);
    setJudgeLine("Declined?! Bold. Then make a better case, counselor.");
    setMood("smug");
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const spent = !closed && counter === null && !thinking && turnsLeft <= 0;

  // Portal to <body>: a tilted (transformed) ancestor card would otherwise trap `fixed` positioning.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-0 sm:items-center sm:p-4" role="presentation">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Plea bargain for ${debt.title}`}
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="cartoon-card relative flex max-h-[96dvh] w-full max-w-xl flex-col overflow-hidden bg-cream"
      >
        <div className="flex items-center justify-between gap-2 border-b-4 border-ink bg-wood px-4 py-2 text-white">
          <div className="min-w-0">
            <h2 className="display truncate text-lg">Plea Bargain</h2>
            <p className="truncate text-xs">
              {debt.title}: {currentDebt.unit === "$" ? `$${currentDebt.remaining}` : `${currentDebt.remaining} favour(s)`} left
              {currentDebt.status === "paid" ? " (PAID!)" : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close plea bargain" className="cartoon-btn alt shrink-0 px-3 py-1 text-sm">
            Close
          </button>
        </div>

        <div className="relative shrink-0 px-3 pt-3">
          <JudgeSpeech message={judgeLine} mood={mood} thinking={thinking} slam={slam} size={120} />
          <AnimatePresence>
            {stamp ? (
              <motion.div
                key={`${stamp}-${slam}`}
                initial={{ scale: 3, opacity: 0, rotate: -25 }}
                animate={{ scale: 1, opacity: 1, rotate: -10 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 500, damping: 16 }}
                className={`display pointer-events-none absolute right-3 top-6 z-10 border-4 border-ink px-4 py-2 text-2xl shadow-[4px_4px_0_#1b1209] ${STAMPS[stamp].cls}`}
                role="status"
              >
                {STAMPS[stamp].label}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="min-h-[7rem] flex-1 space-y-2 overflow-y-auto px-3 py-2">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-ink/70">
              The floor is yours, {debtor.nickname}. Be persuasive. Be charming. Be brief.
            </p>
          ) : null}
          {messages.map((m, i) =>
            // The Judge's latest line is already in the speech bubble above; don't repeat it here.
            i === messages.length - 1 && m.role === "judge" && m.content === judgeLine ? null : (
            <div key={i} className={m.role === "debtor" ? "flex justify-end" : "flex justify-start"}>
              <p
                className={`max-w-[85%] rounded-2xl border-4 border-ink px-3 py-2 text-sm leading-snug ${
                  m.role === "debtor" ? "bg-mustard" : "bg-white"
                }`}
              >
                {m.content}
              </p>
            </div>
            ),
          )}
          {counter ? (
            <div className="cartoon-card bg-white p-3 text-sm">
              <p className="display mb-1 text-base">The Judge offers a deal</p>
              <p className="mb-3">{counter}</p>
              <div className="flex gap-2">
                <button type="button" className="cartoon-btn flex-1" onClick={() => void acceptCounter()}>
                  Deal!
                </button>
                <button type="button" className="cartoon-btn alt flex-1" onClick={declineCounter}>
                  No deal
                </button>
              </div>
            </div>
          ) : null}
          {spent ? <p className="display text-center text-tomato">{PATIENCE_SPENT}</p> : null}
          {closed ? <p className="display text-center text-teal">Court is adjourned. Go forth and be forgiven!</p> : null}
          <div ref={endRef} />
        </div>

        {error ? (
          <p role="alert" className="mx-3 mb-2 rounded-xl border-4 border-ink bg-tomato/20 px-3 py-2 text-sm">
            {error}
          </p>
        ) : null}

        {closed || spent ? (
          <div className="border-t-4 border-ink p-3">
            <button type="button" className="cartoon-btn w-full" onClick={onClose}>
              Leave the courtroom
            </button>
          </div>
        ) : (
          <form
            className="border-t-4 border-ink p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <div className="mb-2 flex flex-wrap gap-2">
              {CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={!canPlead}
                  onClick={() => void send(chip)}
                  className="rounded-full border-4 border-ink bg-white px-3 py-1 text-xs font-bold disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor="plea-input">
                Make your case
              </label>
              <textarea
                id="plea-input"
                ref={inputRef}
                value={draft}
                maxLength={600}
                rows={2}
                disabled={!canPlead}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(draft);
                  }
                }}
                placeholder="Make your case..."
                className="min-h-12 flex-1 resize-none rounded-xl border-4 border-ink bg-white px-3 py-2 text-base"
              />
              <button type="submit" className="cartoon-btn" disabled={!canPlead || draft.trim().length === 0}>
                {thinking ? "..." : "Plead"}
              </button>
            </div>
            <p className="mt-1 text-xs text-ink/60">
              {turnsLeft > 0 ? `${turnsLeft} plea${turnsLeft === 1 ? "" : "s"} left before the court loses patience` : ""}
            </p>
          </form>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}
